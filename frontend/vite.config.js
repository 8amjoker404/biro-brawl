import process from "node:process";
import { createRequire } from "node:module";
const requireServer = createRequire(import.meta.url);
function attach(server) {
  // Vite restarts in-process. Reload the API when attaching a fresh server.
  for (const file of ["../backend/server.js", "../backend/attendance.js"]) {
    delete requireServer.cache[requireServer.resolve(file)];
  }
  const api = requireServer("../backend/server.js")(process.env.BIRO_DB);
  server.middlewares.use("/api/play", api);
  const { createAuth, createPool } = requireServer("../backend/routes/auth.routes.js");
  const poolPromise = createPool();
  const authPromise = poolPromise.then((pool) => createAuth({
    pool,
    googleClientId: process.env.GOOGLE_CLIENT_ID,
  }));
  server.middlewares.use((req, res, next) => {
    const url = new URL(req.url, "http://localhost");
    const authRoute =
      (req.method === "POST" && ["/api/auth/google", "/api/auth/register", "/api/auth/login", "/lia"].includes(url.pathname)) ||
      (req.method === "GET" && url.pathname === "/api/account/me") ||
      (req.method === "PUT" && url.pathname === "/api/account/save");
    if (!authRoute) return next();
    authPromise
      .then((auth) => auth(req, res, url))
      .catch((error) => {
        console.error("MySQL auth unavailable:", error.message);
        if (!res.headersSent) {
          res.writeHead(503, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Account service is unavailable" }));
        }
      });
  });
  poolPromise.catch((error) => console.error("MySQL auth unavailable:", error.message));
  server.httpServer?.once("close", () => poolPromise.then((pool) => pool.end()).catch(() => {}));
  server.httpServer?.once("close", api.close);
}
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
requireServer("../backend/node_modules/dotenv").config({ path: fileURLToPath(new URL("../backend/.env", import.meta.url)) });

// https://vite.dev/config/
export default defineConfig({
  define: {
    "import.meta.env.VITE_GOOGLE_CLIENT_ID": JSON.stringify(process.env.GOOGLE_CLIENT_ID || ""),
    "import.meta.env.VITE_GOOGLE_AUTH_ORIGINS": JSON.stringify(process.env.VITE_GOOGLE_AUTH_ORIGINS || "http://localhost:3000"),
  },
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: false,
  },
  plugins: [
    {
      name: "online-duels",
      configureServer: attach,
    },
    react(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
});
