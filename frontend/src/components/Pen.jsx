import { useId } from "react";

export function Pen({ color = "#177dff" }) {
  const id = "p" + useId().replace(/[^a-z0-9]/gi, "");
  return (
    <svg
      viewBox="0 0 600 70"
      width="100%"
      style={{ display: "block", overflow: "visible" }}
    >
      <defs>
        {[
          "#fff|#afc8df|#fff|#718cae|#283550|#bccbe7",
          color + "|white|" + color + "|" + color + "|#111735|" + color,
        ].map((list, i) => (
          <linearGradient key={i} id={id + i} x2="0" y2="1">
            {list.split("|").map((c, j) => (
              <stop
                key={j}
                offset={[0, 0.15, 0.27, 0.51, 0.89, 1][j]}
                stopColor={c}
                stopOpacity={i && j === 1 ? 0.65 : 1}
              />
            ))}
          </linearGradient>
        ))}
      </defs>
      <g
        stroke="#050c26"
        strokeWidth="4"
        strokeLinejoin="round"
        fill={"url(#" + id + "0)"}
      >
        <path d="M8 15H557V55H8Z" />
        <path d="M10 12H88V58H10Z" />
        <path d="M20 13V57M69 13V57" />
        <g fill={"url(#" + id + "1)"}>
          <rect x="85" y="13" width="477" height="44" rx="5" />
          <rect x="92" y="10" width="153" height="50" rx="7" />
          <rect x="527" y="7" width="42" height="56" rx="6" />
          <rect x="569" y="16" width="25" height="38" rx="5" />
        </g>
        {[110, 122, 134, 146, 158, 170, 182, 194, 206, 218, 230].map((x) => (
          <path key={x} d={"M" + x + " 16v38"} opacity=".55" />
        ))}
        <path d="M245 12H256V58H245ZM510 11H526V59H510Z" />
        <path d="M380 16L398 6H548Q558 6 558 17V24H533V17H417L399 24H380Z" />
        <path stroke="white" d="M265 20H364M109 19H185M400 11H535" />
        <path
          stroke="none"
          fill="white"
          d="M272 41l14-13h15l-15 13zm22 0 14-13h7l-14 13z"
        />
      </g>
    </svg>
  );
}
