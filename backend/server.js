const { models } = require("../frontend/src/data/pens.js");
const { randomUUID } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const {
  start,
  legal,
  playTurn,
} = require("../frontend/src/game/competition.js");

function service(
  file = ":memory:",
  clock = Date.now,
) {
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS ratings(token TEXT PRIMARY KEY, rating INTEGER NOT NULL)",
  );
  const register = require("./attendance")(db, clock);
  const find = db.prepare("SELECT rating FROM ratings WHERE token=?"),
    update = db.prepare("UPDATE ratings SET rating=? WHERE token=?");
  const players = new Map(),
    waiting = new Map();
  function settle(match, winner, reason) {
    if (match.final) return;
    match.final = true;
    match.state.winner = winner;
    match.reason = reason;
    if (match.kind !== "Ranked") return;
    const [a, b] = match.players;
    const change = Math.round(
      32 *
        ((winner === 0 ? 1 : 0) -
          1 / (1 + 10 ** ((b.rating - a.rating) / 400))),
    );
    db.exec("BEGIN");
    try {
      update.run(a.rating + change, a.token);
      update.run(b.rating - change, b.token);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    a.rating += change;
    b.rating -= change;
  }
  function clean(now) {
    for (const [key, p] of players) {
      if (p.match && !p.match.final) {
        const m = p.match;
        if (now - p.seen > 30000)
          settle(m, 1 - m.players.indexOf(p), "Disconnected");
        else if (now > m.until) settle(m, 1 - m.state.turn, "Turn expired");
      }
      if (now - p.seen > 10000 && waiting.get(p.kind) === p)
        waiting.delete(p.kind);
      if (now - p.seen > 180000) players.delete(key);
    }
  }
  const timer = setInterval(() => clean(Date.now()), 2000);
  timer.unref();
  function handle(input) {
    const { action, kind, token } = input,
      now = Date.now();
    clean(now);
    if (action === "register") {
      const id = randomUUID();
      db.prepare("INSERT INTO ratings VALUES(?,1000)").run(id);
      return { token: id, rating: 1000 };
    }
    if (typeof token !== "string" || token.length !== 36)
      throw Error("Invalid login");
    const account = find.get(token);
    if (!account) throw Error("Unknown login");
    if (action === "attendance" || action === "claimAttendance")
      return register(token, action === "claimAttendance", input.day);
    let p = players.get(token);
    if (!p) {
      p = { token, rating: account.rating };
      players.set(token, p);
    }
    p.seen = now;
    if (action === "leave") {
      if (waiting.get(p.kind) === p) waiting.delete(p.kind);
      if (p.match && !p.match.final)
        settle(p.match, 1 - p.match.players.indexOf(p), "Forfeit");
      p.match = null;
      return { rating: p.rating };
    }
    if (action === "join" && (!p.match || p.match.final)) {
      if (!["Ranked", "Casual"].includes(kind)) throw Error("Unknown queue");
      if (waiting.get(p.kind) === p) waiting.delete(p.kind);
      p.match = null;
      p.kind = kind;
      p.name = String(input.name || "Guest").slice(0, 16);
      p.pen =
        Number.isInteger(input.pen) &&
        input.pen >= 0 &&
        input.pen < models.length
          ? input.pen
          : 0;
      const q = waiting.get(kind);
      if (!q) waiting.set(kind, p);
      else {
        waiting.delete(kind);
        const ranked = kind === "Ranked";
        p.match = q.match = {
          id: randomUUID(),
          players: [q, p],
          kind,
          until: now + 90000,
          state: start({
            kit: [ranked ? 0 : q.pen],
            foe: ranked ? 0 : p.pen,
            first: Math.floor(Math.random() * 2),
          }),
        };
      }
    }
    const m = p.match;
    if (!m) return { rating: p.rating, queued: waiting.get(p.kind) === p };
    const seat = m.players.indexOf(p);
    if (action === "shoot") {
      if (
        input.match !== m.id ||
        input.serial !== m.state.serial ||
        seat !== m.state.turn ||
        !input.shot ||
        !legal(m.state, input.shot)
      )
        throw Error("Shot rejected");
      const { index, angle, offset, power } = input.shot;
      const result = playTurn(m.state, { index, angle, offset, power });
      m.state = result.state;
      m.last = result.shot;
      m.until = Date.now() + 90000;
      if (m.state.winner !== null) settle(m, m.state.winner, "Full time");
    }
    return {
      id: m.id,
      seat,
      kind: m.kind,
      names: m.players.map((q) => q.name),
      rating: p.rating,
      state: m.state,
      shot: m.last,
      reason: m.reason,
      seconds: Math.max(0, Math.ceil((m.until - now) / 1000)),
    };
  }
  const middleware = async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    try {
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json"
      )
        throw Error("Expected JSON");
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2048) throw Error("Too large");
      }
      res.end(JSON.stringify(handle(JSON.parse(body))));
    } catch {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Request rejected" }));
    }
  };
  middleware.close = () => {
    clearInterval(timer);
    db.close();
  };
  return middleware;
}
module.exports = service;
if (require.main === module) {
  const http = require("node:http"),
    fs = require("node:fs"),
    root = path.resolve(__dirname, "../frontend/dist"),
    api = service(process.env.BIRO_DB);
  const { createAuth, createPool } = require("./routes/auth.routes");
  createPool().then((pool) => {
    const auth = createAuth({ pool, googleClientId: process.env.GOOGLE_CLIENT_ID });
    http.createServer((req, res) => {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname === "/api/play") return api(req, res);
      if (
        (req.method === "POST" && ["/api/auth/google", "/api/auth/register", "/api/auth/login", "/lia"].includes(url.pathname)) ||
        (req.method === "GET" && url.pathname === "/api/account/me") ||
        (req.method === "PUT" && url.pathname === "/api/account/save")
      ) return auth(req, res, url);
      const file = path.join(
        root,
        ["/", "/lia", "/signin"].includes(url.pathname)
          ? "index.html"
          : url.pathname,
      );
      if (
        !file.startsWith(root + path.sep) ||
        !fs.statSync(file, { throwIfNoEntry: false })?.isFile()
      ) {
        res.writeHead(404);
        return res.end();
      }
      res.setHeader(
        "Content-Type",
        {
          ".js": "text/javascript",
          ".html": "text/html",
          ".css": "text/css",
          ".webp": "image/webp",
          ".woff2": "font/woff2",
          ".svg": "image/svg+xml",
        }[path.extname(file)] || "application/octet-stream",
      );
      fs.createReadStream(file).pipe(res);
    }).listen(process.env.PORT || 3000);
  }).catch((error) => {
    console.error("Could not connect to MySQL. Check MYSQL_* settings.", error.message);
    process.exitCode = 1;
  });
}
