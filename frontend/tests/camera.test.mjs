import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { duelCamera } from "../src/scenes/duelCamera.js";

for (const aspect of [390 / 844, 16 / 9]) {
  test(`duel introduction frames both barrels and returns to aim at aspect ${aspect}`, () => {
    const camera = new PerspectiveCamera(39, aspect, 1, 5000);
    const items = [
      [0, 120, -0.33],
      [0, -120, 0.12],
    ];
    const aim = new Vector3(0, 8, 0),
      eye = new Vector3(0, 412, 410);
    for (const [t, index] of [
      [0, 1],
      [0.55, 0],
    ]) {
      duelCamera(camera, items, t, eye, aim);
      camera.updateMatrixWorld();
      const [x, z, r] = items[index];
      for (const end of [-110, 110]) {
        const point = new Vector3(
          x + end * Math.cos(r),
          9,
          z + end * Math.sin(r),
        ).project(camera);
        assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 0.9);
      }
    }
    duelCamera(camera, items, 1, eye, aim);
    assert.ok(camera.position.distanceTo(eye) < 1e-6);
    assert.ok(
      camera
        .getWorldDirection(new Vector3())
        .distanceTo(aim.clone().sub(eye).normalize()) < 1e-6,
    );
  });
}
