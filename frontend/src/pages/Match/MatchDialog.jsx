import { RotateCcw, Volume2 } from "lucide-react";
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
  const ids = result.pens ? Object.keys(result.pens) : [state.pieces[seat].id];
  const waiting = online?.rematch?.[seat];
  return (
    <DuelDialog
      variant="afterMatch"
      ariaLabel="Match results"
      title={local || online?.watching ? name(winner) + " wins" : winner === seat ? "Victory" : "Defeat"}
    >
      {!online?.watching && winner === seat && ids.map(id => {
        const streak = d.penStats?.[id]?.streak;
        return streak >= 2 && <strong key={id} className="winRun">★ {models[id].name} · {streak} wins in a row ★</strong>;
      })}
      <p>{title} · {online?.reason || (info.rounds ? `${player.name} ${info.score.join(" – ")} ${rival.name}` : summary)}</p>
      {online && !online.watching && <p>{summary} · Rating {online.rating}</p>}
      {info.showMarkers && <p>{name(winner)} wins</p>}
      <p>{player.name} · {result.shots} flicks · {result.hits} hits · {result.outs} eliminations</p>
      {state.mode === 0 && (
        <p>{rival.name} · {stats[1-seat].shots} flicks · {stats[1-seat].hits} hits · {stats[1-seat].outs} eliminations</p>
      )}
      <small>Style points · {result.stylePoints} · Peak spin {((result.spin * 30) / Math.PI).toFixed(2)} rev/s</small>
      <MatchStats stats={result} />
      {children}
      {online?.rematch && <button className="cta" disabled={waiting}
        onClick={() => request("rematch", { match: online.id })}>
        {waiting ? "Waiting for opponent…" : online.rematch[1-seat] ? "Accept rematch" : "Request rematch"}
      </button>}
      {replay && <button onClick={replay}><RotateCcw /> Replay final shot</button>}
      {again && <button className="cta" onClick={again}>Rematch</button>}
      {menu && <button data-back onClick={menu}>{menuLabel || "Choose mode"}</button>}
      {menu !== quit && <button data-back={!menu || undefined} onClick={quit}>{online?.watching ? "Back to competition" : "Main menu"}</button>}
    </DuelDialog>
  );
}
