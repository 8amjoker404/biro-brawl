import { inspectHealth } from "../services/health.js";
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
dotenv.config({path:resolve(root,".env")});
const env = process.env;
const pool = mysql.createPool({
  host:env.MYSQL_HOST || "127.0.0.1", port:Number(env.MYSQL_PORT || 3306),
  database:env.MYSQL_DATABASE || "biro_brawl", user:env.MYSQL_USER || "root",
  password:env.MYSQL_PASSWORD || "", connectTimeout:4000,
});
try {
  const report = await inspectHealth(pool);
  console.table(report.checks);
  if (report.status === "error") process.exitCode = 1;
} finally {
  await pool.end();
}
