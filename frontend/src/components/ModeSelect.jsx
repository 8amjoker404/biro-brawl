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
import { computerSetup } from "../game/computerRivals";
import { models } from "../data/pens";
import { face } from "../data/catalog";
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
  const opponent = computerSetup(mode, level, kit);
  const [direction, slide] = useState(1);
  function chooseLevel(i) {
    if (daily && i === 0) return;
    slide(i > level ? 1 : -1);
    setLevel(i);
  }
  function move(i) {
    const target = (i + modes.length) % modes.length;
    const forward = (target - mode + modes.length) % modes.length;
    if (target !== mode) {
      slide(forward <= modes.length / 2 ? 1 : -1);
      pick(target);
    }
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
          opponent,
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
            ...opponent.options,
            ...(steps.includes("difficulty") && { level }),
            ...(steps.includes("pen") && { kit, venue: arena, mods: d.mods }),
            ...(daily ? { seed: day, daily: today() } : {}),
          })
        }
      />
    );
  }
  if (stage === "difficulty") {
    const { rival, label, preview } = opponent;
    const first = daily ? 1 : 0;
    const shift = delta => {
      const count = levels.length - first;
      chooseLevel(first + (level - first + delta + count) % count);
      slide(delta);
    };
    return (
      <section className="difficultySetup" style={{"--accent": rival?.color || "#ff9b51","--slide":direction}}
        onKeyDown={e => {
          if (e.key === "ArrowLeft") shift(-1);
          if (e.key === "ArrowRight") shift(1);
        }}>
        <div className="setupTop">
          <button data-back aria-label="Back" onClick={back}><ArrowLeft/></button>
          <div><span>{modes[mode][0]}</span><h2>{rival ? "Choose your rival" : "Choose difficulty"}</h2></div>
          <span>Step {step+1} / {steps.length}</span>
        </div>
        <div className="difficultyBody">
          <div className="rivalSpotlight"
            onPointerDown={e=>{drag.current=e.clientX; e.currentTarget.setPointerCapture(e.pointerId)}}
            onPointerUp={e=>{const dx=e.clientX-drag.current; if(Math.abs(dx)>35)shift(-Math.sign(dx))}}>
            <div key={level} className="rivalReveal" aria-live="polite">
              <img alt="" draggable={false} src={rival ? face(rival.face) : "/art/"+(mode+2)+".webp"}/>
              <div>
                <span>{label}{rival && mode!==9 && " · "+models[preview].name}</span>
                <h3>{levels[level]}</h3>
                <div className="toughness" aria-label={`Toughness ${level + 1} of 5`}>
                  <span>Toughness</span>
                  <div>{Array.from({ length: 5 }, (_, i) => <i key={i} className={i <= level ? "active" : ""}/>)}</div>
                </div>
                <p>{rival?.hint || ["Learn the angles at your pace.","Expect steady, accurate flicks.","Watch for counterattacks.","Give them no easy shots.","Adapts to your accuracy."][level]}</p>
              </div>
            </div>
          </div>
          <div className="difficultyCards">
            {levels.map((name,i) => {
              const option = computerSetup(mode,i,kit);
              return <button className="difficultyCard" key={name}
                disabled={i<first} aria-pressed={i===level} onClick={()=>chooseLevel(i)}>
                {option.rival ? <img alt="" src={face(option.rival.face)}/> : <b>{i===4?"∞":i+1}</b>}
                {name}
              </button>
            })}
          </div>
          {daily && <small>Daily challenge · Skilled or higher</small>}
          <button className="cta difficultyContinue" onClick={()=>next(step+1)}>
            {steps[step+1]==="review"?"Review match":mode===2?"Pick a squad":"Pick a pen"} <ChevronRight/>
          </button>
        </div>
      </section>
    );
  }
  const records = d.records || {};
  return (
    <section
      className="hub"
      style={{
        "--slide": direction,
        "--slide-x": direction > 0 ? "38px" : "-38px",
      }}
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
          <small>Choose a mode</small>
        </div>
        {!step && (
          <button
            className="daily"
            onClick={() => {
              move(day % 10);
              setDaily(true);
              setLevel(l => Math.max(1, l));
            }}
          >
            <CalendarDays size={18} />
            {d.daily === today() ? "Daily cleared" : "Daily challenge"}
          </button>
        )}
      </div>
      {!step && (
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
                ...computerSetup(mode, 0, [d.pen]).options,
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
      )}
    </section>
  );
}
