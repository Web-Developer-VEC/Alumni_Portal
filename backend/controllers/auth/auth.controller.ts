import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import User from "../../models/User.js";
import Profile from "../../models/alumniprofile.js";
import Otp from "../../service/Otp.js";
import { sendEmail } from "../../service/sendEmail.js";
import { getOtpEmailTemplate } from "../../utils/emailTemplates.js";
import jwt from "jsonwebtoken";
import { signResubmissionToken } from "./resubmission.controller.js";

// Generate a random 6-digit OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export const sendOTP = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;

    if (!email) {
      res.status(400).json({ message: "Email is required" });
      return;
    }

    const formattedEmail = email.toLowerCase().trim();

    // Always send OTP first so approval/rejection status is only revealed after email verification.
    const otpCode = generateOTP();

    // Remove any existing OTP for this email
    await Otp.deleteMany({
      $or: [{ email: formattedEmail }, { email: email.trim() }],
    });

    // Save new OTP
    const newOtp = new Otp({ email: formattedEmail, otp: otpCode });
    await newOtp.save();

    // Send Email
    const emailHtml = getOtpEmailTemplate(otpCode);
    const emailSent = await sendEmail(
      formattedEmail,
      "Alumni Portal Registration OTP",
      emailHtml
    );

    if (emailSent) {
      res.status(200).json({ message: "OTP sent successfully" });
    } else {
      res.status(500).json({ message: "Failed to send OTP email" });
    }
  } catch (error) {
    console.error("sendOTP Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      res.status(400).json({ message: "Email and OTP are required" });
      return;
    }

    const formattedEmail = email.toLowerCase().trim();

    // Verify OTP
    const otpRecord = await Otp.findOne({
      $or: [{ email: formattedEmail }, { email: email.trim() }],
      otp,
    });

    if (!otpRecord) {
      res.status(400).json({ message: "Invalid or expired OTP" });
      return;
    }

    await Otp.deleteMany({
      $or: [{ email: formattedEmail }, { email: email.trim() }],
    });

    // After email OTP is verified, inspect account approval status
    const existingUser = await User.findOne({
      $or: [{ email: formattedEmail }, { email: email.trim() }],
    }).lean();

    if (existingUser) {
      const profile = await Profile.findOne({
        $or: [{ email: formattedEmail }, { email: email.trim() }],
      }).lean();
      const firstName = String(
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

      res.status(200).json({
        verified: true,
        existUser: true,
        status: "PENDING",
        email: formattedEmail,
        referenceId,
        firstName,
        message: "OTP verified successfully",
      });
      return;
    }

    res.status(200).json({ verified: true, existUser: false, message: "OTP verified successfully" });
  } catch (error) {
    console.error("register (verifyOTP) Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const setPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ message: "Email and password are required" });
      return;
    }

    const formattedEmail = email.toLowerCase().trim();

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email: formattedEmail }, { email: email.trim() }],
    });

    if (existingUser) {
      if (existingUser.status === "APPROVED") {
        res.status(400).json({ message: "Email already exists" });
        return;
      }
      if (existingUser.status === "REJECTED") {
        res.status(400).json({ message: "Your registration has been rejected." });
        return;
      }

      // If user is in PENDING status, update password
      existingUser.password = hashedPassword;
      await existingUser.save();
    } else {
      // Create User
      const newUser = new User({
        email: formattedEmail,
        password: hashedPassword,
        role: "ALUMNI",
        status: "PENDING",
      });
      await newUser.save();
    }

    // Delete OTP after successful registration
    await Otp.deleteMany({
      $or: [{ email: formattedEmail }, { email: email.trim() }],
    });

    res.status(201).json({ message: "Password set and user registered successfully" });
  } catch (error) {
    console.error("setPassword Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const login = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { usernameOrEmail, password } = req.body;

    // Validate input
    if (!usernameOrEmail || !password) {
      res.status(400).json({
        success: false,
        message: "Username/email and password are required.",
      });
      return;
    }

    // Find user by username OR email
    const user = await User.findOne({
      $or: [
        {
          username: usernameOrEmail.toLowerCase(),
        },
        {
          email: usernameOrEmail.toLowerCase(),
        },
      ],
    });

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Invalid username/email or password.",
      });
      return;
    }

    // Check account
    if (user.isActive === false) {
      res.status(403).json({
        success: false,
        message:
          "Your account has been disabled. Please contact the administrator.",
      });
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

    // Check password
    const passwordMatch = await bcrypt.compare(
      password,
      user.password,
    );

    if (!passwordMatch) {
      res.status(401).json({
        success: false,
        message: "Invalid username/email or password.",
      });
      return;
    }

    // Create JWT
    const payload = {
      id: user._id.toString(),
      displayName: user.displayName,
      username: user.username,
      email: user.email,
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
      role: payload.role,
    };

    // Success
    res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      refreshToken,
      user: {
        id: payload.id,
        displayName: payload.displayName,
        username: payload.username,
        email: payload.email,
        role: payload.role,
      },
    });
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
  res: Response,
): Promise<void> => {
  try {
    const cookieHeader = req.headers.cookie || "";
    const cookieMatch = cookieHeader
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith("refreshToken="));
    const cookieToken = cookieMatch
      ? decodeURIComponent(cookieMatch.split("=").slice(1).join("="))
      : undefined;

    const incomingRefresh = req.body?.refreshToken || cookieToken;
    if (!incomingRefresh || typeof incomingRefresh !== "string") {
      res.status(401).json({ success: false, message: "Refresh token missing" });
      return;
    }

    const jwtSecret = process.env.JWT_SECRET || "alumni_portal_jwt_secret";
    const refreshSecret =
      process.env.JWT_REFRESH_SECRET || `${jwtSecret}_refresh`;

    const decoded = jwt.verify(incomingRefresh, refreshSecret) as {
      id?: string;
    };
    if (!decoded?.id) {
      res.status(401).json({ success: false, message: "Invalid refresh token" });
      return;
    }

    const user = await User.findById(decoded.id).select("-password");
    if (!user || user.isActive === false) {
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

    const newAccessToken = jwt.sign(payload, jwtSecret, { expiresIn: "1h" });
    const newRefreshToken = jwt.sign(
      { id: payload.id, role: payload.role, email: payload.email },
      refreshSecret,
      { expiresIn: "30d" },
    );

    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.status(200).json({
      success: true,
      token: newAccessToken,
      refreshToken: newRefreshToken,
      user: payload,
    });
  } catch {
    res.status(401).json({ success: false, message: "Refresh token expired or invalid" });
  }
};

export const logoutUser = (req: Request, res: Response): void => {
  res.clearCookie("refreshToken");
  req.session?.destroy(() => {});
  res.status(200).json({ success: true, message: "Logged out" });
};
