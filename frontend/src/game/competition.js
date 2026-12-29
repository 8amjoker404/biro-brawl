import { roster } from "../data/roster.js";
import { planShot } from "./rivals.js";
import Matter from "matter-js";
import { round, shoot, impulse, fall, edgeInfo, unsupported, bankAtRim, openingPose } from "./physics.js";
import { tune, models } from "../data/pens.js";
import { firstBloodParts, firstBloodNails, firstBloodPartAt, toughness } from "./firstBlood.js";

export const today = () => new Date().toISOString().slice(0, 10);
export const modes = [
  ["Classic Duel", "First to two rounds. Knock out your rival or finish closest to the centre after 18 flicks."],
  [
    "Extreme Rules",
    "First to three. Weighted tips, taped grips and a faster surface.",
  ],
  [
    "Squad Battle",
    "Choose three pens. Tap any surviving teammate to take the shot. Eliminate all three rivals.",
  ],
  [
    "Ink Break",
    "Target one of four pen sections. Tougher parts need more hits to crack.",
  ],
  [
    "Survival Rally",
    "One pen, ten rivals. Survive every duel without losing a round.",
  ],
  ["Battle Royale", "Six independent pens. Last one on the desk wins."],
  [
    "King of the Desk",
    "Hold the centre against five challengers. After six shots, closest to centre wins.",
  ],
  [
    "Trick Shot",
    "Land three hits in six attempts. Strike from the tip, centre, then tail.",
  ],
  ["Sudden Death", "One round. One knockout."],
  ["Mystery Battle", "Random pens, arena and friction. First to two wins."],
];
export const friendModes = [
  { id: "straight", mode: 0, label: "Straight Fight", text: modes[0][1], image: "/art/2.webp" },
  { id: "extreme", mode: 1, label: "Extreme Rules", text: modes[1][1], image: "/art/3.webp" },
  { id: "squad", mode: 2, label: "Squad Battle", text: modes[2][1], image: "/art/4.webp" },
  { id: "inkbreak", mode: 3, label: "Ink Break", text: modes[3][1], image: "/art/5.webp" },
  { id: "firstblood", mode: 8, label: "First Blood", text: "Find the weak section, work the cage rim, and bank off the nails.", image: "/art/4.webp", firstBlood: true },
  { id: "suddendeath", mode: 8, label: "Sudden Death", text: modes[8][1], image: "/art/10.webp" },
  { id: "mystery", mode: 9, label: "Mystery Battle", text: modes[9][1], image: "/art/11.webp" },
];
export const levels = ["Rookie", "Skilled", "Expert", "Master", "Adaptive"];
const centre = (p) => Math.hypot(p.x - 300, p.y - 300);
const safety = (p) =>
  Math.min(480 - Math.abs(p.x - 300), 270 - Math.abs(p.y - 300));
export const team = (m, i) => (m === 5 ? i : i % 2);
export const owns = (s, i) =>
  s.pieces[i] && !s.pieces[i].out && team(s.mode, i) === s.turn;
