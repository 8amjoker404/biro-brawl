import * as T from "three";
import { penModel } from "./penModel";
export function drawer(world, box) {
  const tray = new T.Group();
  world.add(tray);
  const walnut = "#723519",
    brass = "#e0ae64";
  box(400, 10, 328, "#996239", 0, -110, 0, tray);
  for (const side of [-1, 1])
    box(10, 89, 322, walnut, 195 * side, -70, 0, tray);
  box(400, 95, 14, walnut, 0, -70, 164, tray);
  box(398, 9, 5, "#b16635", 0, -30, 172, tray);
  box(112, 9, 9, brass, 0, -71, 194, tray);
  for (const x of [-50, 50]) box(9, 9, 26, brass, x, -71, 182, tray);
  for (let i = 0; i < 6; i++)
    box(
      128,
      2,
      69,
      i === 5 ? "#ffdb90" : "#efdfbb",
      -91 + i * 0.75,
      -103 + i * 2,
      -111,
      tray,
    );
  for (let i = 0; i < 3; i++)
    box(53 - i * 8, 1, 1.8, "#6f5832", -107, -91, -119 + i * 6, tray);
  const ball = new T.Mesh(
    new T.SphereGeometry(31, 32, 18),
    new T.MeshStandardMaterial({ color: "#c42528", roughness: 0.32 }),
  );
  ball.position.set(128, -74, -109);
  ball.castShadow = true;
  tray.add(ball);
  ball.add(
    new T.Mesh(
      new T.TorusGeometry(31, 1.1, 6, 36),
      new T.MeshStandardMaterial({ color: "#f9dfcc" }),
    ),
  );
  ball.rotation.set(0.44, 0.15, -0.41);
  const slots = Array.from({ length: 3 }, () => penModel(tray));
  return (progress, id, ids, mods, rot) => {
    tray.position.z = 101 + progress * 323;
    const index = ids.indexOf(id);
    const start = Math.max(0, Math.min(index - 1, ids.length - 3));
    slots.forEach((slot, i) => {
      const n = ids[i + start];
      slot.visible = n !== undefined && progress > 0;
      if (!slot.visible) return;
      slot.userData.build(n, mods[n]);
      const active = n === id;
      slot.position.set(0, active ? -69 : -96, -31 + i * 65);
      slot.scale.setScalar(active ? 1.58 : 1.04);
      slot.rotation.set(active ? rot : 0, active ? -0.045 : 0, 0);
    });
  };
}
