import { leagueStore } from "../league.js";
import { venues } from "../../frontend/src/data/venues.js";
import { emojis, lines } from "../../frontend/src/game/reactions.js";
import { models } from "../../frontend/src/data/pens.js";
import express from "express";
import { randomUUID, randomInt } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import attendance from "../attendance.js";
import { rateLimit } from "../middleware/rateLimit.js";
import {
  start,
  legal,
  playTurn,
  skipTurn,
  friendModes,
} from "../../frontend/src/game/competition.js";

function createPlayRouter(
  file = ":memory:",
  clock = Date.now,
) {
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS ratings(token TEXT PRIMARY KEY, rating INTEGER NOT NULL)",
  );
  const league = leagueStore(db);
  function safeMods(mods, kit) {
    return Object.fromEntries(kit.map(id => {
      const clean = {};
      for (const [key, value] of Object.entries(mods?.[id] || {})) {
        if (["weight","cap","eraser"].includes(key) && [-1,1].includes(value)) clean[key] = value;
        if (key === "coin" && Number.isFinite(value) && Math.abs(value) <= 1) clean.coin = value;
        if (["pair","double","bands","sleeve","tape","crown","wrap"].includes(key) && value === true) clean[key] = true;
        if (key === "wrap" && value === "copper") clean.wrap = value;
      }
      return [id,clean];
    }));
  }
  function begin(m) {
    m.initial = structuredClone(m.state);
    m.moves = [];
    m.requests = [false,false];
    m.players.forEach(q => { q.match = m; });
    return m;
  }
  const register = attendance(db, clock);
  const find = db.prepare("SELECT rating FROM ratings WHERE token=?"),
    update = db.prepare("UPDATE ratings SET rating=? WHERE token=?");
  const players = new Map(),
    waiting = new Map(),
    invites = new Map();
  const inviteRules = new Map(
    friendModes.map((rule) => [rule.id, rule]),
  );
  const codeChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  function makeCode() {
    let code;
    do {
      code = Array.from({ length: 6 }, () => codeChars[randomInt(codeChars.length)]).join("");
    } while (invites.has(code));
    return code;
  }
  function validKit(value, fallback) {
    const ids = Array.isArray(value) ? value : [fallback];
    const kit = [...new Set(ids.filter((id) => Number.isInteger(id) && id >= 0 && id < models.length))].slice(0, 3);
    return kit.length ? kit : [fallback];
  }
  function player(token, rating) {
    let p = players.get(token);
    if (!p) {
      p = { token, rating };
      players.set(token, p);
    }
    p.seen = Date.now();
    return p;
  }
  function matchInfo(match, p, now) {
    return {
      id: match.id,
      previous: match.previous,
      rematch: match.final && match.players.every(q => q.match === match) ? match.requests : null,
      seat: match.players.indexOf(p),
      kind: match.kind,
      names: match.players.map((q) => q.name),
      rating: p.rating,
      state: match.state,
      shot: match.last,
      reactions: match.reactions || [null, null],
      reason: match.reason,
      seconds: Math.max(0, Math.ceil((match.until - now) / 1000)),
      inviteCode: match.inviteCode,
    };
  }
  function settle(match, winner, reason) {
    if (match.final) return;
    match.final = true;
    match.state.winner = winner;
    match.reason = reason;
    if (match.kind !== "Ranked") return league.save(match);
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
      league.save(match);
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
        if (now - p.seen > 30000 && !m.inviteCode)
          settle(m, 1 - m.players.indexOf(p), "Disconnected");
        else if (now > m.until) {
          if (m.inviteCode) {
            const timedOut = m.state.turn;
            m.moves.push(null);
            m.state = skipTurn(m.state).state;
            m.last = { timeout: true, player: timedOut, serial: m.state.serial };
            m.until = now + 90000;
            if (m.state.winner !== null) settle(m, m.state.winner, "Turn limit reached");
          } else settle(m, 1 - m.state.turn, "Turn expired");
        }
      }
      if (now - p.seen > 10000 && waiting.get(p.kind) === p)
        waiting.delete(p.kind);
      if (now - p.seen > 180000) players.delete(key);
    }
    for (const [code, room] of invites)
      if (
        now - room.createdAt > 3600000 ||
        (!room.match && now - room.players[0].seen > 300000)
      ) invites.delete(code);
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
    const p = player(token, account.rating);
    if (action === "board") return { rows:league.board(token, input.friends === true) };
    if (action === "history") return { rows:league.history(token) };
    if (["replay","share","highlight"].includes(action)) return league.recording(token,input);
    if (action === "live" || action === "watch") {
      const matches = [...new Set([...players.values()].map(q => q.match).filter(m => m && !m.inviteCode))];
      if (action === "live") return { rows:matches.filter(m => !m.final).map(m => ({
        id:m.id,kind:m.kind,names:m.players.map(q => q.name),score:m.state.score,
      })) };
      const m = matches.find(m => m.id === input.id);
      if (!m) throw Error("Match unavailable");
      return { id:m.id,kind:m.kind,names:m.players.map(q => q.name),state:m.state,shot:m.last,reason:m.reason };
    }
    if (action === "rematch") {
      const old = p.match;
      if (!old?.final || old.id !== input.match || old.players.some(q => q.match !== old))
        throw Error("Rematch unavailable");
      old.requests[old.players.indexOf(p)] = true;
      if (!old.requests.every(Boolean)) return matchInfo(old,p,now);
      const state = structuredClone(old.initial);
      state.turn = state.first = 1 - state.first;
      const next = begin({ id:randomUUID(), previous:old.id, kind:old.kind, players:old.players,
        state, until:now+90000, inviteCode:old.inviteCode });
      const room = invites.get(old.inviteCode);
      if (room) room.match = next;
      return matchInfo(next,p,now);
    }
    if (action === "createInvite") {
      const rule = inviteRules.get(input.rule);
      if (!rule) throw Error("Unknown friend mode");
      if (p.match && !p.match.final) throw Error("Finish your current match first");
      if (p.match?.final) p.match = null;
      if (waiting.get(p.kind) === p) waiting.delete(p.kind);
      if (p.inviteCode && !invites.get(p.inviteCode)?.match) invites.delete(p.inviteCode);
      const code = makeCode();
      const name = String(input.name || "Player 1").trim().slice(0, 16) || "Player 1";
      const pen = Number.isInteger(input.pen) && input.pen >= 0 && input.pen < models.length ? input.pen : 0;
      const venue = Number.isInteger(input.venue) && input.venue >= 0 && input.venue < venues.length ? input.venue : 0;
      const mods = input.mods && typeof input.mods === "object" && !Array.isArray(input.mods) ? input.mods : {};
      const kit = rule.mode === 2 ? validKit(input.kit, pen) : [pen];
      invites.set(code, { code, rule: input.rule, mode: rule.mode, firstBlood: Boolean(rule.firstBlood), label: rule.label, createdAt: now, venue, mods:safeMods(mods,kit), kit, players: [p] });
      p.name = name;
      p.pen = pen;
      p.inviteCode = code;
      return { rating: p.rating, invitation: { code, rule: input.rule, label: rule.label, waiting: true, names: [name] } };
    }
    if (action === "joinInvite") {
      const code = String(input.code || "").toUpperCase();
      const room = invites.get(code);
      if (!room) throw Error("This invite link has expired or does not exist");
      if (room.match) {
        if (!room.players.includes(p)) throw Error("This room is already full");
        return matchInfo(room.match, p, now);
      }
      if (room.players.includes(p)) return { invitation: { code, rule: room.rule, label: room.label, waiting: true, names: room.players.map((q) => q.name) } };
      if (room.players[0].match || room.players[0].inviteCode !== code)
        throw Error("This invite link has expired or does not exist");
      if (room.players.length >= 2) throw Error("This room is already full");
      if (p.match && !p.match.final) throw Error("Finish your current match first");
      if (p.match?.final) p.match = null;
      if (waiting.get(p.kind) === p) waiting.delete(p.kind);
      const name = String(input.name || "Player 2").trim().slice(0, 16) || "Player 2";
      const pen = Number.isInteger(input.pen) && input.pen >= 0 && input.pen < models.length ? input.pen : 0;
      const guestKit = room.mode === 2 ? validKit(input.kit, pen) : [pen];
      p.name = name;
      p.pen = pen;
      p.inviteCode = code;
      room.players.push(p);
      const [host, guest] = room.players;
      const rivalMods = input.mods && typeof input.mods === "object" && !Array.isArray(input.mods) ? input.mods : {};
      const mode = room.mode;
      const match = {
        id: randomUUID(),
        players: room.players,
        kind: room.label,
        inviteCode: code,
        reactions: [null, null],
        until: now + 90000,
        state: start({
          mode,
          firstBlood: room.firstBlood,
          kit: mode === 2 ? room.kit : [host.pen],
          rivalKit: mode === 2 ? guestKit : [],
          foe: guest.pen,
          venue: room.venue,
          mods: room.mods,
          rivalMods:safeMods(rivalMods,guestKit),
          first: randomInt(2),
        }),
      };
      room.match = begin(match);
      room.players.forEach((q) => { q.match = match; q.inviteCode = code; });
      return matchInfo(match, p, now);
    }
    if (action === "leave") {
      if (waiting.get(p.kind) === p) waiting.delete(p.kind);
      if (p.match && !p.match.final)
        settle(p.match, 1 - p.match.players.indexOf(p), "Forfeit");
      if (p.inviteCode) {
        const room = invites.get(p.inviteCode);
        if (room && !room.match) invites.delete(p.inviteCode);
        p.inviteCode = null;
      }
      const completed = p.match && matchInfo(p.match,p,now);
      p.match = null;
      return { rating: p.rating, completed };
    }
    if (action === "join" && (!p.match || p.match.final)) {
      if (!["Ranked", "Casual"].includes(kind)) throw Error("Unknown queue");
      if (waiting.get(p.kind) === p) waiting.delete(p.kind);
      p.match = null;
      if (p.inviteCode && !invites.get(p.inviteCode)?.match) invites.delete(p.inviteCode);
      p.inviteCode = null;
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
        begin({
          id: randomUUID(),
          players: [q, p],
          kind,
          reactions: [null, null],
          until: now + 90000,
          state: start({
            kit: [ranked ? 0 : q.pen],
            foe: ranked ? 0 : p.pen,
            first: randomInt(2),
          }),
        });
      }
    }
    const m = p.match;
    if (!m) {
      if (action === "shoot") throw Error("Shot rejected");
      const room = p.inviteCode && invites.get(p.inviteCode);
      if (room) return { rating: p.rating, invitation: { code: room.code, rule: room.rule, label: room.label, waiting: !room.match, names: room.players.map((q) => q.name) } };
      return { rating: p.rating, queued: waiting.get(p.kind) === p };
    }
    const seat = m.players.indexOf(p);
    if (action === "react") {
      const { emoji, text } = input;
      if (input.match !== m.id || m.final || !(emojis.includes(emoji) || lines.includes(text)))
        throw Error("Reaction rejected");
      m.reactions[seat] = emojis.includes(emoji) ? { emoji, at: now } : { text, at: now };
      return matchInfo(m, p, now);
    }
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
      m.highlight = { initial:m.state, shot:result.shot };
      m.moves.push(result.shot);
      m.state = result.state;
      m.last = result.shot;
      m.until = Date.now() + 90000;
      if (m.state.winner !== null) settle(m, m.state.winner, "Full time");
    }
    return matchInfo(m, p, now);
  }
  const router = express.Router();
  const safeMessages = new Set([
    "No flick to share", "Rematch unavailable", "Replay unavailable", "Match unavailable",
    "Expected JSON", "Invalid login", "Unknown login", "Unknown queue",
    "Shot rejected", "Reaction rejected", "Unknown friend mode", "Finish your current match first",
    "This invite link has expired or does not exist", "This room is already full",
  ]);

  router.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.use(express.json({ limit: "2kb" }));
  router.use((error, req, res, next) => {
    if (!error) return next();
    const tooLarge = error.type === "entity.too.large";
    return res.status(tooLarge ? 413 : 400).json({
      error: tooLarge ? "Too large" : "Invalid JSON",
    });
  });

  const limitGuestRegistration = rateLimit({ limit: 12, windowMs: 15 * 60 * 1000 });
  router.post("/", (req, res, next) => {
    if (req.body?.action === "register") return limitGuestRegistration(req, res, next);
    return next();
  }, (req, res) => {
    try {
      if (Buffer.byteLength(JSON.stringify(req.body ?? null)) > 2048) return res.status(413).json({ error:"Too large" });
      if (!req.is("application/json")) throw Error("Expected JSON");
      return res.json(handle(req.body));
    } catch (error) {
      return res.status(400).json({
        error: safeMessages.has(error.message) ? error.message : "Request rejected",
      });
    }
  });

  router.close = () => {
    clearInterval(timer);
    db.close();
  };
  return router;
}
export { createPlayRouter };