export const goal = (m) => [2, 3, 1, 1, 10, 1, 5, 3, 1, 2][m];
const unit = (id, x, y, angle, mod = {}) => ({
  id,
  x,
  y,
  angle,
  mod,
  damage: [0, 0, 0],
});
function setup(s) {
  const { mode: m, kit, rivalKit, rivalMods, score, mods } = s;
  const n = score[0] + score[1],
    king = m === 6;
  const challenger = [4, 6].includes(m) ? roster[score[0]] : null;
  const a = kit[0],
    b = challenger?.pen ?? s.foe ?? (4 + n * 7) % models.length;
  const enemy =
    !challenger && b === a && s.foe == null ? (b + 1) % models.length : b;
  const mk = (id, i, x, y, angle = i % 2 ? 0 : Math.PI) =>
    unit(id, x, y, angle, {
      ...(i % 2 ? challenger?.kit || {} : mods[id]),
      ...(i % 2 ? rivalMods?.[id] || {} : {}),
      ...(m === 1 ? { weight: -1, wrap: true } : {}),
    });
  if (king) {
    s.pieces = [
      mk(a, 0, 300, 300),
      mk(enemy, 1, 300, 105),
    ];
  } else {
    s.pieces = [0, 1].map((i) => {
      const pose = openingPose(i, 0, 0);
      return mk(i ? enemy : a, i, pose.x, pose.y, pose.angle);
    });
  }
  if (s.openingLevel != null) {
    s.pieces.forEach((p, i) => Object.assign(p, openingPose(i, n, s.openingLevel)));
  }
  if (m === 2 || m === 5) {
    const squadPoses = m === 2
      ? [
          [185, 300, 58 * Math.PI / 180],
          [455, 230, 108 * Math.PI / 180],
          [225, 150, 68 * Math.PI / 180],
          [335, 90, 117 * Math.PI / 180],
          [260, 480, 74 * Math.PI / 180],
          [400, 420, 123 * Math.PI / 180],
        ]
      : [];
    s.pieces = Array.from({ length: 6 }, (_, i) => {
      const squadPen = i % 2
        ? rivalKit?.[i >> 1] ?? (a + i * 5) % models.length
        : kit[i >> 1] ?? a;
      const [x, y, angle] = squadPoses[i] ?? [
        i % 2 ? 420 : 180,
        180 + (i >> 1) * 120,
      ];
      return mk(
        m === 2
          ? squadPen
          : i
            ? (a + i * 5) % models.length
            : a,
        i,
        x,
        y,
        angle,
      );
    });
  }
  if (m === 7) {
    s.pieces[0].x = 180;
    s.pieces[0].y = 300;
    s.pieces[0].angle = 0;
    s.pieces[1].x = 420 + [-54, 0, 54][score[0]];
    s.pieces[1].y = 300;
  }
  if (m === 3 || s.firstBlood)
    s.pieces.forEach((p) => { p.damage = [0, 0, 0, 0]; });
  s.turn = m === 7 ? 0 : king ? 1 : (n + s.first) % 2;
  s.moves = 0;
  return s;
}
export function start({
  mode = 0,
  kit = [0],
  venue = 0,
  mods = {},
  level = 1,
  foe,
  rivalKit = [],
  rivalMods = {},
  first = 0,
  firstBlood = false,
  storyRank,
  openingLevel,
  moveLimit = mode === 6 ? 6 : mode === 2 || mode === 5 ? 42 : 18,
  seed = Math.floor(Math.random() * 1e8),
} = {}) {
  const mystery = mode === 9;
  // Pick the Classic opponent once. Explicit loadouts include ranked mirror matches.
  if (mode === 0 && foe == null) foe = kit[0] === 4 ? 5 : 4;
  return setup({
    mode,
    firstBlood,
    storyRank,
    openingLevel,
    moveLimit,
    kit: mystery ? [seed % models.length] : kit,
    mods: mystery ? {} : mods,
    venue: mystery ? Math.floor(seed / 32) % 6 : venue,
    level,
    foe: mystery ? (seed + 13) % models.length : foe,
    rivalKit: mystery ? [] : rivalKit,
    rivalMods: mystery ? {} : rivalMods,
    first,
    seed,
    drag:
      mode === 1 ? 0.78 : mystery ? [0.7, 1.35][Math.floor(seed / 192) % 2] : 1,
    score: [0, 0],
    serial: 0,
    winner: null,
    stats: Array.from({ length: 6 }, () => ({
      shots: 0,
      hits: 0,
      outs: 0,
      spin: 0,
      stylePoints: 0,
    })),
  });
}
export function frame(pieces, specs) {
  return pieces.map((p, i) => {
    const { balance } = specs?.[i] ?? tune(p.id, p.mod);
    return [
      p.x - 300 - balance * Math.cos(p.angle),
      p.y - 300 - balance * Math.sin(p.angle),
      p.angle,
      p.drop || 0,
      p.pitch || 0,
      p.air || 0,
      p.roll || 0,
      p.id,
      p.mod,
      p.out,
      p.damage?.slice(),
      p.crackedPart || null,
    ];
  });
}
export function legal(s, { index, angle, power, offset }) {
  if (
    s.winner !== null ||
    !Number.isInteger(index) ||
    !owns(s, index) ||
    ![angle, power, offset].every(Number.isFinite) ||
    power < 0.1 ||
    power > 1 ||
    Math.abs(angle) > 100
  )
    return false;
  const p = s.pieces[index],
    spec = tune(p.id, p.mod);
  return (
    offset + spec.balance >= spec.front - 0.001 &&
    offset + spec.balance <= spec.rear + 0.001
  );
}
function simulate(s, shot, preview, continuation) {
  const pieces = structuredClone(s.pieces);
  const world = round(shot.index, 0, 0, [], s.venue, {}, pieces);
  const { engine, pens } = world;
  const specs = pens.map((p) => p.spec);
  if (s.firstBlood) {
    Matter.Composite.add(engine.world, firstBloodNails.map(({ x, y }) =>
      Matter.Bodies.circle(300 + x, 300 + y, 10, {
        isStatic: true,
        restitution: 0.92,
        friction: 0.04,
        frictionStatic: 0.08,
      }),
    ));
  }
  pens.forEach((p, i) => {
    if (pieces[i].out) Matter.Composite.remove(engine.world, p);
    p.slot = i;
    p.frictionAir *= s.drag;
  });
  const closeCalls = new Map();
  const hit = new Set(),
    frames = [],
    contacts = [],
    hitEvents = [],
    events = [];
  let tick = 0;
  Matter.Events.on(engine, "collisionStart", ({ pairs }) => {
    for (const pair of pairs) {
      const a = pair.bodyA.parent,
        b = pair.bodyB.parent;
      const speed = Math.hypot(
        a.velocity.x - b.velocity.x,
        a.velocity.y - b.velocity.y,
      );
      const pt = pair.collision.supports[0];
      if (!pt || speed < 0.25) continue;
      if (!preview) events.push({ tick, type: "clash", index: a.slot === shot.index ? b.slot : a.slot, strength: speed / 7 });
      if (!Number.isInteger(a.slot) || !Number.isInteger(b.slot)) continue;
      const striker = a.slot === shot.index ? a : b.slot === shot.index ? b : null;
      const target = striker === a ? b : striker === b ? a : null;
      if (striker && target && !hitEvents.some((event) => event.target === target.slot)) {
        const along =
          (pt.x - target.position.x) * Math.cos(target.angle) +
          (pt.y - target.position.y) * Math.sin(target.angle) +
          target.spec.balance;
        const zone = (s.mode === 3 || s.firstBlood)
          ? firstBloodParts[firstBloodPartAt(along, target.spec.length)].id
          : along < -target.spec.length / 6
            ? "tail"
            : along > target.spec.length / 6
              ? "tip"
              : "body";
        const across =
          Math.abs(
            (pt.x - target.position.x) * -Math.sin(target.angle) +
              (pt.y - target.position.y) * Math.cos(target.angle),
          ) / target.spec.width;
        const event = {
          tick,
          type: "hit",
          attacker: striker.slot,
          target: target.slot,
          speed,
          contact: { x: pt.x, y: pt.y },
          points: Math.max(10, Math.round(speed * 10)),
          zone,
          style: across > 0.72 ? "glancing" : "direct",
        };
        hitEvents.push(event);
        if (!preview) events.push(event);
      }
      for (const [p, q] of [
        [a, b],
        [b, a],
      ]) {
        if (q.slot === shot.index) hit.add(p.slot);
        const crackMode = s.mode === 3 || s.firstBlood;
        if (crackMode && q.slot === shot.index && !pieces[p.slot].cracked && speed > 1) {
          const along =
            (pt.x - p.position.x) * Math.cos(p.angle) +
            (pt.y - p.position.y) * Math.sin(p.angle) +
            p.spec.balance;
          const zone = firstBloodPartAt(along, p.spec.length);
          if (!contacts.some((c) => c.index === p.slot && c.zone === zone)) {
            contacts.push({ index: p.slot, zone });
            const threshold = toughness(pieces[p.slot].id, pieces[p.slot].mod)[zone];
            if (++pieces[p.slot].damage[zone] >= threshold) {
              pieces[p.slot].cracked = true;
              pieces[p.slot].crackedPart = firstBloodParts[zone].id;
              if (!preview) events.push({ tick, type: "out", index: p.slot, part: pieces[p.slot].crackedPart });
            }
          }
        }
      }
    }
  });
  const kick = impulse(pens[shot.index], shot.angle, shot.power, shot.offset);
  if (continuation) {
    // Old session saves store moving bodies instead of a shot and a playback cursor.
    continuation.pens.forEach(({ velocity, angularVelocity, ...saved }, i) => {
      const pen = pens[i];
      Matter.Body.setVelocity(pen, velocity);
      Matter.Body.setAngularVelocity(pen, angularVelocity);
      for (const key of ["air", "drop", "pitch", "pitchRate", "vertical", "bounced", "landed", "frictionAir"])
        if (saved[key] != null) pen[key] = saved[key];
      if (pen.air) pen.collisionFilter.mask = 0;
    });
  } else {
    if (!preview) events.push({ tick: 0, type: "flick" });
    shoot(world, kick);
  }
  let still = 0,
    contactAt = -1;
  for (; tick < (preview ? 65 : 300); tick++) {
    for (let j = 0; j < 2; j++) Matter.Engine.update(engine, 1000 / 120);
    if (hit.size && contactAt < 0) contactAt = tick;
    pens.forEach((p, i) => {
      const v = pieces[i];
      if (v.out) return;
      if (s.firstBlood) bankAtRim(p);
      if (p.air || (!s.firstBlood && unsupported(p))) {
        p.collisionFilter.mask = 0;
        if (preview) v.out = true;
        else {
          if (!p.air && !v.cracked) events.push({ tick, type: "out", index: i });
          fall(p);
          if (p.impact > 1.7) events.push({ tick, type: "floor", index: i, strength: p.impact / 18 });
        }
      }
      if (!preview && !p.air && !s.firstBlood && p.edge?.danger > 0.58 && p.speed > 0.5 &&
          !closeCalls.has(i)) closeCalls.set(i, tick);
      Object.assign(v, {
        x: p.position.x,
        y: p.position.y,
        angle: p.angle,
        roll: p.roll,
        drop: p.drop,
        pitch: p.pitch,
        air: p.air,
      });
    });
    frames.push(frame(pieces, specs));
    still = pens.every(
      (p, i) =>
        pieces[i].out ||
        (p.speed < 0.045 && p.angularSpeed < 0.0006 && (!p.air || p.landed)),
    )
      ? still + 1
      : 0;
    if (still >= 3) break;
  }
  for (const v of pieces) if (v.air || v.cracked) v.out = true;
  for (const [index, at] of closeCalls) {
    if (!pieces[index].out && at > 1) {
      events.push({ type: "near", index, tick: at });
      break;
    }
  }
  return {
    pieces,
    frames,
    events,
    hits: hit.size,
    hitEvents,
    spin: Math.abs(kick.spin),
    contactAt,
  };
}
export function playTurn(s, shot) {
  if (!legal(s, shot)) throw Error("Invalid shot");
  return resolveTurn(s, shot);
}

