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
