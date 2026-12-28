import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import User from "../../models/User.js";
import { getPrimaryClientUrl } from "../../config/cors.js";

export const googleLogin = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const clientUrl = getPrimaryClientUrl();
  const redirectBase =
    req.query.state === "android"
      ? "org.vec.alumniconnect://auth"
      : `${clientUrl}/login`;

  try {
    const googleUser = req.user as any;

    if (!googleUser) {
      res.redirect(
        `${redirectBase}?error=${encodeURIComponent(
          "Google login failed. User information was not received.",
        )}`,
      );
      return;
    }

    const email = googleUser.emails?.[0]?.value?.toLowerCase();

    if (!email) {
      res.redirect(
        `${redirectBase}?error=${encodeURIComponent(
          "Unable to get your email address from Google.",
        )}`,
      );
      return;
    }

    // Find user in database
    const user = await User.findOne({ email });

    if (!user) {
      res.redirect(
        `${redirectBase}?error=${encodeURIComponent(
          "Your email is not registered in the Alumni Portal.",
        )}`,
      );
      return;
    }

    // Check account
    if (user.isActive === false) {
      res.redirect(
        `${redirectBase}?error=${encodeURIComponent(
          "Your account has been disabled. Please contact the administrator.",
        )}`,
      );
      return;
    }

    // Check approval status for non-admin accounts
    if (
      user.role !== "ADMIN" &&
      (user.status === "PENDING" || user.status === "REJECTED")
    ) {
      const firstName = String(user.displayName || user.name || "")
        .trim()
        .split(/\s+/)[0] || "";
      res.redirect(
        `${redirectBase}?status=${encodeURIComponent(user.status)}&email=${encodeURIComponent(user.email || "")}&reason=${encodeURIComponent(user.rejectReason || "")}&ref=${encodeURIComponent(user._id.toString())}&name=${encodeURIComponent(firstName)}`,
      );
      return;
    }

    // Create JWT
    const payload = {
      id: user._id.toString(),
      displayName: googleUser.displayName,
      email: user.email,
      photo: googleUser.photos?.[0]?.value,
      role: user.role,
    };

    const jwtSecret = process.env.JWT_SECRET || "alumni_portal_jwt_secret";
    const refreshSecret =
      process.env.JWT_REFRESH_SECRET || `${jwtSecret}_refresh`;

    const token = jwt.sign(payload, jwtSecret, {
      expiresIn: "1h",
    });
    const refreshToken = jwt.sign(
      { id: payload.id, role: payload.role, email: payload.email },
      refreshSecret,
      { expiresIn: "30d" },
    );

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    // Existing session
    req.session.token = token;

    req.session.user = {
      id: payload.id,
      displayName: payload.displayName,
      email: payload.email,
      photo: payload.photo,
      role: payload.role,
    };

    // Successful login — redirect to /login?token=... so the frontend stores the JWT
    res.redirect(
      `${redirectBase}?token=${encodeURIComponent(token)}&refreshToken=${encodeURIComponent(refreshToken)}`,
    );
  } catch (error) {
    console.error("Error in googleLogin:", error);

    res.redirect(
      `${clientUrl}/login?error=${encodeURIComponent(
        "An unexpected error occurred during Google login.",
      )}`,
    );
  }
};