function resolveTurn(s, shot, continuation) {
  const sim = simulate(s, shot, false, continuation),
    m = s.mode;
  const next = {
    ...s,
    pieces: sim.pieces,
    serial: s.serial + 1,
    moves: s.moves + 1,
    stats: structuredClone(s.stats),
    score: [...s.score],
  };
  if (s.storyRank != null && s.turn === 0)
    next.lastFlick = { power: shot.power, offset: shot.offset };
  const stats = next.stats[s.turn];
  const id = s.pieces[shot.index].id;
  stats.pens ??= {};
  const pen = stats.pens[id] ??= { shots: 0, hits: 0, outs: 0 };
  const speed = Math.max(0, ...sim.hitEvents.map(hit => hit.speed));
  const points = sim.hitEvents.reduce((sum, hit) => sum + hit.points, 0);
  for (const record of [stats, pen]) {
    record.shots++;
    record.hits += sim.hits;
    record.connected = (record.connected || 0) + Number(sim.hits > 0);
    record.strongest = Math.max(record.strongest || 0, speed);
    if (points > (record.best?.points || 0))
      record.best = { points, turn: s.serial + 1, power: shot.power };
  }
  stats.spin = Math.max(stats.spin, sim.spin);
  stats.stylePoints += sim.hitEvents
    .filter((event) => team(m, event.attacker) === s.turn)
    .reduce((total, event) => total + event.points, 0);
  const outs = next.pieces.filter((p, i) =>
    p.out && !s.pieces[i].out && team(m, i) !== s.turn,
  ).length;
  stats.outs += outs;
  pen.outs += outs;
  let outcome = {};
  if (m === 7) {
    const spec = tune(s.pieces[0].id, s.pieces[0].mod);
    const x = shot.offset + spec.balance;
    const zone = Math.abs(x) < spec.length / 6 ? 1 : x < 0 ? 0 : 2;
    if (sim.hits && zone === s.score[0] && !next.pieces[0].out) next.score[0]++;
    else next.score[1]++;
    if (next.score[0] === 3 || next.serial === 6)
      next.winner = next.score[0] === 3 ? 0 : 1;
    else setup(next);
  } else outcome = settleBoard(s, next);
  return {
    state: next,
    frames: sim.frames,
    events: sim.events,
    ...outcome,
    contactAt: sim.contactAt,
    hitEvents: sim.hitEvents,
    shot,
  };
}

