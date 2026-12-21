const axes = [
  ["Mass", "mass", 24, "g"],
  ["Grip", "grip", 100, ""],
  ["Length", "length", 190, "mm"],
  ["Balance", "balance", 26, "mm"],
  ["Inertia", "inertia", 70000, ""],
  ["Width", "width", 20, "mm"],
];
function point(i, k) {
  const angle = (i * Math.PI) / 3;
  return [155 + Math.sin(angle) * 52 * k, 78 - Math.cos(angle) * 52 * k];
}
function polygon(p) {
  return axes
    .map(([, key, max], i) =>
      point(
        i,
        typeof p === "number"
          ? p
          : Math.min(
              1,
              Math.max(0.04, (key === "balance" ? 0.5 : 0) + p[key] / max),
            ),
      ).join(","),
    )
    .join(" ");
}
export default function Radar({ stock, current, compact = false }) {
  return (
    <svg
      className={compact ? "penRadar compact" : "penRadar"}
      viewBox={compact ? "92 14 126 128" : "0 0 310 156"}
      role="img"
      aria-label="Stock (dashed) and current pen statistics"
    >
      {[0.33, 0.66, 1].map((k) => (
        <polygon
          key={k}
          className="radar-grid"
          points={polygon(k)}
          stroke="#fff4"
          fill="none"
        />
      ))}
      {axes.map(([label, key, , unit], i) => {
        const [x, y] = point(i, 1.28),
          [a, b] = point(i, 1);
        const value =
          key === "inertia"
            ? Math.round(current[key] / 100) + " g·cm²"
            : Number(current[key].toFixed(1)) + unit;
        return (
          <g key={key}>
            <path d={`M155 78L${a} ${b}`} stroke="#fff3" />
            {!compact && (
              <text
                x={x}
                y={y + 4}
                fill="#ffebcf"
                fontSize="12"
                textAnchor={i % 3 === 0 ? "middle" : i < 3 ? "start" : "end"}
              >
                {label} {value}
              </text>
            )}
          </g>
        );
      })}
      <polygon
        className="radar-current"
        points={polygon(current)}
        stroke="#ff913e"
        strokeWidth="3"
        fill="#ff832841"
      />
      <polygon
        className="radar-stock"
        points={polygon(stock)}
        stroke="#fff5db"
        strokeDasharray="4 4"
        fill="none"
      />
      {!compact && (
        <>
          <text x="5" y="151" fill="#fff5db" fontSize="11">
            - - Stock
          </text>
          <text x="250" y="151" fill="#ffae64" fontSize="11">
            ━ Current
          </text>
        </>
      )}
    </svg>
  );
}
