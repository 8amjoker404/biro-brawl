import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
dotenv.config({path:resolve(root,".env")});
const env = process.env;
const mysqlTables = {
  users:"id google_sub email display_name avatar_url created_at updated_at",
  sessions:"token_hash user_id admin_id expires_at created_at",
  admins:"id email password_hash created_at",
  user_saves:"user_id save_data updated_at",
  user_attendance:"user_id day slot reward created_at",
  online_intro:"token seen_at", online_migrations:"version",
  ratings:"token rating", competitors:"token name", attendance:"token day slot reward",
  duels:"id a b at kind friends winner names recording share",
  standings:"token trophies wins losses",
  biro_players:"token name pen avatar style enabled",
  biro_training:"token strategy games wins",
};
function checkColumns(table, expected, actual) {
  const missing = expected.split(" ").filter(key => !actual.includes(key));
  if (missing.length) throw Error(table+" missing columns "+missing.join(", "));
}
const mysqlDb = await mysql.createConnection({
  host:env.MYSQL_HOST || "127.0.0.1", port:Number(env.MYSQL_PORT || 3306),
  database:env.MYSQL_DATABASE || "biro_brawl", user:env.MYSQL_USER || "root",
  password:env.MYSQL_PASSWORD || "",
});
try {
  for (const [table,cols] of Object.entries(mysqlTables)) {
    const [rows] = await mysqlDb.query("SHOW COLUMNS FROM ??",[table]);
    checkColumns(table,cols,rows.map(r=>r.Field));
  }
  const [players] = await mysqlDb.query("SELECT name, trophies, wins, losses, enabled FROM biro_players JOIN standings USING(token)");
  console.log("MySQL account and competition schema passed", players);
} finally {
  await mysqlDb.end();
}
