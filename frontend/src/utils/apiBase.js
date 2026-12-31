const rawEnvUrl = (import.meta.env.VITE_URL || "").trim().replace(/\/+$/, "");

const isLocalHost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

const envPointsToLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawEnvUrl);

export const BACKEND_URL =
  !isLocalHost && (!rawEnvUrl || envPointsToLocal) && typeof window !== "undefined"
    ? window.location.origin
    : rawEnvUrl || (typeof window !== "undefined" ? window.location.origin : "");
