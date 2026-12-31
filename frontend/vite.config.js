import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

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
  },
});
