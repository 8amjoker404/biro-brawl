import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vite";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
require("../backend/node_modules/dotenv").config({
  path: fileURLToPath(new URL("../backend/.env", import.meta.url)),
});

export default defineConfig({
  define: {
    "import.meta.env.VITE_GOOGLE_CLIENT_ID": JSON.stringify(process.env.GOOGLE_CLIENT_ID || ""),
    "import.meta.env.VITE_GOOGLE_AUTH_ORIGINS": JSON.stringify(
      process.env.VITE_GOOGLE_AUTH_ORIGINS || "http://localhost:3000,http://localhost:5173",
    ),
    "import.meta.env.VITE_API_URL": JSON.stringify(process.env.VITE_API_URL || "http://localhost:3000"),
  },
  devtools: { apply: false },
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
});
