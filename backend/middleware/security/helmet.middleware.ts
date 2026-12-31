import helmet, { type HelmetOptions } from "helmet";
import type { RequestHandler } from "express";

const isProduction = process.env.NODE_ENV === "production";

export const defaultHelmetOptions: HelmetOptions = {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
      frameAncestors: ["'none'"],
      scriptSrc: ["'none'"],
      styleSrc: ["'none'"],
      imgSrc: ["'none'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: isProduction ? [] : null,
    },
  },
  // Allow cross-origin API reads from the separate web frontend & Capacitor WebView.
  crossOriginResourcePolicy: { policy: "cross-origin" },
  // Avoid breaking Google OAuth popup flows.
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  crossOriginEmbedderPolicy: false,
  dnsPrefetchControl: { allow: false },
  frameguard: { action: "deny" },
  hidePoweredBy: true,
  hsts: isProduction
    ? {
        maxAge: 31_536_000, // 1 year
        includeSubDomains: true,
        preload: true,
      }
    : false,
  noSniff: true,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
};

/**
 * Creates a configured Helmet security headers middleware.
 */
export const createHelmetMiddleware = (
  overrides?: HelmetOptions
): RequestHandler => {
  if (!overrides) {
    return helmet(defaultHelmetOptions);
  }
  return helmet({
    ...defaultHelmetOptions,
    ...overrides,
  } as HelmetOptions);
};

/**
 * Default Helmet middleware configured for the Alumni Portal API server.
 */
export const helmetMiddleware: RequestHandler = createHelmetMiddleware();

export default helmetMiddleware;
