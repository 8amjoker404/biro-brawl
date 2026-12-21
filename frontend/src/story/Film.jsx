import RivalArt from "../components/RivalArt";
import { useState, useEffect, useRef, useEffectEvent } from "react";
import { ChevronsRight } from "lucide-react";
import { rivals } from "../data/catalog";
import { soundtrack } from "./score";
import "./film.css";

export default function Film({ film, api, enabled, done }) {
  const progress = useRef(),
    overlay = useRef();
  const [cue, show] = useState(film.cues[0]);
  const finish = useEffectEvent(done);
  const createAudio = useEffectEvent(() => soundtrack(film, enabled));
  useEffect(() => {
    let frame, previous;
    const track = createAudio();
    const loop = () => {
      const time = track.time();
      if (time >= film.length) {
        finish();
        return;
      }
      const { cue: current, t } = film.at(time);
      overlay.current.style.setProperty("--cue", t);
      if (current !== previous) {
        show(current);
        previous = current;
      }
      progress.current.style.transform = "scaleX(" + time / film.length + ")";
      overlay.current.style.setProperty("--fade", Math.max(0, 1 - time * 1.25));
      overlay.current.style.setProperty(
        "--bar",
        current.shot === "handoff" ? 1 - t : 1,
      );
      api.current.film(film, time);
      frame = requestAnimationFrame(loop);
    };
    const syncVisibility = () => {
      if (document.hidden) void track.pause();
      else void track.play();
    };
    document.addEventListener("visibilitychange", syncVisibility);
    syncVisibility();
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      track.close();
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, [api, film]);
  const speaking = cue.speaker === rivals[film.i];
  return (
    <section ref={overlay} className="lastBell" data-shot={cue.shot}>
      <div className="filmTools">
        <button onClick={done}>
          Skip <ChevronsRight />
        </button>
      </div>
      <div className="filmFrame" key={cue.start}>
        {cue.shot === "hall" && (
          <div className="filmTitle">
            <small>Biro Brawl / Story</small>The Last Bell
          </div>
        )}
        {cue.shot === "logo" && (
          <div className="filmTitle logoReveal">
            <svg viewBox="0 0 90 80">
              <path fill="#fff1db" d="M0 34L90 5 53 53 38 55 65 23Z" />
              <path fill="#ff7128" d="M39 33L62 26 8 79Z" />
            </svg>
            BIRO <em>BRAWL</em>
          </div>
        )}
        {cue.shot === "handoff" && (
          <div className="chapterSlate">{cue.kicker}</div>
        )}
        {speaking && ["arrival", "portrait"].includes(cue.shot) && (
          <div
            style={{
              "--enter": (film.i % 2 ? 65 : -75) + "px",
              "--lean": (film.i - 5) * 2 + "deg",
            }}
          >
            <RivalArt i={film.i} full />
          </div>
        )}
        <div className="filmLine" aria-live="polite">
          {speaking && <RivalArt i={film.i} />}
          <div>
            <small>
              {speaking && cue.shot !== "arrival" && cue.shot !== "portrait"
                ? cue.speaker + "   /   "
                : ""}
              {cue.shot === "handoff" ? "The Last Bell" : cue.kicker}
            </small>
            <div>{cue.text}</div>
          </div>
        </div>
      </div>
      <div className="filmProgress">
        <div ref={progress} />
      </div>
    </section>
  );
}
