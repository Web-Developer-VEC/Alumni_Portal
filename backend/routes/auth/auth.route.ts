import { Router } from "express";
import passport from "../../config/passport.js";
import { sendOTP, register, setPassword, login, refreshAccessToken, logoutUser } from "../../controllers/auth/auth.controller.js";
import { googleLogin } from "../../controllers/auth/passport.controller.js";
import { sendResubmissionOtp, verifyResubmissionOtp } from "../../controllers/auth/resubmission.controller.js";

const router = Router();

// Google OAuth
router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
  })
);

router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: `${process.env.CLIENT_URL || "http://localhost:5173"}/login?error=${encodeURIComponent("Google authentication failed.")}`,
  }),
  googleLogin
);

// OTP and registration
router.post("/send-otp", sendOTP);
router.post("/resubmission/send-otp", sendResubmissionOtp);
router.post("/resubmission/verify-otp", verifyResubmissionOtp);
router.post("/register", register);
router.post("/set-password", setPassword);
router.post("/login", login);
router.post("/refresh", refreshAccessToken);
router.post("/logout", logoutUser);

export default router;
