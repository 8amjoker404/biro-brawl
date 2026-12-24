import RivalArt from "../components/RivalArt";
import { roster } from "../data/roster";
import { pens } from "../data/catalog";
import "./result.css";
export default function Result({
  d,
  game,
  win,
  paid,
  result,
  edit,
  play,
  exit,
}) {
  const r = roster[game.i];
  return (
    <section
      className="storyResult"
      style={{ "--accent": r.color }}
      role="dialog"
      aria-label="Match"
    >
      <div className="recap">
        <div className="resultHeading">
          <RivalArt i={r.i} />
          <div>
            #{r.rank} · {r.name}
            <small>{r.title}</small>
          </div>
          <b>{result.join(" – ")}</b>
        </div>
        <h2>{win ? "Victory" : "Defeat"}</h2>
        <div className="totals">
          <div>
            {d.streak}
            <small>Win streak</small>
          </div>
          <div>
            {d.rep}
            <small>Reputation</small>
          </div>
          <div>
            {d.rank} / 10<small>Defeated</small>
          </div>
        </div>
        {paid ? (
          <>
            <p>
              {pens[r.pen]} · +{r.coins} cheese · +{r.rep} rep
            </p>
            <button
              disabled={d.pen === r.pen}
              onClick={() => edit({ pen: r.pen })}
            >
              {d.pen === r.pen ? "Equipped" : "Equip"} {pens[r.pen]}
            </button>
          </>
        ) : (
          <small>
            {win ? "Rival already beaten · Reward claimed" : r.chapter.loss}
          </small>
        )}
        <button className="cta" onClick={() => exit()}>
          Back to Backbench Elite
        </button>
        <button
          onClick={() => play("Ladder", game.i, paid || game.alreadyPaid)}
        >
          Rematch
        </button>
      </div>
    </section>
  );
}
