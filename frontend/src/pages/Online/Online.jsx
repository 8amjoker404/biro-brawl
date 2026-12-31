import { subscribe,connected } from "../../lib/realtime";
import OnlineIntro from "./OnlineIntro";
import { useState, useEffect, useRef } from "react";
import { ArrowLeft } from "lucide-react";
import League from "./League";
import { league } from "../../game/league";
import { penResults } from "../../game/mastery";
import Match from "../Match/Match";
import { connect, send } from "../../lib/session";
export default function Online({ d, edit, api, home, sceneReady, setCinema, reminder }) {
  const [info, set] = useState({}),
    [status, report] = useState("Connecting…"),
    [queue, select] = useState(null);
  const highlight = new URLSearchParams(location.search).get("highlight");
  const [library, browse] = useState(Boolean(highlight));
  useEffect(() => {
    if (Number.isInteger(info.trophies) && info.trophies !== d.trophies)
      edit({ trophies: info.trophies });
  }, [info.trophies, d.trophies, edit]);
  const [intro, setIntro] = useState("auto");
  const showIntro = !highlight && !info.id && !info.queued && !queue && !library &&
    (intro === "replay" || (intro === "auto" && info.introSeen === false));
  function finishIntro(seen) {
    setIntro("closed");
    if (seen && !info.introSeen) void send({ action: "introSeen" }).catch(() => {});
  }
  const pending = useRef(false);
  const revision = useRef(0);
  useEffect(() => {
    if (showIntro) return;
    let alive = true,
      timer;
    let stop;
    function accept(data) {
      if (!alive || pending.current) return;
      set(old => old.id === data.id && data.state && old.state?.serial > data.state.serial ? old : data);
      report("");
      if (!data.id && !data.queued) select(null);
    }
    async function poll() {
      try {
        await connect();
        if (!alive) return;
        stop ??= subscribe("status", accept);
        const version = revision.current;
        const data = await send({ action:"status" });
        if (version===revision.current) accept(data);
      } catch {
        if (alive) report("Connection lost · Reconnecting…");
      }
      if (alive) timer = setTimeout(poll, connected()?5000:700);
    }
    poll();
    function restore() { sessionStorage.biroOpenOnline = "1"; }
    window.addEventListener("pagehide", restore);
    return () => {
      alive = false;
      stop?.();
      clearTimeout(timer);
      window.removeEventListener("pagehide", restore);
    };
  }, [showIntro]);
  async function act(action, extra = {}) {
    if (pending.current) return;
    pending.current = true;
    revision.current++;
    try {
      const r = await send({ action, ...extra });
      set(r);
      report("");
      return r;
    } catch {
      report("Could not reach match server");
      return null;
    } finally {
      revision.current++;
      pending.current = false;
    }
  }
  function join(event) {
    const kind = event.currentTarget.dataset.kind;
    select(kind);
    void act("join", { kind, name:d.name, avatar:d.avatar, pen:d.pen, mods:{[d.pen]:d.mods?.[d.pen]||{}} });
  }
  async function back() {
    if (info.id || info.queued || queue) {
      const result = await act("leave");
      const match = result?.completed;
      if (match) edit({ ...penResults(d, match.state, match.seat, match.id), trophies: match.trophies });
    }
    home();
  }
  if (library && (!info.id || highlight)) return <League {...{ d, edit, api, sceneReady }} initial={highlight}
    back={() => {
      if (highlight) window.history.replaceState(null, "", "/");
      browse(false);
    }} />;
  if (info.id)
    return (
      <Match
        key={info.id}
        {...{ api, sceneReady, d, edit }}
        online={info}
        error={status}
        quit={back}
        request={act}
      />
    );
  if (showIntro) return <OnlineIntro d={d} done={finishIntro} setCinema={setCinema} />;
  return (
    <section className="hub">
      {!queue && !info.queued && !status && reminder}
      <div className="hubBar">
        <button data-back onClick={back} aria-label="Back">
          <ArrowLeft />
        </button>
        Online
      </div>
      <div className="setup">
        <img className="banner" src="/art/1.webp" />
        <h2>{queue || "Online"}</h2>
        <p>{status || league(info.trophies) + " · " + info.trophies + " trophies"}</p>
        {queue || info.queued ? (
          <>
            <p>Waiting for another player…</p>
            <button
              onClick={async () => {
                await act("leave");
                select(null);
              }}
            >
              Cancel search
            </button>
          </>
        ) : (
          ["Ranked", "Casual"].map((kind) => (
            <button
              key={kind}
              disabled={!!status}
              data-kind={kind}
              onClick={join}
            >
              {kind}
              <small>
                {kind === "Ranked"
                  ? "Equipped pen · +10 win / −5 loss"
                  : "Your pen · No trophy changes"}
              </small>
            </button>
          ))
        )}
        {!queue && !info.queued && <button onClick={() => browse(true)}>Leaderboards · History · Live</button>}
        {!queue && !info.queued && <button onClick={() => setIntro("replay")}>Replay story <small>Noise Makers</small></button>}
        <small>
          Public matches can be spectated. Best of three · 90 seconds per turn. Leaving a live duel forfeits it.
          After 8 seconds, a game-controlled Biro player can join if nobody else is available.
        </small>
      </div>
    </section>
  );
}
