import { Router } from "express";
import passport from "../../config/passport.js";
import { getPrimaryClientUrl } from "../../config/cors.js";
import {
  sendOTP,
  register,
  setPassword,
  login,
  refreshAccessToken,
  logoutUser,
} from "../../controllers/auth/auth.controller.js";
import {
  googleLogin,
  exchangeOAuthCode,
} from "../../controllers/auth/passport.controller.js";
import {
  sendResubmissionOtp,
  verifyResubmissionOtp,
} from "../../controllers/auth/resubmission.controller.js";
import {
  authRateLimiter,
  otpSendRateLimiter,
  otpVerifyRateLimiter,
} from "../../middleware/security/index.js";

const router = Router();

// Google OAuth
router.get("/google", authRateLimiter, (req, res, next) => {
  const state = req.query.platform === "android" ? "android" : "web";
  passport.authenticate("google", {
    scope: ["profile", "email"],
    state,
  })(req, res, next);
});

router.get(
  "/google/callback",
  authRateLimiter,
  (req, res, next) => {
    const failureBase =
      req.query.state === "android"
        ? "org.vec.alumniconnect://auth"
        : `${getPrimaryClientUrl()}/login`;
    passport.authenticate("google", {
      failureRedirect: `${failureBase}?error=${encodeURIComponent("Google authentication failed.")}`,
    })(req, res, next);
  },
  googleLogin
);

router.post("/oauth/exchange", authRateLimiter, exchangeOAuthCode);

// OTP and registration
router.post("/send-otp", otpSendRateLimiter, sendOTP);
router.post("/resubmission/send-otp", otpSendRateLimiter, sendResubmissionOtp);
router.post(
  "/resubmission/verify-otp",
  otpVerifyRateLimiter,
  verifyResubmissionOtp
);
router.post("/register", otpVerifyRateLimiter, register);
router.post("/set-password", authRateLimiter, setPassword);
router.post("/login", authRateLimiter, login);
router.post("/refresh", authRateLimiter, refreshAccessToken);
router.post("/logout", logoutUser);

export default router;
