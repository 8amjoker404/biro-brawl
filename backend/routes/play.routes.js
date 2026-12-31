import { extraPens,matchLoadout,safeMods } from "../services/shop.js";
import { onlineStore } from "../db/online.js";
import { biroPlayers } from "../services/biroPlayers.js";
import { leagueStore } from "../services/league.js";
import { venues } from "../shared/data/venues.js";
import { emojis, lines } from "../shared/game/reactions.js";
import { models } from "../shared/data/pens.js";
import express from "express";
import { randomUUID, randomInt } from "node:crypto";
import { guestAttendance } from "../services/attendance.js";
import { rateLimit } from "../middleware/rateLimit.js";
import {
  choose,
  start,
  legal,
  playTurn,
  skipTurn,
  friendModes,
} from "../shared/game/competition.js";

function createPlayRouter(
  file = ":memory:",
  clock = Date.now,
  community = false,
) {
  const db = onlineStore(file);
  // Keep turns, timeout processing and admin mutations in order across async SQL calls.
  const changed = new Set();
  const listeners = new Set();
  let pending = Promise.resolve();
  function serial(work) {
    const task = pending.then(async () => {
      try { return await work(); }
      finally {
        for (const m of changed) {
          for (const listener of listeners) {
            listener(m.id, m.players.filter(q => !q.bot && q.match === m)
              .map(q => [q.token,matchInfo(m,q,clock())]), m.inviteCode ? null : spectator(m));
          }
        }
        changed.clear();
      }
    });
    pending = task.catch(() => {});
    return task;
  }
  const league = leagueStore(db,community);
  async function begin(m) {
    m.initial = structuredClone(m.state);
    m.moves = [];
    m.requests = [false,false];
    m.reactions ??= [null,null];
    m.players.forEach(q => { q.match = m; });
    for (const q of m.players) if (q.bot) Object.assign(q, await bots.plan(q));
    schedule(m);
    changed.add(m);
    return m;
  }
  const accountFor = token => db.get("SELECT rating,trophies FROM ratings JOIN standings USING(token) WHERE token=?",token);
  async function createAccount(token) {
    await db.transaction(async tx => {
      await tx.run(`${tx.insert} INTO ratings VALUES(?,1000)`,token);
      await tx.run(`${tx.insert} INTO standings(token) VALUES(?)`,token);
    });
  }
  const players = new Map(),
    waiting = new Map(),
    invites = new Map();
  const bots = biroPlayers(db, players);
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
  function player(token, account) {
    let p = players.get(token);
    if (!p) {
      p = { token, ...account };
      players.set(token, p);
    }
    p.seen = clock();
    return p;
  }
  // Aiming is transient. It never advances the referee, changes a turn or enters a replay.
  const aimListeners = new Set();
  function currentAim(m) {
    return !m.final && m.aim?.serial===m.state.serial && m.aim.until>=clock() ? m.aim : null;
  }
  function preview(key, input) {
    const p=players.get(key), m=p?.match;
    if (!m || m.final || m.id!==input.match || m.state.serial!==input.serial ||
        m.players[m.state.turn]!==p || clock()>m.until) return false;
    let shot=null;
    if(input.shot!==null){
      const {index,offset,power,angle}=input.shot||{};
      if(!Number.isFinite(power)||power<0||power>1||
         !legal(m.state,{index,offset,angle,power:Math.max(0.1,power)}))return false;
      shot={index,offset,power,angle};
    }
    const at=clock();
    m.aim={id:m.id,serial:m.state.serial,shot,at,until:at+1700};
    const other=m.players[1-m.state.turn];
    for(const listener of aimListeners)listener(m.aim,other.token,!m.inviteCode);
    return true;
  }
  function matchInfo(match, p, now) {
    return {
      id: match.id, extraPens:extraPens(),
      aim:currentAim(match),
      deadline: match.until,
      shotAt: match.shotAt,
      serverTime: clock(),
      previous: match.previous,
      rematch: match.final && match.players.every(q => q.match === match) ? match.requests : null,
      seat: match.players.indexOf(p),
      kind: match.kind,
      names: match.players.map((q) => q.name),
      rating: p.rating,
      trophies: p.trophies,
      trophyChange: match.changes?.[match.players.indexOf(p)] ?? 0,
      avatars: match.players.map(q => q.avatar ?? null),
      state: match.state,
      shot: match.last,
      reactions: match.reactions || [null, null],
      reason: match.reason,
      seconds: Math.max(0, Math.ceil((match.until - now) / 1000)),
      inviteCode: match.inviteCode,
    };
  }
  function spectator(m) {
    return { id:m.id,extraPens:extraPens(),kind:m.kind,names:m.players.map(q => q.name),avatars:m.players.map(q => q.avatar ?? null),
      aim:currentAim(m),state:m.state,shot:m.last,reason:m.reason,deadline:m.until,serverTime:clock(),shotAt:m.shotAt };
  }
  async function settle(match, winner, reason) {
    if (match.final) return;
    match.state.winner = winner;
    match.reason = reason;
    const ranked = match.kind === "Ranked";
    const [a, b] = match.players;
    const change = Math.round(
      32 *
        ((winner === 0 ? 1 : 0) -
          1 / (1 + 10 ** ((b.rating - a.rating) / 400))),
    );
    const changes = match.players.map((q,seat) => !ranked ? 0 :
      seat === winner ? 10 : -Math.min(5,q.trophies));
    await db.transaction(async tx => {
      await league.save(tx,match);
      for (const [seat,q] of match.players.entries()) {
        if (ranked) {
          await tx.run("UPDATE ratings SET rating=? WHERE token=?",q.rating+(seat===0 ? change : -change),q.token);
          await tx.run("UPDATE standings SET trophies=trophies+?,wins=wins+?,losses=losses+? WHERE token=?",
            changes[seat],Number(seat===winner),Number(seat!==winner),q.token);
        }
        if (q.bot && match.state.stats[seat].shots) await bots.train(tx,q,seat===winner);
      }
    });
    match.changes = changes;
    a.trophies += changes[0];
    b.trophies += changes[1];
    match.final = true;
    changed.add(match);
    if (ranked) {
      a.rating += change;
      b.rating -= change;
    }
  }
  async function pair(q,p,kind,now) {
    waiting.delete(kind);
    await begin({
      id: randomUUID(), players: [q,p], kind, reactions: [null,null], until: now+90000,
      state: start({ kit:[q.pen], foe:p.pen, mods:q.mods||{}, rivalMods:p.mods||{}, first:randomInt(2) }),
    });
  }
  function schedule(m) {
    m.aim=null;
    const bot=m.players[m.state.turn];
    m.botAt=null;
    if (!bot?.bot) return;
    m.botShot=choose({...m.state,level:bot.level},m.state.turn,bot.strategy,
      Math.random,{limit:3+2*bot.level,counterChecks:false});
    const at=clock();
    m.botAt=at+2200+randomInt(1200);
    m.aim={id:m.id,serial:m.state.serial,shot:m.botShot,at,pullAt:m.botAt-1300,until:m.botAt+2100};
  }
  async function flick(m, shot) {
    const result = playTurn(m.state, shot);
    m.highlight = { initial:m.state, shot:result.shot };
    m.moves.push(result.shot);
    m.state = result.state;
    m.last = result.shot;
    m.shotAt = clock();
    m.until = m.shotAt+90000;
    if (m.state.winner !== null) await settle(m, m.state.winner, "Full time");
    else schedule(m);
    changed.add(m);
  }
  async function clean(now) {
    for (const [kind,q] of waiting) {
      if (now-q.seen > 10000) waiting.delete(kind);
      else if (now-q.joined >= 8000 && now-q.seen < 4000) {
        const row = await bots.select(q.trophies);
        if (!row) continue;
        const bot = player(row.token,await accountFor(row.token));
        Object.assign(bot,{bot:true,name:row.name,style:row.style,avatar:row.avatar,pen:row.pen});
        await pair(q,bot,kind,now);
      }
    }
    for (const [key, p] of players) {
      if (p.bot) continue;
      if (p.match && !p.match.final) {
        const m = p.match;
        if (now - p.seen > 30000 && !m.inviteCode)
          await settle(m, 1 - m.players.indexOf(p), "Disconnected");
        // Only server-measured latency can extend a turn. The board is
        // stationary until the server accepts a legal shot for this serial.
        else if (now > m.until + (m.players[m.state.turn]?.grace || 0)) {
          if (m.inviteCode) {
            const timedOut = m.state.turn;
            m.moves.push(null);
            m.state = skipTurn(m.state).state;
            m.last = { timeout: true, player: timedOut, serial: m.state.serial };
            m.shotAt = now;
            m.until = now + 90000;
            changed.add(m);
            if (m.state.winner !== null) await settle(m, m.state.winner, "Turn limit reached");
          } else await settle(m, 1 - m.state.turn, "Turn expired");
        } else if (m.botAt && now >= m.botAt) {
          await flick(m,m.botShot);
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
  const timer = setInterval(() => serial(() => clean(clock())).catch(error =>
    console.error("Online match tick failed", error.code || error.message)), 2000);
  timer.unref();
  async function handle(input, user, now) {
    const token = user ? "account:"+user.id : input.token;
    const { action, kind } = input;
    await clean(now);
    if (action === "register") {
      const id = randomUUID();
      await createAccount(id);
      return { token:id,rating:1000,trophies:0 };
    }
    if (!user && (typeof token !== "string" || !/^[0-9a-f-]{36}$/i.test(token)))
      throw Error("Invalid login");
    let account = players.get(token) || await accountFor(token);
    if (!account && user) {
      await createAccount(token);
      account = await accountFor(token);
    }
    if (!account) throw Error("Unknown login");
    if (action === "attendance" || action === "claimAttendance")
      return guestAttendance(db,clock,token,action==="claimAttendance",input.day);
    if (community && ["join","createInvite","joinInvite"].includes(action))
      input=await matchLoadout(file,user,input);
    const p = player(token,account);
    if (["join","createInvite","joinInvite"].includes(action) && (!p.match || p.match.final)) {
      p.avatar=Number.isInteger(input.avatar) && input.avatar>=0 && input.avatar<10 ? input.avatar : 0;
    }
    if (action === "introSeen") {
      await db.run(`${db.insert} INTO online_intro(token,seen_at) VALUES(?,?)`,token,now);
      p.introSeen=true;
      return {introSeen:true};
    }
    if (action === "status" && p.introSeen == null)
      p.introSeen = Boolean(await db.get("SELECT token FROM online_intro WHERE token=?",token));
    if (action === "board") return { rows:await league.board(token,input.friends===true) };
    if (action === "history") return { rows:await league.history(token) };
    if (["replay","share","highlight"].includes(action)) return {...await league.recording(token,input),extraPens:extraPens()};
    if (action === "live" || action === "watch") {
      const matches = [...new Set([...players.values()].map(q => q.match).filter(m => m && !m.inviteCode))];
      if (action === "live") return { rows:matches.filter(m => !m.final).map(m => ({
        id:m.id,kind:m.kind,names:m.players.map(q => q.name),score:m.state.score,
      })) };
      const m = matches.find(m => m.id === input.id);
      if (!m) throw Error("Match unavailable");
      return spectator(m);
    }
    if (action === "rematch") {
      const old = p.match;
      if (!old?.final || old.id !== input.match || old.players.some(q => q.match !== old))
        throw Error("Rematch unavailable");
      const bot = old.players.find(q => q.bot);
      if (bot) {
        const profile = (await bots.list()).find(row => row.token === bot.token && row.enabled);
        if (!profile) throw Error("Rematch unavailable");
        old.requests[old.players.indexOf(bot)] = true;
      }
      old.requests[old.players.indexOf(p)] = true;
      changed.add(old);
      if (!old.requests.every(Boolean)) return matchInfo(old,p,now);
      const state = structuredClone(old.initial);
      state.turn = state.first = 1 - state.first;
      const next = await begin({ id:randomUUID(), previous:old.id, kind:old.kind, players:old.players,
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
      return { trophies: p.trophies, rating: p.rating, invitation: { code, rule: input.rule, label: rule.label, waiting: true, names: [name] } };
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
      room.match = await begin(match);
      room.players.forEach((q) => { q.match = match; q.inviteCode = code; });
      return matchInfo(match, p, now);
    }
    if (action === "leave") {
      if (waiting.get(p.kind) === p) waiting.delete(p.kind);
      if (p.match && !p.match.final)
        await settle(p.match, 1 - p.match.players.indexOf(p), "Forfeit");
      if (p.inviteCode) {
        const room = invites.get(p.inviteCode);
        if (room && !room.match) invites.delete(p.inviteCode);
        p.inviteCode = null;
      }
      if (p.match) changed.add(p.match);
      const completed = p.match && matchInfo(p.match,p,now);
      p.match = null;
      return { trophies: p.trophies, rating: p.rating, completed };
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
      p.mods=safeMods(input.mods,[p.pen]);
      const q = waiting.get(kind);
      if (!q) {
        p.joined = now;
        waiting.set(kind,p);
      } else await pair(q,p,kind,now);
    }
    const m = p.match;
    if (!m) {
      if (action === "shoot") throw Error("Shot rejected");
      const room = p.inviteCode && invites.get(p.inviteCode);
      if (room) return { trophies: p.trophies, rating: p.rating, invitation: { code: room.code, rule: room.rule, label: room.label, waiting: !room.match, names: room.players.map((q) => q.name) } };
      return { trophies: p.trophies, rating: p.rating, introSeen: p.introSeen, queued: waiting.get(p.kind) === p };
    }
    const seat = m.players.indexOf(p);
    if (action === "react") {
      const { emoji, text } = input;
      if (input.match !== m.id || m.final || !(emojis.includes(emoji) || lines.includes(text)))
        throw Error("Reaction rejected");
      changed.add(m);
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
      await flick(m,{index,angle,offset,power});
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

  router.onAim = listener => {
    aimListeners.add(listener);
    return ()=>aimListeners.delete(listener);
  };
  router.request = (input,user) => {
    if(input?.action==="aim"){
      const key=user?"account:"+user.id:input.token;
      if(!user && (typeof key!=="string" || !/^[0-9a-f-]{36}$/i.test(key))) throw Error("Invalid login");
      return Promise.resolve({accepted:preview(key,input)});
    }
    const received = clock();
    return serial(() => handle(input,user,received));
  };
  router.safeError = error => safeMessages.has(error.message) ? error.message : "Request rejected";
  router.subscribe = listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  router.heartbeat = (key, rtt) => {
    const p = players.get(key);
    if (!p || p.bot) return;
    p.seen = clock();
    p.grace = Math.min(200,Math.max(0,Math.round(rtt/2)));
  };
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
  }, async (req, res) => {
    try {
      if (Buffer.byteLength(JSON.stringify(req.body ?? null)) > 2048) return res.status(413).json({ error:"Too large" });
      if (!req.is("application/json")) throw Error("Expected JSON");
      return res.json(await router.request(req.body,req.user));
    } catch (error) {
      return res.status(400).json({
        error: safeMessages.has(error.message) ? error.message : "Request rejected",
      });
    }
  });

  router.bots = {
    list: () => serial(bots.list),
    save: profile => serial(() => bots.save(profile)),
    remove: token => serial(() => bots.remove(token)),
  };
  router.trophies = async id => (await accountFor("account:"+id))?.trophies ?? 0;
  router.close = () => {
    clearInterval(timer);
    db.close();
  };
  return router;
}
export { createPlayRouter };
