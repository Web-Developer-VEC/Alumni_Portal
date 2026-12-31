import { BACKEND_URL } from "./apiBase";

const S3_BASE = (
  import.meta.env.VITE_S3_BASE_URL ||
  "https://adminvec.s3.ap-south-1.amazonaws.com"
).replace(/\/+$/, "");

const API_BASE = BACKEND_URL.replace(/\/api\/?$/, "").replace(/\/+$/, "");

/**
 * Resolves a stored media path (e.g. "/gallery/abc.png") against VITE_S3_BASE_URL,
 * while preserving full http(s)/data/blob URLs and local /uploads/ paths.
 */
export function resolveMediaUrl(url) {
  if (!url || typeof url !== "string") return "";
  const clean = url.trim().replace(/\\/g, "/");
  if (!clean) return "";
  if (/^(https?:|data:|blob:)/i.test(clean)) {
    return clean.replace(/^http:\/\/([^/]*amazonaws\.com)/i, "https://$1");
  }
  const path = clean.startsWith("/") ? clean : `/${clean}`;
  if (path.startsWith("/uploads/")) {
    return encodeURI(API_BASE ? `${API_BASE}${path}` : path);
  }
  return encodeURI(`${S3_BASE}${path}`);
}
