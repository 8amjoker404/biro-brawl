import { useRef } from "react";
import { Activity, ChevronRight, Flame, X } from "lucide-react";
import { tune } from "../data/pens";
import { accuracy, mastery } from "../game/mastery";
import Radar from "./Radar";
import "../styles/penStats.css";

export default function PenStats({ pen, d, market = false }) {
  const dialog = useRef(null);
  const stock = tune(pen.id);
  const record = d.penStats?.[pen.id] || {};
  const { level, progress } = mastery(record);
  const stats = [
    ["Wins", record.wins || 0], ["Matches", record.matches || 0],
    ["Accuracy", record.shots ? accuracy(record) + "%" : "—"],
    ["Best streak", record.bestStreak || 0], ["Flicks", record.shots || 0],
    ["Hits", record.hits || 0], ["Knockouts", record.outs || 0],
    ["Peak speed", record.strongest?.toFixed(1) || "—"],
  ];
  return <>
    <button className={market ? "market-stats-card" : "penStatsTrigger"}
      aria-label={`View ${pen.name} stats`} aria-haspopup="dialog"
      onClick={() => dialog.current.showModal()}>
      <span className={market ? "market-stats-title" : undefined}>
        <Activity size={16}/> {market ? "Performance" : "Pen stats"} <ChevronRight size={16}/>
      </span>
      {market && <Radar stock={stock} current={pen} compact/>}
    </button>
    <dialog className="penSheet" ref={dialog} aria-label={pen.name+" stats"}
      onKeyDown={e=>e.stopPropagation()}
      onClick={e=>{if(e.target===e.currentTarget) dialog.current.close()}}>
      <div style={{"--ink":pen.color}}>
        <div className="sheetTop">
          <div><b>{pen.type || pen.material}</b><h3>{pen.name}</h3></div>
          <button aria-label="Close stats" onClick={()=>dialog.current.close()}><X/></button>
        </div>
        <Radar stock={stock} current={pen}/>
        <div className="sheetRank">
          <b>Mastery {level}</b><span>{progress} / 100 XP</span>
          <strong><Flame size={16}/>{record.streak || 0} win streak</strong>
        </div>
        <progress value={progress} max="100" aria-label="Pen mastery"/>
        <div className="sheetStats">
          {stats.map(([label,value])=><div key={label}><b>{value}</b>{label}</div>)}
        </div>
      </div>
    </dialog>
  </>;
}
