// Dimensions in desk units, weight in grams, balance relative to the midpoint.
// The final coefficient distributes mass toward the ends (higher) or center.
const specs = [
  ["Cobalt", "2254c7", 0, 158, 14, 13, 0, 50, 1],
  ["Mint Strike", "16ad86", 1, 151, 15, 14, 4, 56, 1.1],
  ["Purple Haze", "803fea", 2, 162, 13, 12, -6, 44, 0.95],
  ["Solar Flare", "ff8118", 3, 149, 16, 17, 5, 62, 1.14],
  ["Redline", "c62d3a", 0, 157, 14, 13, 0, 50, 1],
  ["Midnight", "202337", 4, 158, 14, 15, -3, 58, 1.44],
  ["Ice Blue", "86e2ed", 5, 160, 13, 12, 3, 35, 0.96],
  ["Brass Band", "ca893e", 6, 146, 15, 20, 7, 43, 1.24],
  ["Cloud Nine", "e4edff", 7, 166, 16, 16, -9, 48, 1.16],
  ["Palm Pilot", "185540", 2, 144, 15, 11, -3, 66, 0.93],
  ["Hibiscus", "fa4977", 1, 164, 14, 14, 8, 39, 1.08],
  ["Steel City", "8592a7", 6, 169, 13, 19, -6, 49, 1.32],
  ["Black Coffee", "472f29", 3, 153, 17, 18, 1, 73, 1.01],
  ["Polar Cap", "3774ce", 5, 147, 12, 10, -5, 38, 0.92],
  ["Firefly", "ceef39", 0, 167, 13, 12, 9, 41, 1.17],
  ["Signal", "e04b19", 4, 145, 16, 16, -2, 65, 1.07],
  ["Jetstream", "1ca7d7", 7, 175, 14, 17, 10, 34, 1.21],
  ["Rose Alloy", "d48783", 6, 152, 13, 18, 2, 47, 1.15],
  ["Wasabi", "82af23", 3, 159, 15, 14, 4, 78, 0.88],
  ["Grape Soda", "71389b", 5, 168, 15, 13, -8, 49, 1.03],
  ["School Bus", "ffc42a", 2, 160, 16, 15, 5, 54, 1.2],
  ["Paper Plane", "f6e6bf", 1, 143, 12, 9, 2, 40, 0.91],
  ["Neon Noir", "302854", 0, 172, 15, 16, -8, 51, 1.29],
  ["Blueprint", "244c8b", 4, 173, 13, 14, 6, 60, 1.3],
  ["Cherry Bomb", "aa1534", 7, 148, 18, 19, -4, 57, 1.36],
  ["Copper Wire", "ad5330", 6, 161, 16, 21, 9, 46, 1.12],
  ["Sea Glass", "13c5b0", 0, 155, 12, 10, -2, 31, 0.94],
  ["Carbon Dash", "33353c", 4, 154, 15, 13, 1, 47, 1.35],
  ["Bubblegum", "ff84ba", 3, 140, 18, 15, -6, 82, 0.86],
  ["Royal Ink", "522add", 7, 171, 17, 20, 6, 52, 1.33],
  ["Sunset", "ef5339", 1, 165, 13, 13, -7, 42, 1.05],
  ["Eclipse", "131724", 2, 170, 14, 17, 0, 55, 1.4],
];
export const models = specs.map(
  (
    [name, hex, style, length, width, mass, balance, grip, distribution],
    id,
  ) => ({
    id,
    name,
    color: "#" + hex,
    style,
    length,
    width: Math.round(width * 0.79 * 10) / 10,
    mass,
    balance,
    grip,
    distribution,
    material: [
      "Clear resin",
      "Satin ABS",
      "Hex polymer",
      "Rubber",
      "Carbon",
      "Frosted acrylic",
      "Brushed metal",
      "Lacquer",
    ][style],
    price: 50 * (1 + Math.floor(id / 4)),
  }),
);
export function tune(id, mod = {}) {
  const base = models[id];
  const mass = base.mass + (mod.weight ? 2 : 0);
  const weightX = (mod.weight || 0) * (base.length / 2 - 12);
  const balance = mod.weight
    ? (base.balance * base.mass + 2 * weightX) / mass
    : base.balance;
  const grip = base.grip + (mod.wrap ? 10 : 0);
  // Parallel axis theorem, g mm², measured about the combined balance point.
  const inertia =
    ((base.mass * (base.length ** 2 + base.width ** 2)) / 12) *
      base.distribution +
    base.mass * (base.balance - balance) ** 2 +
    (mod.weight ? 2 * ((weightX - balance) ** 2 + base.width ** 2 / 8 + 3) : 0);
  return {
    ...base,
    mass,
    balance,
    grip,
    inertia,
    color: mod.color || base.color,
    wrap: mod.wrap,
    weight: mod.weight,
  };
}

export function profile(p) {
  const L = p.length / 2,
    r = p.width / 2,
    click = [1, 3, 6].includes(p.style);
  const split =
      -L + [0.77, 0.54, 0.66, 0.65, 0.81, 0.62, 0.56, 0.73][p.style] * L,
    end = L - (click ? 10 : 5);
  const sections = click
    ? [
        [-L, -L + 6, 0.24, 0.42],
        [-L + 6, -L + 17, 0.42, 0.91],
        [-L + 17, split, 0.94, 1],
      ]
    : [
        [-L, -L + 3, 0.85, 1],
        [-L + 3, split, 1, 1],
      ];
  sections.push(
    [split, end, p.style === 7 ? 0.97 : 0.85, p.style === 7 ? 0.64 : 0.84],
    [end, L, click ? 0.61 : 0.86, click ? 0.61 : 0.79],
  );
  if (p.wrap) sections.push([-L + 19, split - 3, 1.12, 1.12]);
  if (p.weight) {
    const x = p.weight * (L - 12);
    sections.push([x - 3, x + 3, 1.1, 1.1]);
  }
  return { L, r, click, split, end, sections };
}
