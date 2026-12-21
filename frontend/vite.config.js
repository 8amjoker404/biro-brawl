import { createRequire } from "node:module";
const requireServer = createRequire(import.meta.url);
function attach(server) {
  const api = requireServer("../backend/server.js")();
  server.middlewares.use("/api/play", api);
  server.httpServer?.once("close", api.close);
}
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: false,
  },
  plugins: [
    {
      name: "online-duels",
      configureServer: attach,
      configurePreviewServer: attach,
    },
    react(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
});
