export default function RoundBar({ wins = 0, rounds = 2, side = "player" }) {
  const count = Math.max(1, Math.min(3, rounds));
  return (
    <span
      className={`roundVictories ${side}`}
      role="img"
      aria-label={`${wins} round victories`}
    >
      {Array.from({ length: count }, (_, index) => (
        <i key={index} className={index < wins ? "won" : ""} aria-hidden="true">
          /
        </i>
      ))}
      {rounds > 3 && <small>{wins}</small>}
    </span>
  );
}
