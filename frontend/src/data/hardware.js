// Axial coordinates in desk millimetres, mass in grams. Each fitting is also
// consumed by the mesh builder and the compound-body collision builder.
export function fittings(base, m) {
  const L = base.length / 2,
    r = base.width / 2,
    parts = [];
  function add(kind, x, width, radius, mass, grip) {
    parts.push({ kind, x, width, radius, mass, grip });
  }
  if (m.weight) add("weight", m.weight * (L - 12), 6, r * 1.13, 2, 1);
  if (m.wrap)
    add(
      "wrap",
      -L + 29,
      20,
      r * 1.13,
      m.wrap === "copper" ? 1.6 : 0.8,
      m.wrap === "copper" ? 14 : 10,
    );
  if (m.coin != null) {
    const x = Math.max(-L + 14, Math.min(L - 14, m.coin * L));
    add("coin", x, 20, 10, 4.1, 3);
    if (m.double) add("coin", x > 0 ? -L * 0.42 : L * 0.42, 20, 10, 4.1, 3);
  }
  if (m.bands)
    for (const x of [-0.51, 0.34, 0.41])
      add("band", L * x, 3, r + 1.45, 0.34, 5);
  if (m.eraser) add("eraser", m.eraser * (L - 3), 18, r + 1.15, 1.85, 7);
  if (m.cap) add("cap", m.cap * (L - 16), 40, r + 1.65, 3.4, -2);
  if (m.sleeve) add("sleeve", -L + 38, 32, r + 1.4, 1.7, 12);
  if (m.pair)
    for (const x of [-0.66, 0.66]) add("balance", x * L, 5, r + 1.1, 1.55, 1);
  if (m.tape) add("tape", L * 0.14, 16, r + 0.56, 0.48, 4);
  if (m.crown)
    for (const x of [-0.69, 0.45, 0.52])
      add("gold", x * L, 4, r + 1.75, 1.35, 1);
  // Mount collars over the sleeve or cap instead of hiding them inside it.
  const order = [
    "cap",
    "sleeve",
    "wrap",
    "eraser",
    "balance",
    "weight",
    "gold",
    "band",
    "tape",
    "coin",
  ];
  parts.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  parts.forEach((f, i) => {
    const beneath = parts
      .slice(0, i)
      .filter(
        (g) =>
          g.kind !== "coin" && Math.abs(f.x - g.x) < (f.width + g.width) / 2,
      );
    const surface = Math.max(r, ...beneath.map((g) => g.radius));
    if (f.kind === "coin") f.height = surface + 1;
    else if (beneath.length) f.radius = Math.max(f.radius, surface + 0.48);
  });
  return parts;
}
export function fittingSections(parts, r) {
  return parts.flatMap(({ kind, x, width, radius }) => {
    const half = width / 2;
    if (kind !== "coin") return [[x - half, x + half, radius / r, radius / r]];
    const arc = (i) =>
      (Math.max(0.1, Math.sqrt(Math.max(0, 1 - (i / 4) ** 2))) * radius) / r;
    return Array.from({ length: 8 }, (_, j) => [
      x + ((j - 4) * half) / 4,
      x + ((j - 3) * half) / 4,
      arc(j - 4),
      arc(j - 3),
    ]);
  });
}
// The same tapered sections form the visible body and the collision hull.
export function stationery(p, L) {
  const tip = -L;
  const line = (a, b, u, v, finish, sides = 32) => [
    tip + a,
    tip + b,
    u,
    v,
    finish,
    sides,
  ];
  const n = p.length;
  switch (p.type) {
    case "wooden pencil":
      return [
        line(0, 5, 0.035, 0.24, "graphite", 6),
        line(5, 23, 0.24, 1, "cedar", 6),
        line(23, n, 1, 1, "paint", 6),
      ];
    case "mechanical pencil":
      return [
        line(0, 5, 0.048, 0.048, "graphite"),
        line(5, 11, 0.13, 0.13, "steel"),
        line(11, 23, 0.25, 0.93, "steel"),
        line(23, 55, 0.95, 0.95, "rubber"),
        line(55, n - 13, 1, 0.87, "paint", p.style === 4 ? 8 : 24),
        line(n - 13, n - 6, 0.92, 0.92, "steel"),
        line(n - 6, n, 0.61, 0.61, "paint"),
      ];
    case "marker":
      return [
        line(0, 7, 0.28, 0.39, "graphite", 6),
        line(7, 16, 0.48, 0.77, "rubber"),
        line(16, 24, 0.77, 1, "steel"),
        line(24, n - 7, 1, 1, "paint"),
        line(n - 7, n, 1, 0.82, "rubber"),
      ];
    case "fineliner":
      return [
        line(0, 3, 0.05, 0.05, "graphite"),
        line(3, 9, 0.15, 0.15, "steel"),
        line(9, 20, 0.38, 0.8, "rubber"),
        line(20, n - 6, 0.94, 0.94, "paint", 12),
        line(n - 6, n, 0.97, 0.97, "graphite"),
      ];
    case "fountain pen":
      return [
        line(0, 15, 0.05, 0.76, "nib", 4),
        line(15, 21, 0.76, 0.62, "nib", 4),
        line(21, 45, 0.7, 0.91, "rubber"),
        line(45, 49, 1, 1, "gold"),
        line(49, n - 18, 1, 0.94, "paint"),
        line(n - 18, n, 0.94, 0.49, "paint"),
      ];
    case "gel pen":
      return [
        line(0, 11, 0.09, 0.64, "steel"),
        line(11, 22, 0.64, 0.97, "paint"),
        line(22, 56, 1, 1, "rubber"),
        line(56, n - 9, 0.96, 0.96, "clear"),
        line(n - 9, n, 0.82, 0.82, "paint"),
      ];
    case "metal pen":
      return [
        line(0, 18, 0.08, 1, "steel"),
        line(18, n - 31, 1, 1, "paint"),
        line(n - 31, n - 24, 1.02, 1.02, "steel"),
        line(n - 24, n - 6, 1, 0.91, "paint"),
        line(n - 6, n, 0.55, 0.55, "steel"),
      ];
    case "executive pen":
      return [
        line(0, 16, 0.08, 0.68, "gold"),
        line(16, 62, 0.68, 1, "paint"),
        line(62, 68, 1, 1, "gold"),
        line(68, n - 5, 1, 0.89, "paint"),
        line(n - 5, n, 0.89, 0.68, "gold"),
      ];
    default:
      return [
        line(0, 12, 0.06, 0.62, "steel"),
        line(12, 20, 0.62, 0.92, "paint"),
        line(20, 52, 1, 1, "paint"),
        line(52, n - 8, 0.86, 0.86, "clear"),
        line(n - 8, n, 0.84, 0.84, "paint"),
      ];
  }
}
export function fittingNames(m) {
  return (
    [
      m.coin != null && (m.double ? "Double coin" : "Taped coin"),
      m.bands && "Rubber bands",
      m.sleeve && "Grip sleeve",
      m.pair && "Balanced weights",
      m.tape && "Tape",
      m.eraser && (m.eraser > 0 ? "Rear eraser" : "Front eraser"),
      m.cap && (m.cap > 0 ? "Posted cap" : "Front cap"),
      m.weight && (m.weight < 0 ? "Front +2g" : "Rear +2g"),
      m.crown && "Crown rings",
      m.wrap && "Grip tape",
    ]
      .filter(Boolean)
      .join(" · ") || "Stock"
  );
}
