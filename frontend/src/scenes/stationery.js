import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export function drawBody(p, { body, r, L }, part, put, coat, paint) {
  const m = {
    paint,
    graphite: coat("#25232c", 0.83),
    cedar: coat("#efc392", 0.86),
    gold: coat("#efba51", 0.22, 0.72),
    steel: coat("#c1cfde", 0.28, 0.67),
    rubber: coat("#232737", 0.8),
    nib: coat("#ffd372", 0.21, 0.74),
    clear: new T.MeshPhysicalMaterial({
      color: "#d8eeff",
      transparent: true,
      opacity: 0.44,
      roughness: 0.16,
      clearcoat: 1,
      clearcoatRoughness: 0.07,
      reflectivity: 0.92,
      envMapIntensity: 1.85,
      depthWrite: false,
    }),
  };
  let ink;
  for (const [a, b, u, v, material, sides] of body) {
    const mesh = part(a, b, r * u, m[material], r * v, sides);
    if (material === "nib") mesh.scale.x = 0.23;
    if (material === "clear") {
      ink ??= coat(new T.Color(p.color).lerp(new T.Color("#0b0f22"), 0.72), 0.24, 0.18);
      part(a + 2, b - 2, r * 0.34, ink);
      part(a, a + 4, r * 0.45, m.steel);
      part(b - 9, b - 2, r * 0.38, m.rubber);
    }
    if (material === "rubber" && b - a > 25)
      for (let x = a + 3; x < b - 2; x += 3) part(x, x + 0.6, r, m.graphite);
  }
  if (p.type === "wooden pencil") {
    for (let i = 0; i < 3; i++)
      part(L - 13 - 3 * i, L - 12 - 3 * i, r * 1.01, m.graphite, r * 1.01, 6);
  } else if (p.type === "marker") {
    part(-L + 33, L - 22, r * 1.002, coat("#444750", 0.67));
    for (const x of [-L + 29, L - 20])
      part(x, x + 4, r * 1.01, coat("#e14a39", 0.55));
  } else if (p.type === "fountain pen") {
    put(new T.BoxGeometry(13, 0.21, 0.19), m.graphite, -L + 7, 0.88);
    part(L - 19, L - 17, 0.96 * r, m.gold);
  } else if (p.type !== "fineliner") {
    const trim = p.type === "executive pen" ? m.gold : m.steel;
    put(new RoundedBoxGeometry(35, 1.4, 3, 3, 0.65), trim, L - 32, r + 1);
    put(new RoundedBoxGeometry(5, 4, 3, 2, 0.7), trim, L - 16, r - 0.28);
  }
}
export function drawFittings(p, part, put, coat) {
  const materials = {
    coin: "#d9a55f",
    tape: "#e6d8ae",
    weight: "#dfab55",
    balance: "#cfddeb",
    sleeve: "#22232c",
    band: "#87aedf",
    wrap: "#343144",
    gold: "#ffcf68",
    eraser: "#ef8991",
    cap: p.color,
  };
  for (const { kind, x, radius: r, width, height } of p.parts) {
    const a = x - width / 2,
      b = x + width / 2;
    const metallic = ["coin", "weight", "balance", "gold"].includes(kind);
    const mat = coat(
      materials[kind],
      metallic ? 0.29 : 0.59,
      metallic ? 0.65 : 0.03,
    );
    if (kind === "coin") {
      const y = height;
      put(new T.CylinderGeometry(r, r, 2, 40), mat, x, y);
      const rim = put(new T.TorusGeometry(r - 1, 0.42, 6, 32), mat, x, y + 1);
      rim.rotation.x = Math.PI / 2;
      for (const dx of [-5, 5]) {
        const adhesive = coat("#f3e4bf", 0.62);
        adhesive.transparent = true;
        adhesive.opacity = 0.68;
        put(
          new RoundedBoxGeometry(4, 0.55, 17, 2, 0.26),
          adhesive,
          x + dx,
          y + 1.65,
        );
        part(x + dx - 2, x + dx + 2, y - 0.5, adhesive);
      }
      continue;
    }
    if (kind === "tape") {
      mat.transparent = true;
      mat.opacity = 0.68;
    }
    part(a, b, r, mat);
    if (kind === "cap" || kind === "eraser") {
      const edge = x > 0 ? a : b - 4;
      part(
        edge,
        edge + 4,
        r + 0.14,
        coat(kind === "cap" ? "#eac574" : "#b9bbc3", 0.26, 0.62),
      );
      if (kind === "cap")
        put(
          new RoundedBoxGeometry(28, 1.8, 3, 3, 0.7),
          coat("#eac574", 0.25, 0.6),
          x,
          r + 0.6,
        );
    }
    if (kind === "wrap" || kind === "sleeve") {
      const rib = coat(p.wrap === "copper" ? "#fa9651" : "#626273", 0.55);
      for (let z = a + 1; z < b - 1; z += 3) part(z, z + 0.72, r + 0.24, rib);
    }
    if (metallic) part(x - 0.45, x + 0.45, r + 0.05, coat("#51402d", 0.64));
  }
}
