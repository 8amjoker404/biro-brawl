import { useEffect, useEffectEvent, useRef, useState } from "react";
import { models } from "../../data/pens";
import { frame, team } from "../../game/competition";
import { playbackRate, shotFocus } from "../../game/playback";
import { fixedClock } from "../../game/clock";
import { introDuration } from "../../scenes/duelCamera";

function sample(frames, step) {
  const index = Math.floor(step);
  const a = frames[index], b = frames[index + 1];
  if (!b) return frames.at(-1);
  const alpha = step - index;
  return a.map((pose, i) => pose.map((value, k) =>
    // Interpolate transforms only. Pen IDs, damage and fall ticks are discrete.
    k < 7 && k !== 5 ? value + (b[i][k] - value) * alpha : value,
  ));
}

export default function useTable({
  api, sceneReady, state, info, top, rotation, skipIntro, paused,
  movie, cursor, onEvent, onRound, onDone,
}) {
  const [phase, setPhase] = useState(skipIntro ? "play" : "far");
  const [painted, setPainted] = useState(false);
  const ready = painted && phase === "play";
  const markers = useRef([]);
  const { near, far, viewSeat } = info;
  const render = useEffectEvent((poses) => {
    if (!movie && state.winner != null) {
      const winner = state.pieces.find((p, i) => !p.out && team(state.mode, i) === state.winner)
        || state.pieces[state.winner];
      api.current.paintMatch([], {
        mode: "victory", player: winner.id, mods: { [winner.id]: winner.mod }, venue: state.venue,
      });
      return;
    }
    api.current.paintMatch(poses, {
      mode: top ? "top" : "desk",
      focus: movie && shotFocus(movie, cursor.current),
      rotation, near, far, seat: viewSeat,
      venue: state.venue,
      firstBlood: state.firstBlood,
      onProject: info.showMarkers && !movie ? (project) => {
        markers.current.forEach((node, i) => {
          if (!node) return;
          const [x, z, angle] = poses[i];
          const length = models[state.pieces[i].id].length / 2;
          const dx = Math.cos(angle) * length, dz = Math.sin(angle) * length;
          const a = project(x + 300 - dx, z + 300 - dz);
          const b = project(x + 300 + dx, z + 300 + dz);
          const below = Math.abs(a.y - b.y) > Math.abs(a.x - b.x) &&
            Math.max(a.y, b.y) < innerHeight - 125;
          const margin = node.offsetWidth / 2 + 4;
          node.style.left = Math.max(margin, Math.min(innerWidth - margin, (a.x + b.x) / 2)) + "px";
          node.style.top = (below ? Math.max(a.y, b.y) : Math.min(a.y, b.y)) + "px";
          node.classList.toggle("below", below);
        });
      } : undefined,
    }, Boolean(movie && cursor.current > 0));
  });
  const dispatch = useEffectEvent(onEvent);
  const round = useEffectEvent(onRound);
  const finish = useEffectEvent(onDone);

  useEffect(() => {
    if (!sceneReady) return;
    const scene = api.current;
    return () => scene?.endMatch();
  }, [sceneReady, api]);

  useEffect(() => {
    if (!sceneReady || !api.current) return;
    render(movie && cursor.current ? sample(movie.frames, cursor.current) : frame(state.pieces));
  }, [api, sceneReady, state, near, far, viewSeat, top, rotation, movie, cursor, ready, paused]);

  useEffect(() => {
    if (!sceneReady || !api.current || painted) return;
    // The first paint builds the selected venue, fitted models and GPU programs.
    // Let it reach the display before starting either the intro or the turn.
    const id = requestAnimationFrame(() => setPainted(true));
    return () => cancelAnimationFrame(id);
  }, [sceneReady, api, painted]);

  useEffect(() => {
    if (!painted || ready || paused || !sceneReady || !api.current) return;
    const scene = api.current;
    let id, start;
    function tick(now) {
      start ??= now;
      const t = matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1 : Math.min(1, (now - start) / introDuration);
      scene.introduce(t);
      setPhase(t === 1 ? "play" : t < 0.34 ? "far" : t < 0.78 ? "near" : "both");
      if (t < 1) id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      scene.introduce(1);
    };
  }, [painted, ready, paused, api, sceneReady]);

  useEffect(() => {
    if (!ready || !movie || paused || !sceneReady) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const advance = fixedClock(performance.now());
    const length = movie.frames.length;
    const intermission = movie.review ? 240 : movie.doubleKnockout ? 120 :
      !movie.replay && movie.state.winner == null && movie.roundWinner != null ? 48 : 0;
    const end = movie.predicted ? length - 1 : length + intermission;
    if (movie.predicted && cursor.current >= end) return;
    let id;
    function tick(now) {
      const playing = cursor.current < length;
      const speed = cursor.current < 45 ? 1 + (movie.catchUp || 0) / 750 : 1;
      const alpha = advance(now, () => {
        const step = cursor.current++;
        for (const event of movie.events) {
          if (event.tick === step) dispatch(event);
        }
        if (cursor.current === length && intermission) round(movie);
        return cursor.current < end;
      }, playbackRate(movie, cursor.current, reduced) * speed);
      if (playing) render(sample(movie.frames, cursor.current + alpha));
      if (cursor.current < end) id = requestAnimationFrame(tick);
      else if (!movie.predicted) finish(movie);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [ready, movie, paused, sceneReady, cursor]);

  return { phase, ready, painted, markers, skip: () => setPhase("play") };
}
