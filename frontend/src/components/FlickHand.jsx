// The fingertip stays at (0, 0) as the knuckles draw back.
export default function FlickHand({ cue, guide }) {
  const { sx, sy, angle, power, trail, shot } = cue;
  const bend = power * 14;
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
          top: sy,
          transform: `rotate(${angle + Math.PI / 2}rad)`,
        }}
      >
        <defs>
          <linearGradient id="skinLight" x2=".75" y2="1">
            <stop stopColor="#efffff" stopOpacity=".88" />
            <stop offset=".22" stopColor="#87e6fb" stopOpacity=".48" />
            <stop offset=".52" stopColor="#174466" stopOpacity=".46" />
            <stop offset=".85" stopColor="#bcfaff" stopOpacity=".3" />
            <stop offset="1" stopColor="#eaffff" stopOpacity=".7" />
          </linearGradient>
          <linearGradient id="wristFade" x2="0" y2="1">
            <stop offset=".58" stopColor="white" />
            <stop offset="1" stopColor="black" />
          </linearGradient>
          <mask
            id="wrist"
            maskUnits="userSpaceOnUse"
            x="-50"
            y="-50"
            width="300"
            height="270"
          >
            <rect
              x="-40"
              y="-48"
              width="260"
              height="232"
              fill="url(#wristFade)"
            />
          </mask>
        </defs>
        <g
          mask="url(#wrist)"
          stroke="#cefbff"
          strokeWidth="1.25"
          fill="url(#skinLight)"
        >
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              transform={`translate(${22 + i * 24} ${32 + i * 9 + bend}) rotate(${15 + i * 5}) scale(${1 - i * 0.09})`}
              d="M0 0 Q-9 15 -5 41 L1 58 C6 71 24 64 22 51 L19 35 30 6Z"
            />
          ))}
          <path
            d={`M87 190 Q88 157 61 128 Q36 108 34 80 L22 56 Q14 39 31 29 L${64 + bend} ${-17 + bend} Q83 -30 101 -13 L138 21 Q153 37 157 72 L194 190`}
          />
          <path
            d={`M0 1 C-13 7 -7 23 2 34 L27 ${58 + bend} Q40 ${70 + bend} 56 ${57 + bend} L87 22 Q99 8 87 -5 Q74 -16 62 -4 L39 ${30 + bend} 17 6 Q10 -3 0 1Z`}
          />
          <path d="M72 92 Q64 66 42 45 L19 24 C5 12 15 -4 29 0 L58 15 Q79 22 96 54" />
          <path
            d="M16 8 Q20 1 28 4 L39 10 Q37 20 30 22 L21 16Z"
            fill="#e9ffff55"
          />
          <path
            d="M-4 14 Q-2 24 7 32 M96 -12 L128 19 Q142 33 146 60"
            stroke="white"
            strokeWidth="2.5"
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
