import { accuracy } from "../game/mastery";

export default function MatchStats({ stats }) {
  if (!stats) return null;
  return (
    <div className="matchStats">
      <span>
        <b>{accuracy(stats)}%</b>Accuracy
      </span>
      <span>
        <b>{(stats.strongest || 0).toFixed(1)}</b>Peak hit speed
      </span>
      <span>
        <b>{stats.best ? "#" + stats.best.turn : "—"}</b>Best flick
        {stats.best && " · " + stats.best.points + " pts"}
      </span>
    </div>
  );
}