function settleBoard(s, next) {
  const m = s.mode;
  const alive = next.pieces.flatMap((p, i) => p.out ? [] : [i]);
  if (
    (m === 2 || m === 5) &&
    alive.length > 1 &&
    next.moves >= 9 &&
    (next.moves - 9) % 4 === 0 &&
    new Set(alive.map((i) => team(m, i))).size > 1
  ) {
    alive.sort((a, b) => centre(next.pieces[a]) - centre(next.pieces[b]));
    next.pieces[alive.pop()].out = true;
  }
  const sides = new Set(alive.map((i) => team(m, i)));
  let win = null, centreTiebreak = false, review;
  if (!alive.length) {
    setup(next);
    if (s.openingLevel == null) next.turn = 1 - (s.turn % 2);
  } else if (sides.size === 1) win = [...sides][0];
  else if (s.moveLimit != null && next.moves >= s.moveLimit) {
    const sorted = alive.sort(
      (a, b) => centre(next.pieces[a]) - centre(next.pieces[b]),
    );
    win = team(m, sorted[0]);
    if (m === 0) {
      centreTiebreak = true;
      // Capture the scoring positions before setup replaces the board.
      review = next.pieces.map(p => ({
        x: p.x - 300, y: p.y - 300, angle: p.angle, distance: centre(p),
      }));
      next.centreWins = [...(s.centreWins || [0, 0])];
      next.centreWins[win]++;
    }
    if (m === 2) {
      const count = alive.filter((i) => i % 2 === 0).length;
      if (count * 2 !== alive.length) win = count * 2 > alive.length ? 0 : 1;
    }
  } else {
    next.turn = (s.turn + 1) % (m === 5 ? 6 : 2);
    while (!sides.has(next.turn)) next.turn = (next.turn + 1) % 6;
  }
  if (win !== null) {
    if (m === 5) next.score[win === 0 ? 0 : 1] = 1;
    else next.score[win]++;
    if (
      next.score[win === 0 ? 0 : 1] >= goal(m) ||
      ([4, 6].includes(m) && win !== 0)
    )
      next.winner = win;
    else setup(next);
  }
  return { roundWinner: win, centreTiebreak, review, doubleKnockout: !alive.length };
}

