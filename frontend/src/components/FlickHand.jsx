// The fingertip stays at (0, 0) as the knuckles draw back.
export default function FlickHand({ cue, guide }) {
  const { sx, sy, angle, power, trail, shot } = cue;
  const bend = power * 24;
  return (
    <>
      {guide && power >= 0.1 && (
        <svg className="shotTrail" aria-hidden="true">
          {trail.map(({ x, y }, i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={3 - i * 0.13}
              opacity={1 - i * 0.065}
            />
          ))}
        </svg>
      )}
      <svg
        aria-hidden="true"
        className="flickHand"
        viewBox="0 0 220 220"
        style={{
          left: sx,
          "--dx": Math.cos(angle) * 26 + "px",
          "--dy": Math.sin(angle) * 26 + "px",
          top: sy,
          transform: `rotate(${angle + Math.PI / 2}rad)`,
        }}
      >
        <defs>
          <linearGradient id="skinLight" x2=".22" y2="1">
            <stop stopColor="#f1ffff" />
            <stop offset=".1" stopColor="#8dbacb" />
            <stop offset=".32" stopColor="#344b61" />
            <stop offset=".68" stopColor="#162838" />
            <stop offset="1" stopColor="#a3dbe8" />
          </linearGradient>
          <linearGradient id="thumb" x2="1" y2=".1">
            <stop stopColor="#cefbff" />
            <stop offset=".36" stopColor="#5e849b" stopOpacity=".72" />
            <stop offset="1" stopColor="#456078" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="finger" x2="1" y2=".3">
            <stop stopColor="#e0ffff" />
            <stop offset=".19" stopColor="#6698aa" />
            <stop offset=".62" stopColor="#213444" />
            <stop offset="1" stopColor="#acdce5" />
          </linearGradient>
          <linearGradient
            id="fade"
            gradientUnits="userSpaceOnUse"
            x1="50"
            y1="10"
            x2="238"
            y2="116"
          >
            <stop stopColor="white" />
            <stop offset="1" stopColor="black" />
          </linearGradient>
          <mask
            id="wrist"
            maskUnits="userSpaceOnUse"
            x="-40"
            y="-140"
            width="340"
            height="340"
          >
            <rect x="-40" y="-140" width="340" height="340" fill="url(#fade)" />
          </mask>
        </defs>
        <g
          mask="url(#wrist)"
          opacity=".67"
          stroke="#e1ffff"
          strokeWidth="1.3"
          strokeLinejoin="round"
        >
          <g fill="url(#finger)" transform={`translate(0 ${-bend * 0.55})`}>
            <path d="M113 31 Q96 66 108 98 C110 113 92 116 89 102 Q74 65 92 23Z" />
            <path d="M95 14 Q69 47 69 83 C67 104 47 100 46 86 Q43 36 70 4Z" />
            <path d="M70 2 Q40 32 32 65 C27 87 6 83 8 63 Q13 18 46 -15Z" />
          </g>
          <path
            className="indexFinger"
            fill="url(#skinLight)"
            d={`M0 0 Q-13 -4 -7 -20 L${22 - bend} -65 Q${32 - bend} -83 53 -82 L99 -77 Q127 -76 161 -45 Q195 -14 272 40 L202 161 Q176 120 133 105 Q95 92 72 51 L29 1 Q17 -19 35 -32 Q47 -39 65 -27 L91 -19 Q74 -38 43 -43 L14 -7 Q9 1 0 0Z`}
          />
          <path
            fill="url(#thumb)"
            stroke="none"
            d="M101 -10 Q73 -13 59 -26 C31 -47 12 -19 32 3 Q52 18 85 27 Q76 8 101 -10"
          />
          <path
            d="M29 -13 Q29 -30 44 -28 L56 -21 Q55 -10 42 -4Z"
            fill="#e1ffff40"
            stroke="#efffff99"
          />
          <path
            d="M-5 -11 Q-8 -17 0 -28 M34 -30 Q44 -37 62 -26 Q78 -15 96 -16 M95 -74 Q122 -75 150 -51"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
        </g>
        {Math.abs(shot.spin) > 0.018 && (
          <path
            d="M-8 24 Q-54 54 -22 99"
            fill="none"
            stroke="#ffbc74"
            strokeWidth="3"
            transform={shot.spin < 0 ? "scale(-1 1)" : undefined}
          />
        )}
      </svg>
    </>
  );
}
