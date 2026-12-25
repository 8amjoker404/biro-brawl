export default function DuelIntro({ phase, farName, farPen, nearName, nearPen, venue, onSkip }) {
  return (
    <div className="duelIntro">
      <div key={phase} className="duelCaption">
        <span>
          {phase === "far" ? farName : phase === "near" ? nearName : venue}
        </span>
        <h2>
          {phase === "far" ? farPen : phase === "near" ? nearPen : "Round 1"}
        </h2>
      </div>
      <button onClick={onSkip}>Skip intro ›</button>
    </div>
  );
}
