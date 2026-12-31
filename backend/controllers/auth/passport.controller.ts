import crypto from "node:crypto";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import User from "../../models/User.js";
import OAuthExchangeCode from "../../models/OAuthExchangeCode.js";
import RefreshToken from "../../models/RefreshToken.js";
import { getPrimaryClientUrl } from "../../config/cors.js";
import {
  getJwtSecret,
  getRefreshCookieOptions,
} from "../../config/env.js";
import { hashTokenId, issueRefreshTokenRecord } from "./auth.controller.js";

const OAUTH_CODE_TTL_MS = 60 * 1000; // 60 seconds

export const googleLogin = async (
  req: Request,
  res: Response
): Promise<void> => {
  const clientUrl = getPrimaryClientUrl();
  const isAndroid = req.query.state === "android";
  const redirectBase = isAndroid
    ? "org.vec.alumniconnect://auth"
    : `${clientUrl}/login`;

  try {
    const googleUser = req.user as any;

    if (!googleUser) {
      res.redirect(
        `${redirectBase}?error=${encodeURIComponent(
          "Google login failed. User information was not received."
        )}`
      );
      return;
    }

    const email = googleUser.emails?.[0]?.value?.toLowerCase();

    if (!email) {
      res.redirect(
        `${redirectBase}?error=${encodeURIComponent(
          "Unable to get your email address from Google."
        )}`
      );
      return;
    }

    const user = await User.findOne({ email });

    if (!user) {
      res.redirect(
        `${redirectBase}?error=${encodeURIComponent(
          "Your email is not registered in the Alumni Portal."
        )}`
      );
      return;
    }

    if (user.isActive === false) {
      res.redirect(
        `${redirectBase}?error=${encodeURIComponent(
          "Your account has been disabled. Please contact the administrator."
        )}`
      );
      return;
    }

    if (
      user.role !== "ADMIN" &&
      (user.status === "PENDING" || user.status === "REJECTED")
    ) {
      const firstName =
        String(user.displayName || user.name || "").trim().split(/\s+/)[0] || "";
      res.redirect(
        `${redirectBase}?status=${encodeURIComponent(user.status)}&email=${encodeURIComponent(user.email || "")}&reason=${encodeURIComponent(user.rejectReason || "")}&ref=${encodeURIComponent(user._id.toString())}&name=${encodeURIComponent(firstName)}`
      );
      return;
    }

    const { refreshToken, jtiHash } = await issueRefreshTokenRecord({
      id: user._id.toString(),
      role: user.role,
      email: user.email,
    });

    res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

    const rawCode = crypto.randomBytes(32).toString("base64url");
    await OAuthExchangeCode.create({
      codeHash: hashTokenId(rawCode),
      userId: user._id,
      refreshTokenJtiHash: jtiHash,
      displayName: googleUser.displayName,
      photo: googleUser.photos?.[0]?.value,
      expiresAt: new Date(Date.now() + OAUTH_CODE_TTL_MS),
    });

    req.session.user = {
      id: user._id.toString(),
      displayName: googleUser.displayName,
      email: user.email,
      photo: googleUser.photos?.[0]?.value,
      role: user.role,
    };

    // Redirect with a short-lived one-time code instead of leaking JWTs in query strings.
    res.redirect(`${redirectBase}?code=${encodeURIComponent(rawCode)}`);
  } catch (error) {
    console.error("Error in googleLogin:", error);
    res.redirect(
      `${clientUrl}/login?error=${encodeURIComponent(
        "An unexpected error occurred during Google login."
      )}`
    );
  }
};

/**
 * Exchanges a 60-second single-use OAuth authorization code for an access token.
 */
export const exchangeOAuthCode = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawCode = req.body?.code;
    if (typeof rawCode !== "string" || !rawCode.trim()) {
      res.status(400).json({ success: false, message: "Exchange code is required." });
      return;
    }

    const record = await OAuthExchangeCode.findOneAndDelete({
      codeHash: hashTokenId(rawCode.trim()),
      expiresAt: { $gt: new Date() },
    });

    if (!record) {
      res.status(401).json({
        success: false,
        message: "OAuth code is invalid or expired.",
      });
      return;
    }

    const user = await User.findById(record.userId).select("-password");
    if (!user || user.isActive === false) {
      res.status(401).json({ success: false, message: "Account unavailable." });
      return;
    }

    const payload = {
      id: user._id.toString(),
      displayName: record.displayName || user.displayName,
      email: user.email,
      photo: record.photo,
      role: user.role,
    };

    const token = jwt.sign(payload, getJwtSecret(), { expiresIn: "1h" });

    // Rotate the refresh token created during callback so native Android clients
    // can receive it via POST body without putting it in any redirect URL.
    await RefreshToken.updateOne(
      { userId: user._id, jtiHash: record.refreshTokenJtiHash },
      { $set: { revokedAt: new Date() } }
    );
    const { refreshToken } = await issueRefreshTokenRecord({
      id: payload.id,
      role: payload.role,
      email: payload.email,
    });

    res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

    const isAndroid =
      req.get("X-Client-Platform")?.toLowerCase() === "android" ||
      req.body?.platform === "android";

    const responseBody: Record<string, unknown> = {
      success: true,
      token,
      user: payload,
    };
    if (isAndroid) {
      responseBody.refreshToken = refreshToken;
    }

    res.status(200).json(responseBody);
  } catch (error) {
    console.error("exchangeOAuthCode error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to complete OAuth login.",
    });
  }
};
