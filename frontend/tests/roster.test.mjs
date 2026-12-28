import { test } from "node:test";
import assert from "node:assert/strict";
import { roster } from "../src/data/roster.js";
import { models, tune, profile } from "../src/data/pens.js";
import { migrate, settleStory, standing } from "../src/story/elite.js";
import { choose, start, legal, playTurn } from "../src/game/competition.js";
import { round, shoot, impulse } from "../src/game/physics.js";
import Matter from "matter-js";

test("all ten first wins, loss, gate, sale, reload and rematch transitions", () => {
  let d = migrate({
    rank: 0,
    rep: 0,
    owned: [0],
    pen: 0,
    bellStarted: true,
    cash: 42,
    wins: 0,
    mods: { 0: { weight: 1 } },
  });
  for (const r of roster) {
    assert.equal(d.rank, r.i);
    if (r.i > 0) {
      assert.equal(standing(d, r.i).ready, false);
      d.rep += standing(d, r.i).need;
    }
    assert.ok(standing(d, r.i).ready);
    let loss = settleStory(d, r.i, [1, 2]);
    assert.equal(loss.first, false);
    d = { ...d, ...loss.changes };
    assert.equal("streak" in loss.changes, false);
    const win = settleStory(d, r.i, [2, 1]);
    assert.equal(win.first, true);
    assert.equal(win.changes.cash, d.cash + r.coins);
    assert.equal(win.changes.rep, d.rep + r.rep);
    assert.ok(win.changes.owned.includes(r.pen));
    d = { ...d, ...win.changes };
    assert.equal(d.mods[r.pen], undefined);
    const sell = { ...d, owned: d.owned.filter((id) => id !== r.pen) };
    const restored = migrate(JSON.parse(JSON.stringify(sell)));
    assert.deepEqual(restored, sell);
    const replay = settleStory(restored, r.i, [2, 0]);
    assert.equal(replay.first, false);
    assert.equal(replay.changes.cash, undefined);
    assert.equal(replay.changes.owned, undefined);
  }
  assert.equal(d.rank, 10);
  assert.equal(d.eliteWins.length, 10);
});
for (const r of roster)
  test(r.name + " chooses legal simulated flicks with " + r.spec[0], () => {
    const s = start({
      kit: [35],
      foe: r.pen,
      first: 1,
      level: 2,
      venue: r.venue,
    });
    s.storyRank = r.i;
    s.pieces[1].mod = r.kit;
    s.lastFlick = { power: 0.95, offset: -41 };
    const shot = choose(s, 1, 0, () => 0.58);
    assert.ok(legal(s, shot));
    const turn = playTurn(s, shot);
    assert.ok(turn.frames.length > 1 && turn.frames.length < 300);
    assert.ok(
      turn.frames.flat(1).every((f) => f.slice(0, 7).every(Number.isFinite)),
    );
  });
test("single attachments and combinations change body properties and survive contact", () => {
  const mods = [
    { coin: -0.6 },
    { coin: 0 },
    { coin: 0.6 },
    { coin: -0.42, double: true },
    { bands: true },
    { cap: 1 },
    { cap: -1 },
    { eraser: -1 },
    { eraser: 1 },
    { pair: true },
    { sleeve: true },
    { tape: true },
    { wrap: true },
    { weight: -1 },
  ];
  for (const { id } of models.slice(32)) {
    const base = tune(id);
    for (const m of mods) {
      const p = tune(id, m);
      assert.ok(p.inertia > base.inertia && p.mass > base.mass);
      assert.notEqual(p.grip, base.grip);
      assert.ok(profile(p).sections.length > profile(base).sections.length);
    }
    assert.ok(
      tune(id, { coin: 0.6 }).balance > tune(id, { coin: -0.6 }).balance,
    );
    for (const [i, mod] of mods.entries())
      for (const other of mods.slice(i)) {
        const s = round(0, 0, 1, [id, 32], 0, { ...mod, ...other }, [
          { id, x: 300, y: 352, angle: 0 },
          { id: 32, x: 300, y: 248, angle: 0.18 },
        ]);
        const p = s.pens[0];
        shoot(s, impulse(p, -Math.PI / 2, 0.91, 12));
        for (let j = 0; j < 60; j++) Matter.Engine.update(s.engine, 1000 / 120);
        assert.ok(
          s.pens.every((b) =>
            Number.isFinite(b.position.y + b.angle + b.angularVelocity),
          ),
        );
        assert.ok(p.position.y < 352);
      }
  }
});

// Cross the discrete accessory choices, sampling each end and the midpoint
// of the continuous coin slider. Cycle through legacy weights and grip tape.
test("all seven accessory families on every signature body", () => {
  let count = 0;
  for (const { pen: id } of roster)
    for (const cap of [-1, 0, 1])
      for (const eraser of [-1, 0, 1])
        for (const coin of [null, -0.62, 0, 0.62])
          for (const double of coin === null ? [false] : [false, true])
            for (let mask = 0; mask < 16; mask++) {
              const mod = {
                cap,
                eraser,
                coin,
                double,
                bands: !!(mask & 1),
                sleeve: !!(mask & 2),
                pair: !!(mask & 4),
                tape: !!(mask & 8),
                weight: (count % 3) - 1,
                wrap: [false, true, "copper"][Math.floor(count / 3) % 3],
              };
              const s = round(0, 0, 1, [], 0, {}, [
                { id, x: 300, y: 326, angle: 0, mod },
                { id: 32, x: 300, y: 274, angle: 0.1 },
              ]);
              const [a, b] = s.pens;
              shoot(s, impulse(a, -Math.PI / 2, 1, 5));
              for (let j = 0; j < 30; j++)
                Matter.Engine.update(s.engine, 1000 / 120);
              assert.ok(
                Number.isFinite(
                  a.angle + b.angle + a.position.y + b.position.y,
                ),
              );
              assert.ok(b.position.y < 274, JSON.stringify({ id, mod }));
              count++;
            }
  assert.equal(count, 10080);
});
