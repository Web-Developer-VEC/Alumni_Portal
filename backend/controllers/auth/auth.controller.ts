import crypto from "node:crypto";
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../../models/User.js";
import Profile from "../../models/alumniprofile.js";
import RefreshToken from "../../models/RefreshToken.js";
import Otp from "../../service/Otp.js";
import { sendEmail } from "../../service/sendEmail.js";
import { getOtpEmailTemplate } from "../../utils/emailTemplates.js";
import { signResubmissionToken } from "./resubmission.controller.js";
import {
  getClearRefreshCookieOptions,
  getJwtRefreshSecret,
  getJwtSecret,
  getRefreshCookieOptions,
  getRegistrationSecret,
} from "../../config/env.js";

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 12;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const hashTokenId = (value: string): string =>
  crypto.createHash("sha256").update(value).digest("hex");

const generateOTP = (): string =>
  crypto.randomInt(100000, 1000000).toString();

const digestOtp = (email: string, code: string): string =>
  crypto
    .createHmac("sha256", getJwtSecret())
    .update(`${email}:${code}`)
    .digest("hex");

const signRegistrationToken = (email: string): string =>
  jwt.sign(
    { email, purpose: "registration-set-password" },
    getRegistrationSecret(),
    { expiresIn: "10m" }
  );

const isPasswordStrong = (password: string): boolean =>
  password.length >= 8 &&
  password.length <= 128 &&
  /[A-Za-z]/.test(password) &&
  /\d/.test(password);

const parseRefreshCookie = (req: Request): string | undefined => {
  const cookieHeader = req.headers.cookie || "";
  const cookieMatch = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("refreshToken="));
  return cookieMatch
    ? decodeURIComponent(cookieMatch.split("=").slice(1).join("="))
    : undefined;
};

const isAndroidClient = (req: Request): boolean =>
  req.get("X-Client-Platform")?.toLowerCase() === "android" ||
  req.body?.platform === "android";

export const issueRefreshTokenRecord = async (payload: {
  id: string;
  role: string;
  email: string;
}): Promise<{ refreshToken: string; jtiHash: string }> => {
  const jti = crypto.randomUUID();
  const jtiHash = hashTokenId(jti);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  await RefreshToken.create({
    userId: payload.id,
    jtiHash,
    expiresAt,
  });

  const refreshToken = jwt.sign(
    { id: payload.id, role: payload.role, email: payload.email, jti },
    getJwtRefreshSecret(),
    { expiresIn: "30d" }
  );

  return { refreshToken, jtiHash };
};

