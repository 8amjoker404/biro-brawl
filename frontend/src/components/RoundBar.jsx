export default function RoundBar({ score, rounds = 2, seat = 0 }) {
  const count = Math.max(1, Math.min(10, rounds));
  const mine = score[seat] || 0;
  const rival = score[1 - seat] || 0;

  return (
    <div
      className="roundProgress"
      role="img"
      aria-label={`Rounds: you have won ${mine}; your opponent has won ${rival}; first to ${count}`}
    >
      <small>ROUNDS</small>
      <span className="roundProgressTrack" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <i
            key={index}
            className={
              index < mine
                ? "playerWon"
                : index < mine + rival
                  ? "opponentWon"
                  : ""
            }
          />
        ))}
      </span>
    </div>
  );
}
