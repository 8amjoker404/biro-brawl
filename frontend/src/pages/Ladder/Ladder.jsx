import { models } from "../../data/pens";
import RivalArt from "../../components/RivalArt";
import { roster } from "../../data/roster";
import { useEffect, useRef, useState } from "react";
import { venues, homeCourts } from "../../data/venues";
import { Check, Lock, ArrowLeft, Clock3 } from "lucide-react";
import { pens, rivals, signature } from "../../data/catalog";

import { fittingNames } from "../../data/hardware";
import { equipment, standing } from "../../story/elite";

import { penSound } from "../../lib/audio";
import "./Ladder.css";

export default function Ladder({
  d,
  selected: i,
  pick,
  difficulty,
  play,
  practice,
  back,
  edit,
}) {
  const active = useRef();
  const { need, state, ready } = standing(d, i),
    name = rivals[i],
    kit = equipment[i];
  const reveal = state === "Available" && i > (d.revealed ?? 0);
  const venue = venues[homeCourts[i]];
  const r = roster[i],
    record = d.encounters?.[i],
    earned = d.eliteWins.includes(r.pen);
  const [archive, setArchive] = useState(false);
  useEffect(() => {
    if (!archive) return;
    const escape = (e) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        setArchive(false);
      }
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [archive]);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [i]);
  useEffect(() => {
    if (reveal && d.sound) penSound("win");
  }, [i, reveal, d.sound]);
  return (
    <section
      className="elite"
      style={{ "--accent": r.color }}
      aria-label="Backbench Elite"
    >
      <div className="eliteHead">
        <button
          aria-label="Back"
          onClick={() => (archive ? setArchive(false) : back())}
        >
          <ArrowLeft />
        </button>
        <div>
          Backbench Elite
          <small>
            {d.rank === 10 ? "Class champion" : d.rank + " / 10 defeated"}
          </small>
        </div>
        <button className="archiveToggle" onClick={() => setArchive(!archive)}>
          {archive ? "Ladder" : "Archive"}
        </button>
        <div>
          {d.rep}
          <small>Reputation</small>
        </div>
      </div>
      <div className="roster">
        {rivals.map((r, j) => {
          const status = standing(d, j).state;
          return (
            <button
              key={r}
              ref={j === i ? active : null}
              aria-label={"View " + r}
              aria-description={status}
              title={r + " · " + status}
              aria-pressed={i === j}
              className={status}
              onClick={() => pick(j)}
            >
              <RivalArt i={j} />
              <b>
                {status === "Defeated" ? (
                  <Check />
                ) : status === "Locked" ? (
                  <Lock />
                ) : status === "Upcoming" ? (
                  <Clock3 />
                ) : (
                  10 - j
                )}
              </b>
            </button>
          );
        })}
      </div>
      {archive ? (
        <div className="rivalFile" key={"archive" + name}>
          <RivalArt i={i} full />
          <div>
            <strong>Rival archive / #{r.rank}</strong>
            <h2>{name}</h2>
            <b>{r.title}</b>
            <p>
              {r.traits}. {r.bio}
            </p>
            <p>
              {record?.wins ?? Number(i < d.rank)} wins · {record?.losses || 0}{" "}
              losses{record?.score && " · Last " + record.score.join("–")}
            </p>
            <strong>{earned ? "Earned" : "First win"}</strong>
            <p>
              {pens[r.pen]} · {models[r.pen].type}
            </p>
            <p>
              {earned
                ? d.owned.includes(r.pen)
                  ? "In My Pens"
                  : "Sold"
                : r.coins + " cheese · " + r.rep + " rep"}
            </p>
            <button onClick={() => setArchive(false)}>Back to desk</button>
          </div>
        </div>
      ) : (
        <div className="eliteDetails" key={i}>
          <div className="bioRow">
            <button
              className="rivalModel"
              aria-label={"Open " + name + " archive"}
              onClick={() => setArchive(true)}
            >
              <RivalArt i={i} />
            </button>{" "}
            <div>
              <strong>
                #{10 - i} &nbsp; / &nbsp; {state}
              </strong>
              <h2>{name}</h2>
              <b>
                {r.title} · {r.style}
              </b>
              <p>{r.bio}</p>
            </div>
          </div>
          <div className="kitLine">
            <span>
              <b>{pens[r.pen]}</b> · {models[r.pen].type} · {venue.name}
            </span>
            <span>{fittingNames(kit)}</span>{" "}
          </div>
          <div className="settingsRow">Difficulty {difficulty}</div>
          {ready ? (
            <button className="cta" onClick={() => play("Ladder", i)}>
              {i < d.rank ? "Rematch" : "Challenge"} {name}
            </button>
          ) : (
            <p className="gate">
              {i > d.rank ? "Beat " + rivals[i - 1] + " first. " : ""}
              {need > 0 && "Earn " + need + " more rep."}
            </p>
          )}
          <button className={ready ? "train" : "cta"} onClick={practice}>
            Practice for reputation
          </button>
        </div>
      )}
      <div className="deskCaption" key={name}>
        CH. {String(i + 1).padStart(2, "0")} &nbsp; / &nbsp; {r.chapter.title}
        <small>
          {pens[d.pen]} &nbsp; vs &nbsp; {pens[signature(d, i)]}
        </small>
      </div>
      {reveal && (
        <div
          key={"unlock" + i}
          className="rivalUnlock"
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) edit({ revealed: i });
          }}
        >
          <RivalArt i={i} full />
          New challenger<b>{name}</b>
        </div>
      )}
    </section>
  );
}
