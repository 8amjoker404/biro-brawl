import { RotateCcw, Volume2 } from "lucide-react";
import DuelDialog from "../../components/DuelDialog";
import { venues } from "../../data/venues";

export default function MatchDialog({
  state, info, online, local, d, edit, resume, replay, again, menu, quit, children, menuLabel,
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
      <button onClick={() => edit({ guide: !d.guide })}>
        Aim guide · {d.guide ? "Long" : "Short"}
      </button>
      <button onClick={() => edit({ sound: !d.sound })}>
        <Volume2 /> Sound {d.sound ? "on" : "off"}
      </button>
      <button onClick={quit}>Quit match</button>
    </DuelDialog>
  );

  const result = stats[seat];
  return (
    <DuelDialog
      variant="afterMatch"
      ariaLabel="Match results"
      title={local ? name(winner) + " wins" : winner === seat ? "Victory" : "Defeat"}
    >
      <p>{title} · {online?.reason || (info.rounds ? `${player.name} ${info.score.join(" – ")} ${rival.name}` : summary)}</p>
      {online && <p>{summary} · Rating {online.rating}</p>}
      {info.showMarkers && <p>{name(winner)} wins</p>}
      <p>{result.shots} flicks · {result.hits} hits · {result.outs} eliminations</p>
      <small>Style points · {result.stylePoints} · Peak spin {((result.spin * 30) / Math.PI).toFixed(2)} rev/s</small>
      {children}
      {replay && <button onClick={replay}><RotateCcw /> Replay final shot</button>}
      {again && <button className="cta" onClick={again}>Rematch</button>}
      {menu && <button data-back onClick={menu}>{menuLabel || "Choose mode"}</button>}
      {menu !== quit && <button data-back={!menu || undefined} onClick={quit}>Main menu</button>}
    </DuelDialog>
  );
}
