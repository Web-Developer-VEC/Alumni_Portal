import { rateLimit } from "express-rate-limit";

const createLimiter = (
  windowMs: number,
  max: number,
  message: string
) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      status: "error",
      code: "RATE_LIMIT_EXCEEDED",
      message,
    },
  });

/**
 * General API rate limiter (300 requests per 15 minutes per IP).
 */
export const globalRateLimiter = createLimiter(
  15 * 60 * 1000,
  300,
  "Too many requests. Please try again later."
);

/**
 * Stricter limiter for authentication endpoints (20 requests per 15 minutes per IP).
 */
export const authRateLimiter = createLimiter(
  15 * 60 * 1000,
  20,
  "Too many authentication attempts. Please try again later."
);

/**
 * Strict limiter for OTP sending endpoints (5 requests per 15 minutes per IP).
 */
export const otpSendRateLimiter = createLimiter(
  15 * 60 * 1000,
  5,
  "Too many OTP requests. Please wait before trying again."
);

/**
 * Strict limiter for OTP verification endpoints (10 requests per 15 minutes per IP).
 */
export const otpVerifyRateLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  "Too many verification attempts. Please wait before trying again."
);
