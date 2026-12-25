import { useState, useEffect, useEffectEvent, useRef } from "react";
import DuelHUD from "../../components/DuelHUD";
import DuelIntro from "../../components/DuelIntro";
import FlickHand from "../../components/FlickHand";
import ShotCue from "../../components/ShotCue";
import { tune } from "../../data/pens";
import { venues } from "../../data/venues";
import { guideLine } from "../../game/aim";
import { legal, playTurn, restoreMatch } from "../../game/competition";
import { matchInfo } from "../../game/matchInfo";
import { edgeInfo } from "../../game/physics";
import { penSound } from "../../lib/audio";
import MatchControls from "./MatchControls";
import MatchDialog from "./MatchDialog";
import RuleExtras from "./RuleExtras";
import useFlick from "./useFlick";
import useRivalLines from "./useRivalLines";
import useTable from "./useTable";

export default function Match({
  api, sceneReady, d, edit, options, game, local = false,
  online, request, error,
  checkpoint, onCheckpoint, resumePaused, finish, again, menu, menuLabel, quit, children,
}) {
  const [initial] = useState(() => online ? { state: online.state } : restoreMatch(options, checkpoint));
  const [current, setCurrent] = useState(initial.state);
  const [movie, animate] = useState(initial.movie);
  const cursor = useRef(initial.cursor ?? 0);
  const [last, remember] = useState(null);
  const [message, say] = useState("");
  const [paused, pause] = useState(Boolean(resumePaused));
  const [top, setTop] = useState(false);
  const [rotation, rotate] = useState(0);
  const [selection, select] = useState(0);
  const [pending, wait] = useState(false);
  const [reaction, react] = useState(null);
  const [releaseCue, release] = useState(null);
  const [hit, announce] = useState(null);

  const state = movie?.origin || current;
  const preview = options?.preview;
  const info = matchInfo(state, { d, online, local, game, selection, preview });
  const { player, rival, seat, active, name, nameOfPen } = info;
  const over = current.winner != null && !movie;
  const sound = (event, amount) => {
    if (d.sound) penSound(event, amount);
  };

  function playEvent(event) {
    if (event.type === "flick") {
      release(guideLine(state, api.current, movie.shot));
      sound("flick", 0.3 + 0.7 * movie.shot.power);
    } else if (event.type === "clash" || event.type === "floor") {
      sound(event.type, event.strength);
    } else if (event.type === "hit") {
      const title = event.speed > 5.6 ? "SMASH!" : event.style === "glancing" ? "GLANCING HIT" : "DIRECT HIT";
      announce({
        title, id: `hit-${event.tick}-${event.target}`,
        detail: `${event.zone.toUpperCase()} · ${nameOfPen(event.attacker)} hit ${nameOfPen(event.target)}`,
      });
      if (!movie.replay) rivalQuip(state.turn ? "aiHit" : "playerHit");
    } else if (event.type === "out") {
      announce({
        title: event.part ? "INK LEAK!" : "KNOCKOUT!",
        detail: event.part
          ? `${nameOfPen(event.index)} · ${event.part} cracked`
          : `${nameOfPen(event.index)} lost ${tune(state.pieces[event.index].id).name}`,
        knockout: true, id: `out-${event.tick}-${event.index}`,
      });
      if (!movie.replay && movie.roundWinner != null)
        rivalQuip(movie.roundWinner ? "aiWin" : "playerWin");
    }
  }
  function roundMessage(out) {
    if (out.doubleKnockout) return "Double knockout · Replay";
    return name(out.roundWinner) + " wins the round";
  }
  function done(out) {
    animate(null);
    say("");
    if (out.replay) return;
    if (preview && state.turn === 0) return menu();
    setCurrent(out.state);
    if (out.state.winner != null) {
      remember({ ...out, origin: state });
      sound("win");
      finish?.(out.state.score, out.state);
    }
  }
  const { phase, ready, markers, skip } = useTable({
    api, sceneReady, state, info, top, rotation, paused, movie, cursor,
    skipIntro: Boolean(checkpoint || game?.mode === "Ladder" || current.winner != null),
    onEvent: playEvent,
    onRound: (out) => {
      say(roundMessage(out));
      if (!out.doubleKnockout) sound("win");
    },
    onDone: done,
  });

  const synced = !online || (online.state.serial === state.serial && online.state.winner == null);
  const idle = sceneReady && ready && !paused && !over && !movie && !pending && synced;
  const canPlay = idle && (local || state.turn === seat);
  const thinking = idle && !local && !online && state.turn !== seat;
  const { rivalLine, rivalQuip } = useRivalLines({
    rank: state.storyRank, matchMode: !local && game?.mode, playerReaction: reaction, hitCallout: hit, thinking,
  });

  function begin(out) {
    cursor.current = 0;
    announce(null);
    animate(out);
  }
  async function fire(shot) {
    if (!online) return begin({ ...playTurn(state, shot), origin: state });
    wait(true);
    try {
      await request("shoot", { shot, match: online.id, serial: state.serial });
    } finally {
      wait(false);
    }
  }
  const { cue, aiming, handlers, cancel } = useFlick({
    api, state, canPlay, thinking, onSelect: select, sound, onShot: fire,
  });
  // Playback is identical for either seat. Only the server may commit an online turn.
  const sync = useEffectEvent(() => {
    cancel();
    const { state: next, shot } = online;
    if (next.winner != null) pause(false);
    if (next.serial === current.serial + 1 && shot && !shot.timeout && legal(current, shot)) {
      begin({ ...playTurn(current, shot), origin: current, state: next });
    } else {
      setCurrent(next);
    }
  });
  useEffect(() => {
    if (!online || !ready || !sceneReady || movie || over || synced ||
        online.state.serial < current.serial || (paused && online.state.winner == null)) return;
    const id = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(id);
  }, [online, ready, sceneReady, movie, over, synced, paused, current.serial]);

  useEffect(() => {
    if (!onCheckpoint || !ready || over || movie?.shot.power === 0) return;
    const save = () => onCheckpoint({ state, shot: movie?.shot, cursor: cursor.current });
    save();
    if (!movie || paused) return;
    const timer = setInterval(save, 350);
    return () => clearInterval(timer);
  }, [onCheckpoint, ready, state, over, movie, paused]);
  useEffect(() => {
    if (!reaction) return;
    const id = setTimeout(() => react(null), 2400);
    return () => clearTimeout(id);
  }, [reaction]);
  useEffect(() => {
    if (!hit) return;
    const id = setTimeout(() => announce(null), 1450);
    return () => clearTimeout(id);
  }, [hit]);

  const piece = state.pieces[active];
  const edge = canPlay && piece && edgeInfo({ ...piece, spec: tune(piece.id, piece.mod) });
  const remote = online?.reactions?.[1 - seat];
  const timeout = online?.shot?.timeout && online.shot.serial === state.serial;
  const prompt = error || message || (movie?.replay ? "Instant replay" : movie ? ""
    : pending ? "Sending flick…"
    : canPlay && cue ? cue.power < 0.1 ? "Release to cancel" : "Return to the pen to cancel"
    : canPlay ? (local ? name(state.turn) + "’s flick" : "Your flick") + " · Pull back and release"
    : name(state.turn) + " is lining up…");

  return (
    <section
      className={ready ? "match" : "match introducing"}
      aria-label={info.title}
      data-first-blood={state.firstBlood}
      data-edge-available={Boolean(edge?.available)}
      data-edge-support={edge?.support}
      data-edge-danger={edge?.danger}
    >
      {!ready && (
        <DuelIntro
          phase={phase}
          farName={rival.name}
          farPen={rival.pen}
          nearName={player.name}
          nearPen={player.pen}
          venue={venues[state.venue].name}
          modeLabel={info.title}
          modeDetail={info.description}
          onSkip={skip}
        />
      )}
      <div className="desk" {...handlers}>
        {releaseCue && (
          <div className="followThrough" onAnimationEnd={() => release(null)}>
            <FlickHand cue={releaseCue} guide={false} />
          </div>
        )}
        {cue && <ShotCue cue={cue} guide={d.guide} power={cue.power} aim={aiming} />}
      </div>
      {ready && !over && (
        <>
          <DuelHUD
            player={player} rival={rival} turn={state.turn === seat ? 0 : 1}
            score={message ? [movie.state.score[seat], movie.state.score[1 - seat]] : info.score}
            rounds={info.rounds}
          />
          {!movie && !paused && <RuleExtras state={state} info={info} markers={markers} onPick={select} canPick={canPlay} />}
          {hit && (
            <div key={hit.id} className={`matchHitCallout${hit.knockout ? " knockout" : ""}`}>
              <b>{hit.title}</b><span>{hit.detail}</span>
            </div>
          )}
          {rivalLine && !paused && !hit && (
            <div key={rivalLine.id} className="rivalBubble"><b>{rival.name}</b><span>{rivalLine.text}</span></div>
          )}
          {reaction && (reaction.text
            ? <div className="playerBubble"><b>{name(info.viewSeat)}</b><span>{reaction.text}</span></div>
            : <div className="emoji">{reaction.emoji}</div>)}
          {remote && (
            <div key={remote.at} className="rivalBubble remoteReaction" aria-label={rival.name + " reacted"}>
              <b>{rival.name}</b><span>{remote.text || remote.emoji}</span>
            </div>
          )}
          {prompt && (
            <strong className="matchPrompt" data-clock-low={Boolean(online && online.seconds <= 10)}>
              {prompt}{online && !error && ` · ${online.seconds}s`}
              {timeout && !movie && <small>{name(online.shot.player)} ran out of time · turn passed</small>}
              {!movie && info.progress && <small>{info.progress}</small>}
            </strong>
          )}
          {edge?.available && edge.danger > 0.08 && (
            <small className="edgeHint">EDGE MOVE · {edge.supportPercent}% supported · Drag toward desk centre, then release</small>
          )}
          {!paused && (
            <MatchControls
              top={top}
              pause={() => { cancel(); pause(true); }}
              toggleView={() => { cancel(); setTop(!top); }}
              rotate={() => { cancel(); setTop(true); rotate((rotation + 90) % 360); }}
              react={(value) => {
                react(value);
                if (online) request("react", { ...value, match: online.id });
              }}
            />
          )}
        </>
      )}
      {(paused || over) && (
        <MatchDialog
          {...{ state, info, online, local, d, edit, again, menu, menuLabel, quit }}
          resume={() => pause(false)}
          replay={last && (() => begin({ ...last, replay: true }))}
        >{children}</MatchDialog>
      )}
    </section>
  );
}
