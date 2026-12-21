import { venues, homeCourts } from "../data/venues";
import { Check, Lock, Rotate3D } from "lucide-react";
import { pens, rivals, face, rankPens, colors } from "../data/catalog";
import Character from "../components/Character";
import { Pen } from "../components/Pen";
import { tactics } from "../game/rivals";
import "./Ladder.css";

export default function Ladder({
  d,
  selected,
  pick,
  difficulty,
  play,
  practice,
}) {
  const need = selected===0 && d.bellStarted?0:Math.max(0, selected * 150 + 50 - d.rep);
  const [style, line, offset, power] = tactics[selected];
  const pen = rankPens[selected];
  const locked = selected > d.rank;
  const ready = !locked && !need;
  return (
    <>
      <p className="rep">Class rankings · {d.rep} rep</p>
      <div className="ladder">
        {rivals.map((r, i) => (
          <button
            key={r}
            aria-label={"View " + r}
            aria-pressed={selected === i}
            onClick={(e) => {
              pick(i);
              e.currentTarget.scrollIntoView({
                block: "nearest",
                inline: "nearest",
              });
            }}
            className={selected === i ? "selected" : ""}
          >
            <img src={face(10 - i)} alt="" />
            {i < d.rank ? (
              <Check size={16} />
            ) : i > d.rank ? (
              <Lock size={16} />
            ) : (
              10 - i
            )}
          </button>
        ))}
      </div>
      <div
        className="rivalStage"
        key={selected}
        style={{ "--accent": colors[pen] }}
      >
        <div className="rivalModel">
          <Character
            index={10 - selected}
            entrance
            mood={["Laugh", "Smirk", "Fierce", "Bored"][selected % 4]}
            background="transparent"
          />
          <small>
            <Rotate3D size={17} />
            Drag to turn
          </small>
        </div>
        <div className="rivalBio">
          <small>
            RANK #{10 - selected} &nbsp; / &nbsp; {style}
          </small>
          <h3>{rivals[selected]}</h3>
          <q>{line}</q>
          <div className="weapon">
            <Pen color={colors[pen]} />
            {pens[pen]}
          </div>
          <div className="traits">
            <span>
              Base power <b>{Math.round(power * 100)}%</b>
            </span>
            <span>
              Grip{" "}
              <b>
                {Math.abs(offset) > 35
                  ? "End"
                  : Math.abs(offset) > 15
                    ? "Off-center"
                    : "Center"}
              </b>
            </span>
          </div>
        </div>
      </div>
      <div className="court">
        Home venue · {venues[homeCourts[selected]].name} ·{" "}
        {venues[homeCourts[selected]].surface}
      </div>
      {difficulty}
      {d.rank === 10 && <p>Class champion! All ten ranks cleared.</p>}
      {locked ? (
        <p>Beat {rivals[d.rank]} to climb the ladder.</p>
      ) : need > 0 ? (
        <p>
          Earn {need} more rep in practice to challenge {rivals[selected]}.
        </p>
      ) : (
        <button className="cta" onClick={() => play("Ladder", selected)}>
          Challenge {rivals[selected]}
        </button>
      )}
      <button className={ready ? "" : "cta"} onClick={practice}>
        Practice for reputation
      </button>
    </>
  );
}
