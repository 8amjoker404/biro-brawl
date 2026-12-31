import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { gripAt, guideLine, pullShot } from "../src/game/aim.js";
import { frame, legal, modes, playTurn, restoreMatch, start } from "../src/game/competition.js";
import { matchInfo } from "../src/game/matchInfo.js";
import { edgeInfo, impulse, round } from "../src/game/physics.js";
import { tableFraming } from "../src/scenes/duelCamera.js";
import { tune } from "../src/data/pens.js";
import { roster } from "../src/data/roster.js";

const d = { name: "Sam", avatar: 0 };
const scene = {
  project: (x, y) => ({ x, y }),
  point: ({ clientX: x, clientY: y }) => ({ x, y }),
};
const pointer = ({ x, y }) => ({ clientX: x, clientY: y, pointerId: 1, pointerType: "touch" });

test("every ruleset uses the same barrel grab, cancel distance, force, spin and trail", () => {
  for (const [mode] of modes.entries()) {
    const s = start({ mode, kit: [0, 1, 2] });
    const index = s.turn;
    const p = s.pieces[index];
    const at = pointer({ x: p.x + 28 * Math.cos(p.angle), y: p.y + 28 * Math.sin(p.angle) });
    const grip = gripAt(s, scene, at);
    assert.equal(grip.index, index);
    assert.equal(gripAt(s, scene, pointer(s.pieces[1 - index])), undefined);
    assert.ok(!legal(s, pullShot(scene, grip, at, 390, 844)));
    const shot = pullShot(scene, grip, { ...at, clientY: at.clientY + 175 }, 390, 844);
    assert.ok(legal(s, shot));
    const body = round(index, 0, 0, [], s.venue, {}, s.pieces).pens[index];
    const cue = guideLine(s, scene, shot);
    assert.deepEqual(cue.shot, impulse(body, -Math.PI / 2, 1, grip.offset));
    assert.ok(cue.trail.length > 0);
  }
});

test("Story keeps its opening positions, loadouts, and unlimited turns", () => {
  const rank = 5, rival = roster[rank];
  const s = start({
    kit: [0], foe: rival.pen, mods: { 0: { wrap: true } }, rivalMods: { [rival.pen]: rival.kit },
    storyRank: rank, openingLevel: 1, moveLimit: null,
  });
  const opening = round(0, 0, 1, [0, rival.pen], 0, s.mods[0], undefined, rival.kit);
  for (const [i, pen] of opening.pens.entries()) {
    assert.equal(s.pieces[i].x, pen.position.x);
    assert.equal(s.pieces[i].angle, pen.angle);
    assert.equal(tune(s.pieces[i].id, s.pieces[i].mod).mass, pen.mass);
  }
  s.moves = 17;
  const shot = { index: 0, angle: 0, offset: 23, power: 0.1 };
  const { state } = playTurn(s, shot);
  assert.equal(state.turn, 1);
  assert.deepEqual(state.score, [0, 0]);
  assert.deepEqual(state.lastFlick, { offset: 23, power: 0.1 });
});

test("impact and floor cues survive saving in flight without storing frame arrays", () => {
  const state = start({ openingLevel: 0, foe: 4, moveLimit: null });
  // Force a straight knockout independently of the opening formation.
  Object.assign(state.pieces[0], {x:300,y:375,angle:0});
  Object.assign(state.pieces[1], {x:300,y:135,angle:0});
  const shot = { index: 0, angle: -Math.PI / 2, offset: 0, power: 1 };
  const result = playTurn(state, shot);
  const kinds = result.events.map((event) => event.type);
  assert.ok(kinds.includes("clash") && kinds.includes("hit"));
  assert.ok(kinds.indexOf("out") > kinds.indexOf("hit"));
  assert.ok(kinds.indexOf("floor") > kinds.indexOf("out"));
  assert.equal(result.roundWinner, 0);
  assert.deepEqual(state.score, [0, 0]);
  const save = JSON.parse(JSON.stringify({ state, shot, cursor: 21 }));
  const restored = restoreMatch({}, save);
  assert.equal(restored.cursor, 21);
  assert.deepEqual(restored.movie.events, result.events);
  assert.deepEqual(restored.movie.state.score, [1, 0]);
  assert.deepEqual(restored.movie.frames, result.frames);
});

test("edge hints and bodies both see a supported overhang", () => {
  const spec = tune(0);
  const p = { x: -150, y: 300, angle: 0, id: 0, spec };
  const edge = edgeInfo(p);
  assert.ok(edge.available);
  assert.ok(edge.support > 0.5);
  assert.ok(Math.abs(edge.support - edgeInfo(round(0, 0, 0, [], 0, {}, [p]).pens[0]).support) < 0.01);
});

test("Squad ownership and Battle Royale camera focus survive eliminations", () => {
  const squad = start({ mode: 2, kit: [0, 1, 2], rivalKit: [3, 4, 5] });
  squad.pieces[0].out = true;
  assert.equal(gripAt(squad, scene, pointer(squad.pieces[0])), undefined);
  const grip = gripAt(squad, scene, pointer(squad.pieces[4]));
  const view = matchInfo(squad, { d, selection: grip.index });
  assert.equal(view.near, 4);
  assert.equal(view.nameOfPen(4), d.name);
  assert.equal(view.player.count, "2/3");
  squad.turn = 1;
  const guest = matchInfo(squad, { d, online: { names: ["North", "South"], seat: 1 }, selection: 5 });
  assert.equal(guest.near, 5);
  assert.equal(guest.nameOfPen(5), "South");
  const battle = start({ mode: 5 });
  for (const i of [0, 1, 2, 3]) battle.pieces[i].out = true;
  battle.turn = 4;
  const remaining = matchInfo(battle, { d });
  assert.deepEqual([remaining.near, remaining.far], [5, 4]);
});

test("one camera frames six pens and all four top orientations in portrait and landscape", () => {
  const items = frame(start({ mode: 2, kit: [0, 1, 2] }).pieces);
  for (const aspect of [390 / 844, 16 / 9]) {
    for (const mode of ["desk", "top"]) {
      for (const rotation of [0, 90, 180, 270]) {
        const camera = new PerspectiveCamera(39, aspect, 1, 5000);
        const { aim, yaw, tilt, distance } = tableFraming(items, { mode, rotation, seat: 0, near: 0, far: 1 }, aspect);
        camera.position.setFromSphericalCoords(distance, tilt, yaw).add(aim);
        if (mode === "top") camera.up.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        camera.lookAt(aim);
        camera.updateMatrixWorld();
        for (const [x, z, angle] of items) {
          for (const end of [-90, 90]) {
            const tip = new Vector3(x + end * Math.cos(angle), 8, z + end * Math.sin(angle)).project(camera);
            assert.ok(Math.abs(tip.x) < 1 && Math.abs(tip.y) < 0.85);
          }
        }
      }
    }
  }
});
