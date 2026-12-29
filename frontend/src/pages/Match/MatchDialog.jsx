import "./Results.css";
import { RotateCcw, Volume2, Trophy, Swords } from "lucide-react";
import DuelDialog from "../../components/DuelDialog";
import MatchStats from "../../components/MatchStats";
import { models } from "../../data/pens";
import { venues } from "../../data/venues";

export default function MatchDialog({
  state, info, online, local, d, edit, request, resume, replay, again, menu, quit, children, menuLabel,
}) {
  const { winner, stats, turn, venue } = state;
  const { title, summary, name, seat, player, rival, progress, description } = info;
  if (winner == null) return (
    <DuelDialog variant="paused" ariaLabel="Match paused" title="Paused" onBack={resume}>
      <div className="duelPauseSummary">
        <p>{title} · {venues[venue].name}</p>
        <p>{description}</p>
        <p>{info.showMarkers ? progress : summary + (progress ? " · " + progress : "")}</p>
        <p>{player.name} · {player.pen} vs {rival.name} · {rival.pen}</p>
        <p>Turn · {name(turn)}{online && ` · ${online.seconds}s`}</p>
      </div>
      {online && <p>The online turn clock keeps running.</p>}
      <button data-back className="cta" onClick={resume}>Resume</button>
      <button aria-pressed={!!d.flickHints} onClick={() => edit({ flickHints: !d.flickHints })}>
        Flick hints · {d.flickHints ? "On" : "Off"}
      </button>
      <button onClick={() => edit({ guide: !d.guide })}>
        Aim guide · {d.guide ? "Long" : "Short"}
      </button>
      <button onClick={() => edit({ sound: !d.sound })}>
        <Volume2 /> Sound {d.sound ? "on" : "off"}
      </button>
      {typeof navigator.vibrate === "function" && (
        <button onClick={() => edit({ haptics: d.haptics === false })}>
          Vibration {d.haptics === false ? "off" : "on"}
        </button>
      )}
      <button onClick={quit}>Quit match</button>
    </DuelDialog>
  );

  const result = stats[seat];
  const won = winner === seat;
  const neutral = local || online?.watching;
  const Icon = neutral || won ? Trophy : Swords;
  const versus = state.mode !== 7 && state.mode !== 5;
  const showScore = info.rounds && !online?.reason;
  const rows = versus ? [[player, result], [rival, stats[1-seat]]] : [[player, result]];
  const ids = result.pens ? Object.keys(result.pens) : [state.pieces[seat].id];
  const waiting = online?.rematch?.[seat];
  return (
    <DuelDialog
      variant="afterMatch"
      ariaLabel="Match results"
      articleClass={"resultsPanel " + (neutral || won ? "won" : "lost")}
      title={<><Icon size={32} />{neutral ? name(winner) + " wins" : won ? "Victory" : "Defeat"}</>}
    >
      {!online?.watching && winner === seat && ids.map(id => {
        const streak = d.penStats?.[id]?.streak;
        return streak >= 2 && <strong key={id} className="winRun">★ {models[id].name} · {streak} wins in a row ★</strong>;
      })}
      <div className="resultsMode">{title} · {venues[venue].name}</div>
      {showScore ? (
        <div className="resultsScore">
          <span>{player.name}</span><strong>{info.score.join(" – ")}</strong><span>{rival.name}</span>
        </div>
      ) : <p>{online?.reason || summary}</p>}
      {online && !online.watching && <p>{online.trophies} trophies {online.kind === "Ranked" && `(${online.trophyChange > 0 ? "+" : ""}${online.trophyChange})`}</p>}
      {info.showMarkers && !neutral && <p>{name(winner)} wins</p>}
      <div className="resultsGrid">
        <div><span>Player</span><span>Flicks</span><span>Hits</span><span>Knockouts</span></div>
        {rows.map(([person, data], i) => (
          <div key={i}><span><img src={person.photo} alt=""/>{person.name}</span>
            <b>{data.shots}</b><b>{data.hits}</b><b>{data.outs}</b>
          </div>
        ))}
      </div>
      {state.centreWins?.some(Boolean) && (
        <p>Centre tiebreaks · {player.name} {state.centreWins[seat]} – {state.centreWins[1-seat]} {rival.name}</p>
      )}
      <MatchStats stats={result} />
      <p className="resultsStyle">{result.stylePoints} style points · Peak spin {((result.spin * 30) / Math.PI).toFixed(2)} rev/s</p>
      {children}
      <div className="resultsActions">
      {online?.rematch && <button className="cta" disabled={waiting}
        onClick={() => request("rematch", { match: online.id })}>
        {waiting ? "Waiting for opponent…" : online.rematch[1-seat] ? "Accept rematch" : "Request rematch"}
      </button>}
      {again && <button className="cta" onClick={again}>Rematch</button>}
      {replay && <button onClick={replay}><RotateCcw size={17} /> Replay final shot</button>}
      {menu && <button data-back onClick={menu}>{menuLabel || "Choose mode"}</button>}
      {menu !== quit && <button data-back={!menu || undefined} onClick={quit}>{online?.watching ? "Back to competition" : "Main menu"}</button>}
      </div>
    </DuelDialog>
  );
}