export const sendOTP = async (req: Request, res: Response): Promise<void> => {
  try {
    const rawEmail = req.body?.email;
    if (typeof rawEmail !== "string" || !rawEmail.trim()) {
      res.status(400).json({ message: "Email is required" });
      return;
    }

    const formattedEmail = rawEmail.toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formattedEmail)) {
      res.status(400).json({ message: "Enter a valid email address" });
      return;
    }

    const now = new Date();
    const existingOtp = await Otp.findOne({ email: formattedEmail }).lean();
    if (
      existingOtp?.sentAt &&
      now.getTime() - new Date(existingOtp.sentAt).getTime() <
        OTP_RESEND_COOLDOWN_MS
    ) {
      res.status(429).json({
        message: "Please wait one minute before requesting another OTP.",
      });
      return;
    }

    const otpCode = generateOTP();
    const otpHash = digestOtp(formattedEmail, otpCode);

    await Otp.findOneAndUpdate(
      { email: formattedEmail },
      {
        $set: {
          email: formattedEmail,
          otp: otpHash,
          attempts: 0,
          sentAt: now,
          expiresAt: new Date(now.getTime() + OTP_TTL_MS),
          createdAt: now,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    const emailHtml = getOtpEmailTemplate(otpCode);
    const emailSent = await sendEmail(
      formattedEmail,
      "Alumni Portal Registration OTP",
      emailHtml
    );

    if (emailSent) {
      res.status(200).json({ message: "OTP sent successfully" });
    } else {
      await Otp.deleteOne({ email: formattedEmail, sentAt: now });
      res.status(500).json({ message: "Failed to send OTP email" });
    }
  } catch (error) {
    console.error("sendOTP Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const rawEmail = req.body?.email;
    const rawOtp = req.body?.otp;

    if (typeof rawEmail !== "string" || typeof rawOtp !== "string") {
      res.status(400).json({ message: "Email and OTP are required" });
      return;
    }

    const formattedEmail = rawEmail.toLowerCase().trim();
    const otp = rawOtp.trim();

    if (!/^\d{6}$/.test(otp)) {
      res.status(400).json({ message: "Invalid or expired OTP" });
      return;
    }

    const otpRecord = await Otp.findOneAndUpdate(
      {
        email: formattedEmail,
        expiresAt: { $gt: new Date() },
        attempts: { $lt: OTP_MAX_ATTEMPTS },
      },
      { $inc: { attempts: 1 } },
      { returnDocument: "after" }
    );

    if (!otpRecord) {
      res.status(400).json({ message: "Invalid or expired OTP" });
      return;
    }

    const expected = Buffer.from(digestOtp(formattedEmail, otp));
    const stored = Buffer.from(otpRecord.otp);
    if (
      expected.length !== stored.length ||
      !crypto.timingSafeEqual(expected, stored)
    ) {
      res.status(400).json({ message: "Invalid or expired OTP" });
      return;
    }

    const consumed = await Otp.deleteOne({
      _id: otpRecord._id,
      otp: otpRecord.otp,
    });
    if (!consumed.deletedCount) {
      res.status(400).json({ message: "OTP already used" });
      return;
    }

    const existingUser = await User.findOne({ email: formattedEmail }).lean();

    if (existingUser) {
      const profile = await Profile.findOne({ email: formattedEmail }).lean();
      const firstName =
        String(
          profile?.fullName || existingUser.displayName || existingUser.name || ""
        )
          .trim()
          .split(/\s+/)[0] || "";
      const referenceId = existingUser._id.toString();

      if (existingUser.status === "APPROVED") {
        res.status(200).json({
          verified: true,
          existUser: true,
          status: "APPROVED",
          email: formattedEmail,
          referenceId,
          firstName,
          message: "Email verified. Your registration is already approved.",
        });
        return;
      }
      if (existingUser.status === "REJECTED") {
        const resubmissionToken = signResubmissionToken(referenceId);
        res.status(200).json({
          verified: true,
          existUser: true,
          status: "REJECTED",
          email: formattedEmail,
          referenceId,
          firstName,
          reason: existingUser.rejectReason || "",
          resubmissionToken,
          profile: profile || { email: formattedEmail },
          message: "Email verified. Your registration was not approved.",
        });
        return;
      }

      const registrationToken = signRegistrationToken(formattedEmail);
      res.status(200).json({
        verified: true,
        existUser: true,
        status: "PENDING",
        email: formattedEmail,
        referenceId,
        firstName,
        registrationToken,
        message: "OTP verified successfully",
      });
      return;
    }

    const registrationToken = signRegistrationToken(formattedEmail);
    res.status(200).json({
      verified: true,
      existUser: false,
      registrationToken,
      message: "OTP verified successfully",
    });
  } catch (error) {
    console.error("register (verifyOTP) Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const setPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const rawEmail = req.body?.email;
    const password = req.body?.password;
    const registrationToken =
      req.get("X-Registration-Token") || req.body?.registrationToken;

    if (typeof rawEmail !== "string" || typeof password !== "string") {
      res.status(400).json({ message: "Email and password are required" });
      return;
    }

    if (typeof registrationToken !== "string" || !registrationToken.trim()) {
      res.status(401).json({
        message: "Email verification required before setting a password.",
      });
      return;
    }

    const formattedEmail = rawEmail.toLowerCase().trim();

    let tokenPayload: { email?: string; purpose?: string };
    try {
      tokenPayload = jwt.verify(
        registrationToken.trim(),
        getRegistrationSecret()
      ) as { email?: string; purpose?: string };
    } catch {
      res.status(401).json({
        message: "Verification expired or invalid. Please verify OTP again.",
      });
      return;
    }

    if (
      tokenPayload.purpose !== "registration-set-password" ||
      tokenPayload.email !== formattedEmail
    ) {
      res.status(403).json({
        message: "Verification token does not match this email address.",
      });
      return;
    }

    if (!isPasswordStrong(password)) {
      res.status(400).json({
        message:
          "Password must be 8-128 characters long and include at least one letter and one number.",
      });
      return;
    }

    const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
    const hashedPassword = await bcrypt.hash(password, salt);

    const existingUser = await User.findOne({ email: formattedEmail });

    if (existingUser) {
      if (existingUser.status === "APPROVED") {
        res.status(400).json({ message: "Email already exists" });
        return;
      }
      if (existingUser.status === "REJECTED") {
        res.status(400).json({ message: "Your registration has been rejected." });
        return;
      }

      existingUser.password = hashedPassword;
      await existingUser.save();
    } else {
      const newUser = new User({
        email: formattedEmail,
        password: hashedPassword,
        role: "ALUMNI",
        status: "PENDING",
      });
      await newUser.save();
    }

    await Otp.deleteMany({ email: formattedEmail });

    res
      .status(201)
      .json({ message: "Password set and user registered successfully" });
  } catch (error) {
    console.error("setPassword Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const rawIdentifier = req.body?.usernameOrEmail;
    const password = req.body?.password;

    if (
      typeof rawIdentifier !== "string" ||
      !rawIdentifier.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      res.status(400).json({
        success: false,
        message: "Username/email and password are required.",
      });
      return;
    }

    const normalized = rawIdentifier.toLowerCase().trim();

    const user = await User.findOne({
      $or: [{ username: normalized }, { email: normalized }],
    });

    if (!user || !user.password) {
      res.status(401).json({
        success: false,
        message: "Invalid credentials.",
      });
      return;
    }

    const passwordMatch = await bcrypt.compare(password, user.password);

    if (!passwordMatch) {
      res.status(401).json({
        success: false,
        message: "Invalid credentials.",
      });
      return;
    }

    if (user.isActive === false) {
      res.status(403).json({
        success: false,
        message:
          "Your account has been disabled. Please contact the administrator.",
      });
      return;
    }

    if (
      user.role !== "ADMIN" &&
      (user.status === "PENDING" || user.status === "REJECTED")
    ) {
      const firstName =
        String(user.displayName || user.name || "").trim().split(/\s+/)[0] || "";
      res.status(403).json({
        success: false,
        status: user.status,
        email: user.email,
        referenceId: user._id.toString(),
        firstName,
        reason: user.rejectReason || "",
        message:
          user.status === "REJECTED"
            ? "Your registration has been rejected."
            : "Your registration is still pending approval.",
      });
      return;
    }

    const payload = {
      id: user._id.toString(),
      displayName: user.displayName,
      username: user.username,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(payload, getJwtSecret(), { expiresIn: "1h" });
    const { refreshToken } = await issueRefreshTokenRecord({
      id: payload.id,
      role: payload.role,
      email: payload.email,
    });

    res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

    req.session.token = token;
    req.session.user = {
      id: payload.id,
      displayName: payload.displayName,
      email: payload.email,
      role: payload.role,
    };

    const responseBody: Record<string, unknown> = {
      success: true,
      message: "Login successful.",
      token,
      user: {
        id: payload.id,
        displayName: payload.displayName,
        username: payload.username,
        email: payload.email,
        role: payload.role,
      },
    };

    // Only include refreshToken in JSON for native mobile clients; web uses HttpOnly cookies.
    if (isAndroidClient(req)) {
      responseBody.refreshToken = refreshToken;
    }

    res.status(200).json(responseBody);
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "An unexpected error occurred during login.",
    });
  }
};

export const refreshAccessToken = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const cookieToken = parseRefreshCookie(req);
    const incomingRefresh = cookieToken || req.body?.refreshToken;
    if (!incomingRefresh || typeof incomingRefresh !== "string") {
      res.status(401).json({ success: false, message: "Refresh token missing" });
      return;
    }

    const decoded = jwt.verify(incomingRefresh, getJwtRefreshSecret()) as {
      id?: string;
      jti?: string;
    };

    if (!decoded?.id || !decoded?.jti) {
      res.status(401).json({ success: false, message: "Invalid refresh token" });
      return;
    }

    const incomingHash = hashTokenId(decoded.jti);
    const existingRecord = await RefreshToken.findOneAndUpdate(
      {
        userId: decoded.id,
        jtiHash: incomingHash,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { revokedAt: new Date() } },
      { returnDocument: "after" }
    );

    if (!existingRecord) {
      res.clearCookie("refreshToken", getClearRefreshCookieOptions());
      res
        .status(401)
        .json({ success: false, message: "Refresh token revoked or expired" });
      return;
    }

    const user = await User.findById(decoded.id).select("-password");
    if (!user || user.isActive === false) {
      res.clearCookie("refreshToken", getClearRefreshCookieOptions());
      res.status(401).json({ success: false, message: "Account unavailable" });
      return;
    }

    const payload = {
      id: user._id.toString(),
      displayName: user.displayName,
      username: user.username,
      email: user.email,
      role: user.role,
    };

    const newAccessToken = jwt.sign(payload, getJwtSecret(), { expiresIn: "1h" });
    const { refreshToken: newRefreshToken } = await issueRefreshTokenRecord({
      id: payload.id,
      role: payload.role,
      email: payload.email,
    });

    res.cookie("refreshToken", newRefreshToken, getRefreshCookieOptions());

    const responseBody: Record<string, unknown> = {
      success: true,
      token: newAccessToken,
      user: payload,
    };
    if (isAndroidClient(req)) {
      responseBody.refreshToken = newRefreshToken;
    }

    res.status(200).json(responseBody);
  } catch {
    res.clearCookie("refreshToken", getClearRefreshCookieOptions());
    res
      .status(401)
      .json({ success: false, message: "Refresh token expired or invalid" });
  }
};

export const logoutUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const incomingRefresh = parseRefreshCookie(req) || req.body?.refreshToken;
    if (typeof incomingRefresh === "string" && incomingRefresh.trim()) {
      try {
        const decoded = jwt.verify(
          incomingRefresh,
          getJwtRefreshSecret()
        ) as { id?: string; jti?: string };
        if (decoded?.id && decoded?.jti) {
          await RefreshToken.updateOne(
            { userId: decoded.id, jtiHash: hashTokenId(decoded.jti) },
            { $set: { revokedAt: new Date() } }
          );
        }
      } catch {
        // Token already expired or invalid; still proceed with cookie/session cleanup.
      }
    }
  } catch (error) {
    console.error("logoutUser revoke error:", error);
  }

  res.clearCookie("refreshToken", getClearRefreshCookieOptions());
  req.session?.destroy(() => {});
  res.status(200).json({ success: true, message: "Logged out" });
};
