import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

// Use the same 005 file as the manual deployment. Execute trusted statements
// individually on one connection, including the seed transaction.
export async function migrateOnline(pool) {
  const connection = await pool.getConnection();
  try {
    const sql = readFileSync(new URL("../migrations/005_online_competition.sql",import.meta.url),"utf8");
    for (const raw of sql.replace(/^--.*$/gm,"").split(";")) {
      const statement = raw.trim();
      if (statement && statement !== "USE biro_brawl") await connection.query(statement);
    }
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

function queries(executor, mysql) {
  const all = async (sql,...args) => mysql ? (await executor.execute(sql,args))[0] : executor.prepare(sql).all(...args);
  const run = async (sql,...args) => mysql ? (await executor.execute(sql,args))[0] : executor.prepare(sql).run(...args);
  const get = async (...args) => (await all(...args))[0];
  const insert = mysql ? "INSERT IGNORE" : "INSERT OR IGNORE";
  return { all, run, get, insert, mysql };
}

export function onlineStore(source) {
  const mysql = typeof source !== "string";
  const db = mysql ? source : new DatabaseSync(source);
  if (!mysql) db.exec(readFileSync(new URL("../migrations/sqlite/online.sql", import.meta.url),"utf8"));
  async function transaction(work) {
    const conn = mysql ? await db.getConnection() : db;
    try {
      if (mysql) await conn.beginTransaction();
      else conn.exec("BEGIN IMMEDIATE");
      const result = await work(queries(conn,mysql));
      if (mysql) await conn.commit();
      else conn.exec("COMMIT");
      return result;
    } catch (error) {
      if (mysql) await conn.rollback();
      else conn.exec("ROLLBACK");
      throw error;
    } finally {
      if (mysql) conn.release();
    }
  }
  return { ...queries(db,mysql), transaction, close() { if (!mysql) db.close(); } };
}
