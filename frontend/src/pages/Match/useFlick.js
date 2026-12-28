import { useEffect, useEffectEvent, useRef, useState } from "react";
import { choose, opponentLevel } from "../../game/competition";
import { gripAt, guideLine, pullShot } from "../../game/aim";
import { fixedClock } from "../../game/clock";

export default function useFlick({ api, state, canPlay, thinking, onSelect, sound, onShot }) {
  const pointer = useRef(null);
  const [aim, draw] = useState(null);
  const [preview, show] = useState(null);

  function cancel() {
    pointer.current = null;
    draw(null);
    show(null);
  }

  function grab(e) {
    if (!canPlay || pointer.current || e.button !== 0) return;
    const scene = api.current;
    const grip = gripAt(state, scene, e);
    if (!grip) return;
    scene.hold();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointer.current = grip;
    onSelect(grip.index);
    sound("grip", 1, grip.index);
    draw(guideLine(state, scene, pullShot(scene, grip, e, innerWidth, innerHeight)));
  }

  function drag(e, release) {
    const grip = pointer.current;
    if (grip?.id !== e.pointerId) return;
    if (!canPlay) return cancel();
    const scene = api.current;
    const shot = pullShot(scene, grip, e, innerWidth, innerHeight);
    if (!release) {
      draw({ ...guideLine(state, scene, shot), x: e.clientX, y: e.clientY });
      return;
    }
    cancel();
    if (shot.power >= 0.1) onShot(shot);
  }

  const clear = useEffectEvent(cancel);
  useEffect(() => {
    window.addEventListener("resize", clear);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("resize", clear);
      window.removeEventListener("blur", clear);
    };
  }, []);

  const fire = useEffectEvent(onShot);
  useEffect(() => {
    if (!thinking) return;
    const advance = fixedClock(performance.now());
    // At 60 Hz, pause briefly before showing the pull and holding the aim.
    const pauseTicks = 12, pullTicks = 34, holdTicks = 19;
    let id, shot, wait = 0;
    function tick(now) {
      advance(now, () => { wait++; });
      const aimTicks = wait - pauseTicks;
      if (aimTicks > 0) {
        if (!shot) {
          const compact = matchMedia("(pointer: coarse)").matches || innerWidth < 700;
          shot = choose(state, state.turn, undefined, Math.random, {
            limit: compact ? [2, 3, 4, 5][opponentLevel(state)] : undefined,
            counterChecks: !compact,
          });
        }
        if (aimTicks > pullTicks + holdTicks) {
          show(null);
          fire(shot);
          return;
        }
        show(guideLine(state, api.current, {
          ...shot, power: shot.power * Math.min(1, aimTicks / pullTicks),
        }));
      }
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [thinking, state, api]);

  return {
    cancel,
    cue: canPlay ? aim : thinking ? preview : null,
    aiming: canPlay && aim?.x != null ? aim : null,
    handlers: {
      onPointerDown: grab,
      onPointerMove: (e) => drag(e, false),
      onPointerUp: (e) => drag(e, true),
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
    },
  };
}
