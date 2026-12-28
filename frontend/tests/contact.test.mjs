import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { penModel } from "../src/scenes/penModel.js";
import { linerY, floorY } from "../src/scenes/contact.js";
import { models, tune } from "../src/data/pens.js";
test("mesh contact across finishes, clip angles, weights, drawer and floor", () => {
  const pen = penModel(new T.Group()),
    bounds = new T.Box3();
  for (const model of models)
    for (const mod of [
      {},
      { weight: -1 },
      { weight: 1, wrap: true },
      { wrap: true, damage: [1, 0, 1] },
    ]) {
      const p = tune(model.id, mod);
      pen.userData.build(model.id, mod);
      const body = pen.children[0];
      for (const [roll, scale, surface] of [
        [0, 1, 0],
        [Math.PI, 1.32, linerY],
        [1.13, 0.95, 0],
        [4.7, 1.45, 0],
        [0.74, 1, floorY],
      ]) {
        pen.userData.place(
          12,
          6,
          0.4,
          roll,
          scale,
          0 === surface || surface === floorY ? 0 : surface,
          0,
          0,
          surface === floorY ? p.width / 2 - floorY : 0,
        );
        pen.updateMatrixWorld(true);
        bounds.setFromObject(body, true);
        assert.ok(
          Math.abs(bounds.min.y - surface) < 1e-5,
          JSON.stringify([p.id, roll, bounds.min.y, surface]),
        );
      }
    }
});
import { roster } from "../src/data/roster.js";
test("signature builds and stacked accessories rest on the desk through roll", () => {
  const pen = penModel(new T.Group()),
    bounds = new T.Box3();
  for (const r of roster)
    for (const mod of [
      r.kit,
      {
        cap: 1,
        weight: 1,
        eraser: -1,
        bands: true,
        coin: -0.5,
        double: true,
        pair: true,
        tape: true,
        sleeve: true,
      },
    ]) {
      pen.userData.build(r.pen, mod);
      for (const roll of [0, 0.6, 1.35, 2.5, Math.PI, 4.5]) {
        pen.userData.place(0, 0, 0.25, roll);
        pen.updateMatrixWorld(true);
        bounds.setFromObject(pen.children[0], true);
        assert.ok(Math.abs(bounds.min.y) < 1e-5, r.name + " roll " + roll);
      }
    }
});

test("contact shadow stays synced through roll, pitch, fittings, drawer and floor", () => {
  const pen = penModel(new T.Group()),
    bodyBounds = new T.Box3(),
    shadowBounds = new T.Box3();
  const shadow = pen.children[1];

  // Lateral shift when rolling a clip/coin sideways.
  pen.userData.build(0, { cap: 1, coin: -0.5, eraser: -1 });
  pen.userData.place(0, 0, 0, Math.PI / 2);
  pen.updateMatrixWorld(true);
  bodyBounds.setFromObject(pen.children[0], true);
  const bodyCenterZ = (bodyBounds.min.z + bodyBounds.max.z) / 2;
  assert.ok(
    Math.abs(shadow.position.z - bodyCenterZ) < 0.6,
    `shadow Z center ${shadow.position.z} should track pen Z center ${bodyCenterZ}`,
  );

  // Axial foreshortening when pitched.
  pen.userData.build(0, {});
  pen.userData.place(0, 0, 0, 0, 1, 0, 0, 0, 0);
  pen.updateMatrixWorld(true);
  shadowBounds.setFromObject(shadow, true);
  const flatWidthX = shadowBounds.max.x - shadowBounds.min.x;
  pen.userData.place(0, 0, 0, 0, 1, 0, 0, 0.8, 0);
  pen.updateMatrixWorld(true);
  shadowBounds.setFromObject(shadow, true);
  const pitchedWidthX = shadowBounds.max.x - shadowBounds.min.x;
  assert.ok(
    pitchedWidthX < flatWidthX * 0.8,
    `pitched shadow width ${pitchedWidthX} should foreshorten vs flat ${flatWidthX}`,
  );

  // Drawer liner bounds center matches moving tray Z.
  pen.userData.place(0, 0, 0, 0.3, 1, linerY, 0, 0, 0, 424);
  assert.equal(shadow.visible, true);
  assert.equal(shadow.material.uniforms.boundsCenter.value.y, 424);
  assert.ok(shadow.material.uniforms.bounds.value.y <= 155);

  // Contact shadow appears on the floor once landed.
  pen.userData.place(0, 0, 0, 0.4, 1, 0, 0, 0, -floorY + models[0].width / 2);
  assert.equal(shadow.visible, true);
  assert.equal(shadow.material.uniforms.boundsCenter.value.y, -350);

  // Repeated lifted pose remains hidden (no stale cache visibility flip).
  pen.userData.place(0, 0, 0, 0, 1, 0, 40, 0, 0);
  assert.equal(shadow.visible, false);
  pen.userData.place(0, 0, 0, 0, 1, 0, 40, 0, 0);
  assert.equal(shadow.visible, false);
});
