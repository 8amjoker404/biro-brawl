import { useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Play,
} from "lucide-react";
import { levels, modes } from "../game/competition";
import MatchSetup from "./MatchSetup";
import { today } from "../game/competition";
import { face } from "../data/catalog";
const difficultyCards = [
  { role: "Backbencher", face: 0, read: "A gentle warm-up · 3 reads" },
  { role: "Monitor", face: 1, read: "Steady and measured · 6 reads" },
  { role: "Prefect", face: 2, read: "Sharper counterplay · 12 reads" },
  { role: "Topper", face: 3, read: "Fast, aggressive play · 22 reads" },
  { role: "Adaptive rival", face: 4, read: "Adjusts to your hit rate" },
];
export default function ModeSelect({ d, launch, home, initial, setSetupView }) {
  const [mode, pick] = useState(initial),
    [step, next] = useState(0),
    [level, setLevel] = useState(1),
    [arena, setArena] = useState(d.venue ?? 0),
    [kit, equip] = useState([d.pen]),
    [daily, setDaily] = useState(false);
  const drag = useRef(null);
  const [day] = useState(() => Math.floor(Date.now() / 86400000));
  // Solo targets need no AI. Mystery Battle rolls its equipment at kickoff.
  const steps = [
    "mode",
    ...(mode === 7 ? [] : ["difficulty"]),
    ...(mode === 9 ? [] : ["pen", "arena"]),
    "review",
  ];
  const stage = steps[step];
  function move(i) {
    pick((i + modes.length) % modes.length);
    setDaily(false);
    equip([d.pen]);
  }
  function back() {
    if (step) next(step - 1);
    else home();
  }
  if (stage !== "mode" && stage !== "difficulty") {
    return (
      <MatchSetup
        {...{
          d,
          mode,
          level,
          step,
          steps,
          next,
          back,
          kit,
          equip,
          arena,
          setArena,
          setSetupView,
          daily,
        }}
        onStart={() =>
          launch({
            mode,
            ...(steps.includes("difficulty") && { level }),
            ...(steps.includes("pen") && { kit, venue: arena, mods: d.mods }),
            ...(daily ? { seed: day, daily: today() } : {}),
          })
        }
      />
    );
  }
  const records = d.records || {};
  return (
    <section
      className="hub"
      onKeyDown={(e) => {
        if (!step && e.key === "ArrowRight") move(mode + 1);
        if (!step && e.key === "ArrowLeft") move(mode - 1);
      }}
    >
      <div className="hubBar">
        <button data-back aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <div>
          <b>VS Computer</b>
          <small>{step ? "How tough?" : "Choose a mode"}</small>
        </div>
        {!step && (
          <button
            className="daily"
            onClick={() => {
              move(day % 10);
              setDaily(true);
            }}
          >
            <CalendarDays size={18} />
            {d.daily === today() ? "Daily cleared" : "Daily challenge"}
          </button>
        )}
      </div>
      {!step ? (
        <div className="picker">
          <div
            className="belt"
            onPointerDown={(e) => {
              drag.current = e.clientX;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              const delta = e.clientX - drag.current;
              if (Math.abs(delta) > 32) move(mode - Math.sign(delta));
              else {
                const pos =
                  (e.clientX - innerWidth / 2) /
                  e.currentTarget.querySelector(".featured").offsetWidth;
                if (Math.abs(pos) > 0.52) move(mode + Math.sign(pos));
                else next(step + 1);
              }
            }}
          >
            {[-2, -1, 0, 1, 2].map((offset) => {
              const i = (mode + offset + 10) % 10;
              return (
                <div
                  key={i}
                  style={{ "--slot": offset }}
                  className={"modeArt " + (!offset ? "featured" : "")}
                >
                  <img draggable={false} src={"/art/" + (i + 2) + ".webp"} />
                  <div>
                    <small>
                      {daily && !offset
                        ? "DAILY  /  " + today()
                        : "MODE  " +
                          String(i + 1).padStart(2, "0") +
                          "   /   10"}
                    </small>
                    <h2>{modes[i][0]}</h2>
                  </div>
                </div>
              );
            })}
          </div>
          {[-1, 1].map((n) => (
            <button
              key={n}
              className={"cycle " + (n === 1 ? "right" : "left")}
              aria-label={n === 1 ? "Next mode" : "Previous mode"}
              onClick={() => move(mode + n)}
            >
              {n === 1 ? <ChevronRight /> : <ChevronLeft />}
            </button>
          ))}
          <div className="dots">
            {modes.map(([name], i) => (
              <button
                key={name}
                aria-label={name}
                aria-pressed={mode === i}
                onClick={() => move(i)}
              />
            ))}
          </div>
          <p>{modes[mode][1]}</p>
          <button
            className="tryMode"
            onClick={() =>
              launch({
                mode,
                preview: true,
                kit: [...new Set([d.pen, 0, 1, 2])].slice(0, 3),
                venue: d.venue,
                level: 0,
                mods: d.mods,
              })
            }
          >
            Try one flick
          </button>
          <small>
            {records[mode]
              ? "Personal best · " + records[mode] + " flicks"
              : "No wins yet"}
            {daily ? " · Win on Skilled or above" : ""}
          </small>
          <button className="cta" onClick={() => next(step + 1)}>
            <Play size={18} fill="currentColor" />
            Play {modes[mode][0]}
          </button>
        </div>
      ) : (
        <div className="setup difficultySetup">
          <h2>How tough?</h2>
          <div className="difficultyHeading">
            <small>
              STEP {step + 1} OF {steps.length} · {modes[mode][0]}
            </small>
            <p>Pick the rival you want to face.</p>
          </div>
          <div className="difficultyCards">
            {levels.map((l, i) => {
              const card = difficultyCards[i];
              return (
                <button
                  key={l}
                  className="difficultyCard"
                  aria-pressed={level === i}
                  disabled={daily && i === 0}
                  onClick={() => setLevel(i)}
                >
                  <img src={face(card.face)} alt="" />
                  <span className="difficultyShade" />
                  <span className="difficultyCopy">
                    <small>{card.role}</small>
                    <b>{l}</b>
                    <span>{card.read}</span>
                  </span>
                  <span className="difficultyPips" aria-hidden="true">
                    {levels.map((_, pip) => (
                      <i key={pip} className={pip <= i ? "lit" : ""} />
                    ))}
                  </span>
                  {level === i && (
                    <span className="difficultyCheck" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {daily && (
            <small className="difficultyDailyNote">
              Daily challenge starts at Skilled.
            </small>
          )}
          <button
            className="cta difficultyContinue"
            onClick={() => next(step + 1)}
          >
            {steps[step + 1] === "review" ? "Review match" : mode === 2 ? "Pick a squad" : "Pick a pen"}
          </button>
        </div>
      )}
    </section>
  );
}
