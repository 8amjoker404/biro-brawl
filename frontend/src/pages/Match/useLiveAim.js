import { useEffect, useRef, useState } from "react";
import { connected, subscribe } from "../../lib/realtime";
import { send } from "../../lib/session";
import { serverClock } from "../../game/networkClock";
import { guideLine } from "../../game/aim";

// Share table-space inputs only. Each screen projects the hand through its own camera.
export default function useLiveAim({ api, online, state, canPlay, viewing }) {
  const id = online?.id,
    serial = state.serial;
  const local = useRef(null);
  const lastSent = useRef(null);
  const shown = useRef(null);
  const latest = useRef(null);
  const [cue, setCue] = useState(null);
  const active = Boolean(id && !online?.watching);
  const watching = online?.watching;
  function onAim(shot) {
    if (!active || (!canPlay && shot)) return;
    if (!shot && !local.current) return;
    if (!shot || !local.current) {
      lastSent.current = { shot, time: performance.now() };
      void send({ action: "aim", match: id, serial, shot }).catch(() => {});
    }
    local.current = shot;
  }
  useEffect(() => {
    if (!active || !canPlay) return;
    let timer;
    function sample() {
      const shot = local.current;
      const now = performance.now();
      const prev = lastSent.current;
      if (
        shot &&
        (!prev || now - prev.time >= (shot !== prev.shot ? 45 : 500))
      ) {
        lastSent.current = { shot, time: now };
        void send({ action: "aim", match: id, serial, shot }).catch(() => {});
      }
      timer = setTimeout(sample, connected() ? 70 : 220);
    }
    sample();
    return () => {
      clearTimeout(timer);
      local.current = null;
    };
  }, [active, id, serial, canPlay]);

  useEffect(() => {
    if (!id || (watching && watching !== "Live spectator")) return;
    return subscribe(
      "aim",
      (packet) => {
        latest.current = packet;
      },
      id,
    );
  }, [id, watching]);
  const snapshot = online?.aim;
  useEffect(() => {
    if (
      snapshot &&
      (!latest.current ||
        latest.current.id !== id ||
        latest.current.at <= snapshot.at)
    )
      latest.current = snapshot;
  }, [id, snapshot]);
  useEffect(() => {
    if (!viewing) return;
    let timer,
      visible = null,
      previous,
      lastTime = performance.now();
    function draw() {
      const packet = latest.current,
        now = serverClock.now();
      const shot =
        packet?.id === id &&
        packet.serial === serial &&
        now <= packet.until &&
        (!packet.pullAt || now >= packet.pullAt) &&
        packet.shot;
      if (shot && api.current && state.pieces[shot.index]) {
        const dt = performance.now() - lastTime;
        const k = 1 - Math.exp(-dt / 42);
        const power =
          shot.power *
          (packet.pullAt ? Math.min(1, (now - packet.pullAt) / 920) : 1);
        const prev =
          previous?.index === shot.index ? previous : { ...shot, power: 0 };
        const angle = shot.angle - prev.angle;
        previous = {
          ...shot,
          angle: prev.angle + k * Math.atan2(Math.sin(angle), Math.cos(angle)),
          offset: prev.offset + k * (shot.offset - prev.offset),
          power: prev.power + k * (power - prev.power),
        };
        if (!visible) shown.current = { serial, at: performance.now() };
        setCue({ id, serial, hand: guideLine(state, api.current, previous) });
        visible = true;
      } else if (visible !== false) {
        visible = false;
        shown.current = null;
        previous = null;
        setCue(null);
      }
      lastTime = performance.now();
      timer = setTimeout(draw, visible ? 32 : 55);
    }
    timer = setTimeout(draw, 0);
    return () => clearTimeout(timer);
  }, [api, id, serial, viewing, state]);
  return {
    onAim,
    shown,
    remoteCue:
      viewing && cue?.id === id && cue.serial === serial ? cue.hand : null,
  };
}
