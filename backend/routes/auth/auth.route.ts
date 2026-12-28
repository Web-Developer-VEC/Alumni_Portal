import { Router } from "express";
import passport from "../../config/passport.js";
import { getPrimaryClientUrl } from "../../config/cors.js";
import { sendOTP, register, setPassword, login, refreshAccessToken, logoutUser } from "../../controllers/auth/auth.controller.js";
import { googleLogin } from "../../controllers/auth/passport.controller.js";
import { sendResubmissionOtp, verifyResubmissionOtp } from "../../controllers/auth/resubmission.controller.js";

const router = Router();

// Google OAuth
router.get("/google", (req, res, next) => {
  const state = req.query.platform === "android" ? "android" : "web";
  passport.authenticate("google", {
    scope: ["profile", "email"],
    state,
  })(req, res, next);
});

router.get(
  "/google/callback",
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
