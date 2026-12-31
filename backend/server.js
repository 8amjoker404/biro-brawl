import { migrateShop } from "./services/shop.js";
import { communityRouter } from "./routes/community.routes.js";
import express from "express";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { attachRealtime } from "./services/realtime.js";
import { healthMonitor, databaseFailure } from "./services/health.js";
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

export function startServer({ connect = createPool, port = process.env.PORT || 3000 } = {}) {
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
  const server = createServer(app);
  let health, startupFailed = false;
  app.get("/", (req, res) => {
    res.set("Cache-Control", "no-store").json({
      message: "Biro Brawl backend is running",
      health: "/api/health",
    });
  });
  app.get("/api/health", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!health && !startupFailed) {
      return res.set("Retry-After", "3").status(503).json({
        status: "starting", message: "Database setup in progress. Retry in a few seconds.",
      });
    }
    if (startupFailed) {
      return res.status(503).json({
        status: "error", code: "STARTUP_FAILED",
        fix: "Check the API startup log and database settings, then restart the app.",
      });
    }
    const { status } = await health.read();
    if (status === "error") {
      return res.status(503).json({
        status, code: "CHECK_FAILED", fix: "Open Admin > Health for details or run the database check.",
      });
    }
    res.json({ status });
  });
  server.listen(port, () => console.log("Biro Brawl API listening on", server.address().port));
  app.use((req,res,next) => health && !startupFailed ? next() :
    res.status(503).json({error: startupFailed ? "API startup failed" : "API starting"}));

  connect()
    .then(async (pool) => {
      await migrateOnline(pool);
      const sql=readFileSync(path.join(here,"migrations/006_health_reports.sql"),"utf8");
      await pool.query(sql.replace(/^USE biro_brawl;/,""));
      await migrateShop(pool);
      const adminEmail = process.env.ADMIN_EMAIL || "8amlight@gmail.com";
      const authRouter = createAuthRouter({
        pool,
        googleClientId: process.env.GOOGLE_CLIENT_ID,
        adminEmail,
      });
      const play = createPlayRouter(pool,Date.now,true);
      const userRouter = createUserRouter(
        pool,
        Date.now,
        adminEmail,
        play.trophies,
      );
      health=healthMonitor(pool,attachRealtime(server,play,userRouter,allowedOrigins));
      const record = () => health.read(true).then(report=>{
        if (report.status==="error") console.error("Health checks failed",report.checks.filter(c=>c.status==="error"));
      }).catch(error=>console.error("Health report failed",error.code));
      void record();
      const monitor=setInterval(record,300000);
      monitor.unref();
      server.once("close",()=>{clearInterval(monitor);play.close();void pool.end();});
      const adminRouter = createAdminRouter({
        health,
        bots: play.bots,
        trophies: play.trophies,
        pool,
        adminEmail,
      });

      // Each API feature is mounted from its own route module.
      app.use("/api/community",communityRouter(pool,userRouter.authenticate,adminEmail));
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

    })
    .catch((error) => {
      startupFailed = true;
      console.error("Database startup failed", databaseFailure(error), "Run npm run db:check and restart the API.");
    });
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startServer();
