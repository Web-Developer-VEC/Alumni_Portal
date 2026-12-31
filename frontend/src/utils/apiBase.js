import { Capacitor } from "@capacitor/core";

const rawEnvUrl = (import.meta.env.VITE_URL || "").trim().replace(/\/+$/, "");

// Web uses same-origin reverse proxy (Vite dev proxy in dev, Nginx in prod).
// Native Capacitor builds use VITE_URL (or production domain fallback).
export const BACKEND_URL = Capacitor.isNativePlatform()
  ? rawEnvUrl || "https://vecconnect.duckdns.org"
  : typeof window !== "undefined"
    ? window.location.origin
    : rawEnvUrl;
