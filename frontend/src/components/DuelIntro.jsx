export default function DuelIntro({ phase, farName, farPen, nearName, nearPen, venue, modeLabel, modeDetail, onSkip }) {
  return (
    <div className="duelIntro">
      <div key={phase} className="duelCaption">
        {modeLabel && <small className="duelModeLabel">{modeLabel}</small>}
        <span>
          {phase === "far" ? farName : phase === "near" ? nearName : venue}
        </span>
        <h2>
          {phase === "far" ? farPen : phase === "near" ? nearPen : "Round 1"}
        </h2>
        {modeDetail && <small className="duelModeDetail">{modeDetail}</small>}
      </div>
      <button data-back onClick={onSkip}>Skip intro ›</button>
    </div>
  );
}
