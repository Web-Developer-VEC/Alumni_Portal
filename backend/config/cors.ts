const DEFAULT_ORIGINS = ["http://localhost:5173", "http://localhost:3000"];
const CAPACITOR_ORIGINS = [
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
];

/**
 * Resolves allowed CORS origins from CLIENT_URL / FRONTEND_URL env vars
 * (supports comma-separated URLs), falling back to local dev origins,
 * and always allows Capacitor Android/iOS WebView origins.
 */
export const getAllowedOrigins = (): string[] => {
  const raw = process.env.CLIENT_URL || process.env.FRONTEND_URL || "";
  const parsed = raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  const base = parsed.length > 0 ? parsed : DEFAULT_ORIGINS;
  return Array.from(new Set([...base, ...CAPACITOR_ORIGINS]));
};

/**
 * Returns the primary frontend origin (first entry in CLIENT_URL / FRONTEND_URL)
 * so redirect URLs stay valid even when multiple CORS origins are configured.
 */
export const getPrimaryClientUrl = (): string => {
  return getAllowedOrigins()[0] ?? "http://localhost:5173";
};