// Rebuild a suspended game using the same resolver as a live turn.
export function restoreMatch(options, checkpoint) {
  if (checkpoint?.state) {
    const { state, shot, cursor = 0 } = checkpoint;
    return { state, movie: shot ? { ...playTurn(state, shot), origin: state } : null, cursor };
  }
  const state = start(options);
  if (checkpoint?.pens?.length !== state.pieces.length) return { state };
  state.score = checkpoint.scores;
  setup(state);
  if (checkpoint.message) return { state };
  state.turn = checkpoint.turn;
  checkpoint.pens.forEach(({ x, y, angle, roll }, i) => {
    Object.assign(state.pieces[i], { x, y, angle, roll });
  });
  if (!checkpoint.moving) return { state };
  const shot = { index: state.turn, offset: 0, angle: 0, power: 0 };
  return { state, movie: resolveTurn(state, shot, checkpoint) };
}

// Aim preview is rendered from the same rules, venue drag, pen mods, and
// collision simulation used by playTurn. It only exposes the first second.
export function predictShot(s, shot) {
  if (!legal(s, shot)) return { frames: [], spin: 0 };
  const sim = simulate(s, shot, true);
  return { frames: sim.frames, spin: sim.spin };
}

// A missed online clock consumes one move without simulating a flick.
export function skipTurn(s) {
  if (s.winner !== null) return { state: s };
  const next = {
    ...s,
    pieces: structuredClone(s.pieces),
    serial: s.serial + 1,
    moves: s.moves + 1,
    score: [...s.score],
  };
  return { state: next, ...settleBoard(s, next) };
}
export function opponentLevel(s) {
  if (s.level !== 4) return s.level;
  const { hits, shots } = s.stats[0];
  // Start at Skilled. A single opening hit or multi-hit cannot jump to Master.
  const accuracy = (Math.min(hits, shots) + 1) / (shots + 2);
  const lead = Math.sign(s.score[0] - s.score[1]);
  const performance = accuracy + lead * 0.15;
  if (shots < 2) return 1;
  if (performance < 0.32) return 0;
  if (performance < 0.6) return 1;
  return shots >= 4 && performance >= 0.85 ? 3 : 2;
}

