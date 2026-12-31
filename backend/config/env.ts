import type { CookieOptions } from "express";

const MIN_SECRET_LENGTH = 32;

const readRequiredSecret = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing required environment variable "${name}". Set a strong random secret (>= ${MIN_SECRET_LENGTH} chars).`
    );
  }
  if (value.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `Environment variable "${name}" is too short (${value.length} chars). Minimum required length is ${MIN_SECRET_LENGTH} characters.`
    );
  }
  return value;
};

export const isProduction = (): boolean =>
  process.env.NODE_ENV === "production";

export const getJwtSecret = (): string => readRequiredSecret("JWT_SECRET");

export const getJwtRefreshSecret = (): string =>
  readRequiredSecret("JWT_REFRESH_SECRET");

export const getSessionSecret = (): string =>
  readRequiredSecret("SESSION_SECRET");

export const getResubmissionSecret = (): string =>
  `${getJwtSecret()}_registration_resubmission`;

export const getRegistrationSecret = (): string =>
  `${getJwtSecret()}_registration_set_password`;

export const getRefreshCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: "lax",
  secure: isProduction(),
  path: "/",
  maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
});

export const getClearRefreshCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: "lax",
  secure: isProduction(),
  path: "/",
});

/**
 * Validates required security environment variables at server startup.
 * Throws immediately if any secret is missing or weaker than 32 characters.
 */
export const validateSecurityEnv = (): void => {
  const jwtSecret = getJwtSecret();
  const refreshSecret = getJwtRefreshSecret();
  const sessionSecret = getSessionSecret();

  if (jwtSecret === refreshSecret) {
    throw new Error(
      "JWT_REFRESH_SECRET must be different from JWT_SECRET."
    );
  }
  if (sessionSecret === jwtSecret) {
    console.warn(
      "[Security:Env] SESSION_SECRET should be distinct from JWT_SECRET."
    );
  }
};
