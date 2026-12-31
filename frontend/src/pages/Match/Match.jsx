import useLiveAim from "./useLiveAim";
import { remainingSeconds, serverClock } from "../../game/networkClock";
import { useState, useEffect, useEffectEvent, useRef } from "react";
import RoundReview from "./RoundReview";
import DuelHUD from "../../components/DuelHUD";
import DuelIntro from "../../components/DuelIntro";
import FlickHand from "../../components/FlickHand";
import ShotCue from "../../components/ShotCue";
import { tune } from "../../data/pens";
import { venues } from "../../data/venues";
import { guideLine } from "../../game/aim";
import { penResults } from "../../game/mastery";
import { frame, skipTurn, legal, playTurn, restoreMatch } from "../../game/competition";
import { matchInfo } from "../../game/matchInfo";
import { edgeInfo } from "../../game/physics";
import { penSound } from "../../lib/audio";
import MatchControls from "./MatchControls";
import MatchDialog from "./MatchDialog";
import RuleExtras from "./RuleExtras";
import useFlick from "./useFlick";
import useRivalLines from "./useRivalLines";
import useTable from "./useTable";
import { preparePlanner } from "../../game/rivalPlanner";
import { loadImage, trackAssets } from "../../lib/gameAssets";

export default function Match({
  api, sceneReady, d, edit, options, game, local = false,
  online, request, error, onPlayed,
  checkpoint, onCheckpoint, resumePaused, finish, again, menu, menuLabel, quit, children,
}) {
  const [initial] = useState(() => online ? { state: online.state } : restoreMatch(options, checkpoint));
  const [current, setCurrent] = useState(initial.state);
  const [movie, animate] = useState(initial.movie);
  const practiceShots = useRef(checkpoint?.practiceShots ?? []);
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
  const [impact, burst] = useState(null);
  const [hit, announce] = useState(null);

  const state = movie?.origin || current;
  const preview = options?.preview;
  const info = matchInfo(state, { d, online, local, game, selection, preview, computer: options?.computer });
  const { player, rival, seat, active, name, nameOfPen } = info;
  const over = current.winner != null && !movie;
  const watching = online?.watching;
  const deadline = online?.deadline;
  const [clockNow, tick] = useState(() => serverClock.now());
  useEffect(() => {
    if (!deadline || over) return;
    const timer = setInterval(() => tick(serverClock.now()), 200);
    return () => clearInterval(timer);
  }, [deadline, over]);
  const seconds = deadline ? remainingSeconds(deadline, Math.max(clockNow, online.serverTime || 0)) : online?.seconds;
  const award = useEffectEvent(() => {
    if (!d.countedMatches?.includes(online.id)) edit(penResults(d, current, seat, online.id));
  });
  useEffect(() => {
    if (online?.id && over && !watching) award();
  }, [online?.id, over, watching]);
  const sound = (event, amount, index = movie?.shot.index ?? active) => {
    const pen = state.pieces[index];
    if (d.sound) penSound(event, amount, event !== "win" && event !== "bell" && pen ? tune(pen.id, pen.mod) : undefined);
  };

  function playEvent(event) {
    if (event.type === "flick") {
      release(guideLine(state, api.current, movie.shot));
      sound("flick", 0.3 + 0.7 * movie.shot.power);
    } else if (event.type === "clash" || event.type === "floor") {
      sound(event.type, event.strength, event.index);
    } else if (event.type === "near") {
      announce({ title: "JUST SAFE!", detail: nameOfPen(event.index) + " held the edge", id: "near-" + event.tick });
    } else if (event.type === "hit") {
      if (!watching && !movie.replay && d.haptics !== false && event.speed >= 2)
        navigator.vibrate?.(Math.min(38, Math.round(event.speed * 3)));
      if (event.speed >= 2 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const { x, y } = api.current.project(event.contact.x, event.contact.y);
        burst({ x, y, tick: event.tick, strength: Math.min(1.4, 0.5 + event.speed / 12) });
      }
      const title = event.speed > 5.6 ? "SMASH!" : event.style === "glancing" ? "GLANCING HIT" : "DIRECT HIT";
      announce({
        title, id: `hit-${event.tick}-${event.target}`,
        detail: `${event.zone.toUpperCase()} · ${nameOfPen(event.attacker)} hit ${nameOfPen(event.target)}`,
      });
      if (!movie.replay) rivalQuip(state.turn ? "aiHit" : "playerHit");
    } else if (event.type === "out") {
      if (event.part) {
        const target = movie.frames[event.tick]?.[event.index];
        if (target) {
          const { x, y } = api.current.project(target[0] + 300, target[1] + 300);
          burst({ x, y, ink: true, tick: event.tick, strength: 1.35 });
        }
      }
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
    if (out.doubleKnockout) return "Draw · Both pens fell · No point";
    if (out.centreTiebreak) return name(out.roundWinner) + " wins · Closest to centre";
    return name(out.roundWinner) + " wins the round";
  }
  function done(out) {
    burst(null);
    animate(null);
    say("");
    if (out.replay) return;
    if (preview && state.turn === 0) return menu();
    setCurrent(out.state);
    if(game?.mode==="Practice")practiceShots.current.push(out.shot);
    onPlayed?.(out.state);
    if (out.state.winner != null) {
      remember({ ...out, origin: state });
      sound("win");
      if (!online && !preview) edit(penResults(d, out.state, seat));
      finish?.(out.state.score, out.state, practiceShots.current);
    }
  }
  const networked = Boolean(online);
  const [assets, setAssets] = useState({ loaded: 0, total: 0, ready: false });
  useEffect(() => {
    const jobs = [];
    if (!networked && !local && initial.state.mode !== 7 && !preview) jobs.push(preparePlanner());
    if (d.photo && !networked) jobs.push(loadImage(d.photo));
    return trackAssets(jobs, setAssets);
  }, [initial, local, networked, preview, d.photo]);

  const { phase, ready, painted, markers, skip } = useTable({
    api, sceneReady: sceneReady && assets.ready, state, info, top, rotation, paused, movie, cursor,
    skipIntro: Boolean(watching || online?.previous || options?.rematch || game?.rematch || checkpoint || game?.mode === "Ladder" || current.winner != null),
    onEvent: playEvent,
    onRound: (out) => {
      say(roundMessage(out));
      if (out.review) sound("bell");
      else if (!out.doubleKnockout) sound("win");
    },
    onDone: done,
  });

  const synced = !online || (online.state.serial === state.serial && online.state.winner == null);
  const idle = sceneReady && ready && !paused && !over && !movie && !pending && synced;
  const canPlay = !watching && idle && (local || state.turn === seat);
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
    if (d.flickHints && !online && !local && !d.flickLesson && canPlay) edit({ flickLesson: true });
    if (!online) return begin({ ...playTurn(state, shot), origin: state });
    wait(true);
    try {
      const reply = request("shoot", { shot, match: online.id, serial: state.serial });
      const prediction = legal(state, shot) && { ...playTurn(state, shot), origin: state };
      if (prediction) begin({ ...prediction, predicted: true });
      const result = await reply;
      if (prediction && result?.id === online.id && result.state?.serial === state.serial + 1 &&
          ["index", "power", "angle", "offset"].every(k => result.shot?.[k] === shot[k])) {
        // Keep the cursor in motion. Only the acknowledged state can finish the turn.
        animate({ ...prediction, state: result.state });
      } else {
        animate(null);
        burst(null);
        announce(null);
        release(null);
      }
    } finally {
      wait(false);
    }
  }
  const [lead,setLead]=useState(null);
  const {onAim,shown,remoteCue}=useLiveAim({api,online,state,canPlay,
    viewing:Boolean(online && (!watching || watching==="Live spectator") && idle && (watching || state.turn!==seat))});
  const { cue, aiming, handlers, cancel } = useFlick({
    onAim,
    api, state, canPlay, thinking, onSelect: select, sound, onShot: fire,
  });
  // Playback is identical for either seat. Only the server may commit an online turn.
  const sync = useEffectEvent(() => {
    cancel();
    const { state: next, shot } = online;
    if (next.winner != null) pause(false);
    if (next.serial === current.serial + 1 && shot && !shot.timeout && legal(current, shot)) {
      const lag = online.shotAt ? serverClock.now() - online.shotAt : 0;
      const catchUp = Math.min(250, Math.max(0, lag - 50));
      begin({ ...playTurn(current, shot), origin: current, state: next, catchUp });
    } else if (next.serial === current.serial + 1 && shot?.timeout && current.moves + 1 === current.moveLimit && current.mode === 0) {
      begin({ ...skipTurn(current), origin: current, state: next, shot, frames: [frame(current.pieces)], events: [] });
    } else {
      setCurrent(next);
    }
  });
  useEffect(() => {
    if (!online || !ready || !sceneReady || movie || over || synced ||
        online.state.serial < current.serial || (paused && online.state.winner == null)) return;
    // A fast release can beat the first preview, especially on HTTP polling.
    const {shot}=online;
    const remote=(watching==="Live spectator" || (!watching && current.turn!==seat));
    const now=performance.now();
    const start=shown.current?.serial===current.serial ? shown.current.at : now;
    const until=remote && online.state.serial===current.serial+1 && shot && !shot.timeout && legal(current,shot)
      ? start+280 : 0;
    let frameId;
    function advance(time){
      if(time<until && api.current){
        const power=shot.power*Math.max(0,1-(until-time)/280);
        setLead({serial:current.serial,hand:guideLine(current,api.current,{...shot,power})});
        frameId=requestAnimationFrame(advance);
      }else{
        setLead(null);
        sync();
      }
    }
    frameId=requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frameId);
  }, [online, ready, sceneReady, movie, over, synced, paused, current, watching,seat,api,shown]);
  const hand=remoteCue || (!paused && !movie && !synced && lead?.serial===state.serial && lead.hand);

  useEffect(() => {
    if (!onCheckpoint || !ready || over || movie?.shot.power === 0) return;
    const save = () => onCheckpoint({ state, practiceShots:practiceShots.current, shot: movie?.shot, cursor: Math.min(cursor.current, (movie?.frames.length ?? 1) - 1) });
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
  const classic = state.mode === 0 && state.moveLimit != null && !preview;
  const roundNumber = state.score[0] + state.score[1] + 1;
  const remaining = state.moveLimit - state.moves - Number(Boolean(movie));
  const tutorial = !online && !local && !d.flickLesson && canPlay;
  const prompt = error || message || watching || (movie?.replay ? "Instant replay" : movie ? ""
    : pending ? "Sending flick…"
    : !d.flickHints ? ""
    : tutorial ? !cue ? "Your flick · 1/3 Grab the middle"
      : cue.power < 0.1 ? "2 / 3 · Pull away from your target"
      : "3 / 3 · Release to flick or slide back to cancel"
    : canPlay && cue ? cue.power < 0.1 ? "Release to cancel" : "Return to the pen to cancel"
    : canPlay ? (local ? name(state.turn) + "’s flick" : "Your flick") + " · Pull back and release"
    : name(state.turn) + " is lining up…");

  return (
    <section
      className={ready ? "match" : "match introducing"}
      aria-label={info.title}
      data-classic={classic}
      data-first-blood={state.firstBlood}
      data-edge-available={Boolean(edge?.available)}
      data-edge-support={edge?.support}
      data-edge-danger={edge?.danger}
    >
      {!painted ? (
        <div className="game-loader match-prep" role="status">
          <div className="loader-content">
            <div className="loader-kicker"><span className="loader-live-dot" />{info.title}</div>
            <div className="loader-title">{venues[state.venue].name}</div>
            <div className="loader-track"><span style={{ width: (100 * assets.loaded / (assets.total + 1)) + "%" }} /></div>
            <p className="loader-status">{assets.ready ? "Preparing desk and pens" : "Loading match data"}</p>
          </div>
        </div>
      ) : !ready && (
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
        {impact && (
          <span key={impact.tick} className={impact.ink ? "impactBurst spilledInk" : "impactBurst"} aria-hidden="true"
            style={{ left: impact.x, top: impact.y, "--strength": impact.strength }}
            onAnimationEnd={() => burst(null)}>
            {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ rotate: i * 36 + "deg" }} />)}
          </span>
        )}
        {releaseCue && (
          <div className="followThrough" onAnimationEnd={() => release(null)}>
            <FlickHand cue={releaseCue} guide={false} />
          </div>
        )}
        {hand && <div data-remote-hand><FlickHand cue={hand} guide={false}/></div>}
        {cue && <ShotCue cue={cue} guide={d.guide} power={cue.power} aim={aiming} />}
      </div>
      {ready && !over && (
        <>
          <DuelHUD
            player={player} rival={rival} turn={state.turn === seat ? 0 : 1}
            score={message ? [movie.state.score[seat], movie.state.score[1 - seat]] : info.score}
            rounds={info.rounds}
          />
          {classic && (
            <div className="duelCount" data-urgent={remaining <= 3} role="status">
              <span>Round {roundNumber}</span>
              <small>{remaining ? "Bell rings in…" : "Bell rings!"}</small>
              <div key={remaining}>{remaining} <span>{remaining === 1 ? "flick" : "flicks"}</span></div>
              <i style={{ transform: `scaleX(${remaining / state.moveLimit})` }} />
            </div>
          )}
          {classic && state.moves === 0 && !movie && (
            <div key={state.serial} className="roundSplash" aria-hidden="true" data-hidden={paused || !!hand || canPlay && !!cue}>
              <strong>Round {roundNumber}</strong>
              <span>Closest to centre wins after {state.moveLimit} flicks</span>
            </div>
          )}
          {!movie && !paused && <RuleExtras state={state} info={info} markers={markers} onPick={select} canPick={canPlay} />}
          {message && movie.review && !paused && <RoundReview movie={movie} name={name} />}
          {hit && !message && (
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
          {online && !watching && !prompt && !movie && (
            <strong className="matchPrompt turnClock" data-clock-low={seconds <= 10}>
              {seconds}s
              {timeout && <small>{name(online.shot.player)} ran out of time · turn passed</small>}
            </strong>
          )}
          {prompt && !movie?.review && (
            <strong className="matchPrompt" data-clock-low={Boolean(online && seconds <= 10)}>
              {prompt}{online && seconds != null && !error && ` · ${seconds}s`}
              {timeout && !movie && <small>{name(online.shot.player)} ran out of time · turn passed</small>}
              {d.flickHints && !classic && !movie && info.progress && <small>{info.progress}</small>}
            </strong>
          )}
          {d.flickHints && edge?.available && edge.danger > 0.08 && (
            <small className="edgeHint">EDGE MOVE · {edge.supportPercent}% supported · Drag toward desk centre, then release</small>
          )}
          {watching && <button data-back className="stopWatching" onClick={quit}>Exit viewer</button>}
          {!watching && !paused && (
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
          {...{ state, info, online, local, d, edit, request, again, menu, menuLabel, quit }}
          resume={() => pause(false)}
          replay={last && (() => begin({ ...last, replay: true }))}
        >{children}</MatchDialog>
      )}
    </section>
  );
}
