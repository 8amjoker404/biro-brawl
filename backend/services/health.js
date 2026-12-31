const mysqlTables = {
  player_profiles:"user_id username nickname avatar",
  friendships:"low_id high_id sender_id accepted",
  shop_items:"sku kind item_key name color price template",
  player_wallets:"user_id balance inventory revision",
  wallet_entries:"user_id receipt amount description operator_id created_at",
  health_reports:"id checked_at status checks",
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

const sources = {
  ...Object.fromEntries(["player_profiles","friendships","shop_items","player_wallets","wallet_entries"].map(t=>[t,"007_classmates_shop"])),
  users:"001_auth", sessions:"001_auth", admins:"001_auth", user_saves:"002_user_saves",
  user_attendance:"004_google_users_attendance", health_reports:"006_health_reports",
};
export function schemaChecks(columns) {
  return Object.entries(mysqlTables).map(([table, fields]) => {
    const actual = new Set(columns.filter(c => c.tbl === table).map(c => c.col));
    const missing = fields.split(" ").filter(k => !actual.has(k));
    const sql = (sources[table] ?? "005_online_competition") + ".sql";
    return {
      name:table, status:missing.length ? "error" : "ok",
      detail:!actual.size ? "Missing table" : missing.length ? "Missing columns "+missing.join(", ") : "Required columns present",
      fix:!actual.size ? "Check MYSQL_DATABASE and apply "+sql :
        missing.length ? "Back up this table and add the missing columns using "+sql+" as the reference." : "",
    };
  });
}

export function databaseFailure(error) {
  const code = error.code || "DB_UNAVAILABLE";
  const fix = {
    ER_BAD_DB_ERROR:"Create the database or correct MYSQL_DATABASE, then apply migrations 001–007.",
    ER_ACCESS_DENIED_ERROR:"Check MYSQL_USER, MYSQL_PASSWORD and the account's host permissions.",
    ER_TABLEACCESS_DENIED_ERROR:"Check table privileges for the API database user.",
    ER_DBACCESS_DENIED_ERROR:"Grant the API user access to the configured database.",
    ER_CON_COUNT_ERROR:"Check MySQL connection limits and the API connection pool.",
  }[code] || "Check that MySQL is running and reachable at MYSQL_HOST and MYSQL_PORT. Run npm run db:check in backend.";
  return {name:"MySQL",status:"error",detail:code,fix};
}

export async function inspectHealth(pool, realtime) {
  const checks = [];
  const start = Date.now();
  try {
    const [rows] = await pool.query({sql:`SELECT TABLE_NAME AS tbl,COLUMN_NAME AS col
      FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()`, timeout:4000});
    checks.push({name:"MySQL",status:"ok",detail:"Connected in "+(Date.now()-start)+" ms",fix:""},...schemaChecks(rows));
    const valid = name => checks.some(c=>c.name===name && c.status==="ok");
    if (valid("online_migrations")) {
      const [seed] = await pool.query("SELECT version FROM online_migrations WHERE version=5");
      if (!seed.length) checks.push({name:"Online setup",status:"error",detail:"Missing version 5",fix:"Apply 005_online_competition.sql."});
    }
    if (valid("biro_players") && valid("standings")) {
      const [[row]] = await pool.query(`SELECT COUNT(*) AS total,COUNT(s.token) AS ranked
        FROM biro_players b LEFT JOIN standings s USING(token) WHERE b.enabled=1`);
      const missing = Number(row.total)-Number(row.ranked);
      checks.push({name:"Matchmaking",status:missing?"error":Number(row.total)?"ok":"warning",
        detail:missing ? missing+" missing standings" : row.total+" active Biro players",
        fix:missing?"Reapply 005_online_competition.sql to fill missing standings.":Number(row.total)?"":"Enable a Biro player in Admin if queue fallback is wanted."});
    }
  } catch(error) {
    checks.push(databaseFailure(error));
  }
  if (realtime) checks.push(realtime());
  const status = checks.some(c=>c.status==="error")?"error":checks.some(c=>c.status==="warning")?"warning":"ok";
  return {status,checkedAt:new Date().toISOString(),checks};
}

export function healthMonitor(pool,realtime) {
  let last, running;
  async function check(record=false) {
    const report = await inspectHealth(pool,realtime);
    if (record && report.checks.some(c=>c.name==="health_reports" && c.status==="ok")) {
      try {
        await pool.execute("INSERT INTO health_reports(status,checks) VALUES(?,?)",[report.status,JSON.stringify(report.checks)]);
        await pool.query("DELETE FROM health_reports WHERE checked_at < UTC_TIMESTAMP() - INTERVAL 7 DAY");
      } catch {
        report.checks.push({name:"Report history",status:"error",detail:"Could not save report",fix:"Check INSERT and DELETE privileges on health_reports."});
        report.status="error";
      }
    }
    last={time:Date.now(),report};
    return report;
  }
  function read(record=false) {
    if (!record && last && Date.now()-last.time<5000) return Promise.resolve(last.report);
    if (running && !record) return running;
    running=check(record).finally(()=>{running=null;});
    return running;
  }
  async function history() {
    try {
      const [rows]=await pool.query("SELECT checked_at,status,checks FROM health_reports ORDER BY id DESC LIMIT 12");
      return rows.map(r=>({at:r.checked_at,status:r.status,issues:(typeof r.checks==="string"?JSON.parse(r.checks):r.checks).filter(c=>c.status!=="ok")}));
    } catch { return []; }
  }
  return { read, history };
}
