import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = (
    env.VITE_PROXY_TARGET ||
    env.VITE_URL ||
    "http://127.0.0.1:5000"
  ).replace(/\/+$/, "");

  const proxyConfig = {
    "/api": {
      target: proxyTarget,
      changeOrigin: true,
      secure: true,
      cookieDomainRewrite: "",
    },
    "/socket.io": {
      target: proxyTarget,
      changeOrigin: true,
      secure: true,
      ws: true,
    },
    "/auth": {
      target: proxyTarget,
      changeOrigin: true,
      secure: true,
    },
    "/static": {
      target: proxyTarget,
      changeOrigin: true,
      secure: true,
    },
  };

  return {
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version || "1.0.0"),
    },
    plugins: [react(), tailwindcss()],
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
  };
});
