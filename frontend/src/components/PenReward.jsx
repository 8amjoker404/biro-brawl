import { useEffect, useState } from "react";
import { pens, face } from "../data/catalog";
import { penSound } from "../lib/audio";
import "./PenReward.css";

export default function PenReward({ api, game, sound, count, onDone }) {
  const [landed, settle] = useState(false);
  useEffect(() => {
    const scene = api.current;
    let start,
      frame,
      played = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function tick(now) {
      start ??= now;
      const t = reduced.matches ? 1 : Math.min(1, (now - start) / 2850);
      scene.reward(t);
      if (t >= 0.91 && !played) {
        played = true;
        settle(true);
        if (sound) penSound("clash", 0.64);
      }
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [api, sound]);
  return (
    <section className="penReward" aria-live="polite">
      <header>
        <img src={face(game.portrait)} alt="" />
        Victory over {game.opponent}
      </header>
      <div key={String(landed)}>
        <span>
          {!landed
            ? "You won " + game.opponent + "’s pen"
            : game.hadPen
              ? "Already in My pens"
              : "Added to My pens"}
        </span>
        <h2>{pens[game.reward]}</h2>
        <small>{count} pens collected · +50 coins</small>
      </div>
      <button className="cta" onClick={onDone}>
        {landed ? "Continue" : "Skip animation"}
      </button>
    </section>
  );
}
