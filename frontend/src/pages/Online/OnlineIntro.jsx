import { useEffect, useRef, useState } from "react";
import { ChevronsRight, Volume2, VolumeX } from "lucide-react";
import { penSound } from "../../lib/audio";
import "./OnlineIntro.css";

export default function OnlineIntro({ d, done, setCinema }) {
  const reel = useRef(null);
  const [muted, mute] = useState(!d.sound);
  const [blocked, block] = useState(false);
  const [ending, end] = useState(false);
  useEffect(() => {
    const film = reel.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setCinema(true);
    let active = true, frame;
    async function play() {
      if (document.hidden) return;
      try {
        await film.play();
      } catch (error) {
        if (!active || error.name === "AbortError") return;
        film.muted = true;
        mute(true);
        try { await film.play(); } catch { if (active) block(true); }
      }
    }
    function sync() {
      if (document.hidden) film.pause();
      else void play();
    }
    // Push in on the opening stare, the first flick and the last collision.
    function camera() {
      const t = film.currentTime;
      const push = (start,length) => t < start || t > start+length ? 0 :
        Math.sin(Math.PI*(t-start)/length) ** 2;
      film.style.transform = "scale(" + (1 + .07*push(0,4) + .09*push(9.9,3.6) + .10*push(57,5.3)) + ")";
      frame = requestAnimationFrame(camera);
    }
    if (!reduced) camera();
    sync();
    document.addEventListener("visibilitychange",sync);
    return () => {
      active = false;
      film.pause();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange",sync);
      setCinema(false);
    };
  }, [setCinema]);
  return (
    <section className="onlineStory" aria-label="Online story" data-ending={ending}>
      <div className="chalkTitle" aria-hidden="true">
        <span>Break time</span>
        <b>Noise Makers</b>
        <svg viewBox="0 0 236 14"><path d="M3 11Q96 -2 233 5Q145 4 51 12" /></svg>
      </div>
      <div className="storyFrame">
        <video ref={reel} src="/story/online-opening.mp4" playsInline muted={muted}
          disablePictureInPicture disableRemotePlayback
          onTimeUpdate={event => end(event.currentTarget.currentTime >= 70.8)}
          onPlaying={() => block(false)} onError={() => done(false)}
          onEnded={() => { if (d.sound) penSound("bell"); done(true); }} />
      </div>
      <svg className="chalkPlay" viewBox="0 0 340 114" aria-hidden="true">
        <g transform="translate(12 63) rotate(-14)">
          <path d="M0 6 17 0H134V12H17L0 6ZM17 1V11M110 1V11M116 1V11M134 3H140V9H134M122 0V-6H85"/>
          <path d="M26 4H101" opacity=".45" />
        </g>
        <path d="M71 88Q149 63 199 65T294 28" strokeDasharray="5 7"/>
        <path d="m279 27 17-2 -3 16M154 13l12 12m-12 0 12-12M227 83l12 12m-12 0 12-12" />
        <g className="chalkShot" transform="translate(201 14) rotate(23)">
          <path d="M0 6 17 0H134V12H17L0 6ZM17 1V11M110 1V11M116 1V11M134 3H140V9H134M122 0V-6H85" />
          <path d="M26 4H101" opacity=".45" />
        </g>
      </svg>
      <div className="storyRibbon"><b>BIRO <i>BRAWL</i></b><span>Online</span></div>
      <div className="storyTools">
        <button aria-label={muted ? "Turn sound on" : "Mute"} onClick={() => mute(!muted)}>
          {muted ? <VolumeX size={18}/> : <Volume2 size={18}/>}
        </button>
        <button data-back onClick={() => done(true)}>Skip <ChevronsRight size={18}/></button>
      </div>
      {blocked && <button className="storyStart" onClick={() => reel.current.play().catch(() => done(false))}>Start story</button>}
      {ending && <div className="storyHandoff">
        <span>Next at the desk</span><strong>{d.name === "Guest" ? "Your turn" : d.name}</strong>
      </div>}
    </section>
  );
}
