import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

const proxyTarget = process.env.VITE_PROXY_TARGET || "http://127.0.0.1:5000";

const proxyConfig = {
  "/api": {
    target: proxyTarget,
    changeOrigin: true,
  },
  "/socket.io": {
    target: proxyTarget,
    changeOrigin: true,
    ws: true,
  },
  "/auth": {
    target: proxyTarget,
    changeOrigin: true,
  },
  "/static": {
    target: proxyTarget,
    changeOrigin: true,
  },
};

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version || "1.0.0"),
  },
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: proxyConfig,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
    proxy: proxyConfig,
  },
});
