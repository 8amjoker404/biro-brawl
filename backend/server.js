import express from "express";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPlayRouter } from "./routes/play.routes.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { createAdminRouter } from "./routes/admin.routes.js";
import { createUserRouter } from "./routes/user.routes.js";
import { migrateOnline } from "./db/online.js";
import { createPool } from "./db/pool.js";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, ".env") });

// Preserve the handler export used by the existing local API checks.
function createPlayService(file, clock) {
  const app = express();
  const play = createPlayRouter(file, clock);
  app.use(express.json({ limit: "2kb" }));
  app.use((req, res, next) => {
    const queryAt = req.url.indexOf("?");
    req.url = queryAt < 0 ? "/" : "/" + req.url.slice(queryAt);
    return play(req, res, next);
  });
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    res.status(error.type === "entity.too.large" ? 413 : 400).json({
      error: error.type === "entity.too.large" ? "Too large" : "Invalid JSON",
    });
  });
  app.close = () => play.close();
  return app;
}

export default createPlayService;

export function mountPlay(app, play, userRouter) {
  app.use("/api/play", (req, res, next) => {
    if (req.headers.authorization) return userRouter.authenticate(req, res, next);
    if (req.body?.action === "join" && req.body.kind === "Ranked")
      return res.status(401).json({ error: "Sign in to play ranked matches" });
    next();
  }, play);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = express();
  const allowedOrigins = new Set(
    (process.env.FRONTEND_ORIGINS || "http://localhost:5173,http://localhost:3000")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
      res.setHeader("Access-Control-Max-Age", "600");
      res.setHeader("Vary", "Origin");
    }
    if (req.method === "OPTIONS")
      return res.sendStatus(origin && !allowedOrigins.has(origin) ? 403 : 204);
    next();
  });

  app.use(express.json({ limit: "150kb" }));
  app.get("/api/health", (req, res) => res.json({ status: "ok" }));

  createPool()
    .then(async (pool) => {
      await migrateOnline(pool);
      const adminEmail = process.env.ADMIN_EMAIL || "8amlight@gmail.com";
      const authRouter = createAuthRouter({
        pool,
        googleClientId: process.env.GOOGLE_CLIENT_ID,
        adminEmail,
      });
      const play = createPlayRouter(pool);
      const userRouter = createUserRouter(
        pool,
        Date.now,
        adminEmail,
        play.trophies,
      );
      const adminRouter = createAdminRouter({
        bots: play.bots,
        trophies: play.trophies,
        pool,
        adminEmail,
      });

      // Each API feature is mounted from its own route module.
      mountPlay(app, play, userRouter);
      app.use("/api/auth", authRouter);
      app.use("/api/users", userRouter);
      app.use("/api/admin", adminRouter);
      app.use((req, res) =>
        res.status(404).json({ error: "API route not found" }),
      );
      app.use((error, req, res, next) => {
        console.error("API request failed", error);
        res.status(error.type === "entity.too.large" ? 413 : 400).json({
          error: error.type === "entity.too.large" ? "Request too large" : "Invalid request",
        });
      });

      app.listen(process.env.PORT || 3000, () => {
        console.log(`Biro Brawl API listening on ${process.env.PORT || 3000}`);
      });
    })
    .catch((error) => {
      console.error("Could not connect to MySQL. Check MYSQL_* settings.", error.message);
      process.exitCode = 1;
    });
}