export function choose(
  s,
  side = s.turn,
  style = s.openingLevel != null ? s.level : (side + s.level + s.score[0]) % 4,
  random = Math.random,
  options = {},
) {
  const rank =
    s.storyRank ?? ([4, 6].includes(s.mode) ? s.score[0] : undefined);
  const personality = roster[rank]?.ai;
  if (personality) style = personality.strategy;
  const level = opponentLevel(s);
  let best = -Infinity,
    choice;
  const actors = s.pieces.map((_, i) => i).filter((i) => owns(s, i));
  const candidates = options.limit ?? [3, 6, 12, 22][level];
  for (let k = 0; k < candidates; k++) {
    const index = actors[k % actors.length],
      a = s.pieces[index],
      spec = tune(a.id, a.mod);
    const rivals = s.pieces
      .filter((p, i) => !p.out && team(s.mode, i) !== side)
      .sort(
        (b, c) =>
          Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(a.x - c.x, a.y - c.y),
      );
    const b = rivals[Math.floor(k / 4) % rivals.length];
    const escape = k % 7 === 6;
    // For a combination, strike the first rival on the side opposite the second.
    const chain = level >= 2 && rivals.length > 1 && k % 4 === 3;
    const target = chain ? rivals.find((p) => p !== b) : null;
    const axis = Math.atan2(b.y - a.y, b.x - a.x);
    const cut = target
      ? Math.sin(Math.atan2(target.y - b.y, target.x - b.x) - axis)
      : 0;
    const lead =
      !chain && level >= 2 && k % 3 === 1
        ? (k % 2 ? 1 : -1) * tune(b.id, b.mod).length * 0.33
        : 0;
    const aim = escape
      ? { x: 300, y: 300 }
      : {
          x: b.x + lead * Math.cos(b.angle),
          y: b.y + lead * Math.sin(b.angle),
        };
    const noise = [0.54, 0.26, 0.11, 0.045][level];
    const offset =
      s.mode === 7
        ? [-0.33, 0, 0.33][s.score[0]] * spec.length - spec.balance
        : Math.min(
            spec.length / 2 - spec.balance,
            Math.max(
              -spec.length / 2 - spec.balance,
              chain || k % 4 === 0 ? 0 : (random() - 0.5) * spec.length * 0.68,
            ),
          );
    const shot = {
      index,
      angle:
        Math.atan2(aim.y - a.y, aim.x - a.x) +
        (random() - 0.5) * noise +
        (chain ? -cut * 0.15 : k % 5 === 4 ? 0.18 : 0),
      power: Math.min(
        1,
        (escape ? 0.48 : k % 4 === 0 ? 1 : 0.55 + random() * 0.5) *
          (level === 0 && k !== 0 ? 0.85 : 1),
      ),
      offset,
    };
    const edge = edgeInfo({ ...a, spec });
    if (k === 0 && edge.available && edge.danger > 0.42) {
      const inwardAngle = Math.atan2(edge.inward.y, edge.inward.x);
      const leverSign = Math.sign(
        Math.cos(a.angle) * edge.inward.y - Math.sin(a.angle) * edge.inward.x,
      );
      shot.angle = inwardAngle;
      shot.offset = Math.max(
        spec.front - spec.balance,
        Math.min(spec.rear - spec.balance, -leverSign * spec.length * 0.34),
      );
      shot.power = 0.48 + edge.danger * 0.42;
    }
    else if (personality && (!escape || rank < 4)) {
      const [offset, angle, power] = planShot(
        b,
        a,
        level,
        rank,
        random,
        k,
        s.lastFlick,
      );
      Object.assign(shot, { offset, angle, power });
    }
    const sim = simulate(s, shot, true);
    let score =
      sim.hits * [70, 12, 42, 30][style] + (style === 3 ? random() * 125 : 0);
    if (personality) {
      const me = sim.pieces[index];
      const rotation = Math.abs(me.angle - a.angle);
      if (rank === 3) score += Math.min(2, rotation) * 18;
      if (rank === 4) score -= centre(me) * 0.45;
      if (rank === 6)
        score += Math.min(160, Math.hypot(me.x - b.x, me.y - b.y)) * 0.24;
      if (rank === 7) score += sim.hits * Math.min(2, rotation) * 24;
      if (rank === 8 && s.lastFlick?.power > 0.8) score += safety(me) * 0.18;
    }
    sim.pieces.forEach((p, i) => {
      if (s.pieces[i].out) return;
      const friend = team(s.mode, i) === side;
      const loss = p.out ? 1200 : safety(s.pieces[i]) - safety(p);
      score +=
        loss *
        (friend ? -(personality?.caution ?? [0.65, 1.7, 1, 1][style]) : 1);
      if (p.out && friend) score -= 900;
      if (
        s.mode === 6 ||
        s.moves >= 16 ||
        ([2, 5].includes(s.mode) && s.moves >= 8)
      )
        score += (friend ? -1 : 1) * (centre(p) - centre(s.pieces[i])) * 1.5;
      if (s.mode === 3 || s.firstBlood)
        score += (friend ? -1 : 1) * p.damage.reduce((v, n) => v + n * 55, 0);
    });
    // Test an immediate counter from the closest surviving adversary.
    if (
      options.counterChecks !== false &&
      level >= 2 &&
      !sim.pieces[index].out &&
      k % 3 === 0
    ) {
      const me = sim.pieces[index];
      let enemy = -1,
        nearest = Infinity;
      sim.pieces.forEach((p, i) => {
        if (p.out || team(s.mode, i) === side) return;
        const distance = Math.hypot(me.x - p.x, me.y - p.y);
        if (distance < nearest) {
          nearest = distance;
          enemy = i;
        }
      });
      if (enemy >= 0) {
        const source = sim.pieces[enemy];
        const reply = simulate(
          { ...s, pieces: sim.pieces },
          {
            index: enemy,
            offset: 0,
            power: 1,
            angle: Math.atan2(me.y - source.y, me.x - source.x),
          },
          true,
        );
        score -= reply.pieces[index].out
          ? 610
          : Math.max(0, safety(me) - safety(reply.pieces[index])) * 0.45;
      }
    }
    if (score > best) {
      choice = shot;
      best = score;
    }
  }
  return choice;
}
