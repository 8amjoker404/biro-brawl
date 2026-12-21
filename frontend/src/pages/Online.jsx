import { useState, useEffect, useRef } from "react";
import { ArrowLeft } from "lucide-react";
import Arena from "./Arena";
async function send(body) {
  const r = await fetch("/api/play", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, token: localStorage.biroSession }),
    keepalive: body.action === "leave",
  });
  if (!r.ok) throw Error("Match unavailable");
  return r.json();
}
export default function Online({ d, api, home }) {
  const [info, set] = useState({}),
    [status, report] = useState("Connecting…"),
    [queue, select] = useState(null);
  const pending = useRef(false);
  const revision = useRef(0);
  useEffect(() => {
    let alive = true,
      timer;
    async function poll() {
      try {
        if (!localStorage.biroSession) {
          const login = await send({ action: "register" });
          if (!alive) return;
          localStorage.biroSession = login.token;
        }
        const version = revision.current;
        const data = await send({ action: "status" });
        if (alive && version === revision.current && !pending.current) {
          set((old) =>
            old.id === data.id &&
            data.state &&
            old.state?.serial > data.state.serial
              ? old
              : data,
          );
          report("");
          if (!data.id && !data.queued) select(null);
        }
      } catch {
        if (alive) report("Connection lost · Reconnecting…");
      }
      if (alive) timer = setTimeout(poll, 700);
    }
    poll();
    function leave() {
      if (localStorage.biroSession) send({ action: "leave" }).catch(() => {});
    }
    window.addEventListener("pagehide", leave);
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener("pagehide", leave);
    };
  }, []);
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
    void act("join", { kind, name: d.name, pen: d.pen });
  }
  async function back() {
    if (info.id || info.queued || queue) await act("leave");
    home();
  }
  if (info.id)
    return (
      <Arena
        key={info.id}
        api={api}
        d={d}
        online={info}
        error={status}
        quit={back}
        submit={(shot) =>
          act("shoot", { shot, match: info.id, serial: info.state.serial })
        }
      />
    );
  return (
    <section className="hub">
      <div className="hubBar">
        <button data-back onClick={back} aria-label="Back">
          <ArrowLeft />
        </button>
        Online
      </div>
      <div className="setup">
        <img className="banner" src="/art/1.webp" />
        <h2>{queue || "Online"}</h2>
        <p>{status || "Rating · " + info.rating}</p>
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
                  ? "Equal stock pens · Elo rating"
                  : "Your pen · Unrated"}
              </small>
            </button>
          ))
        )}
        <small>
          Best of three · 90 seconds per turn. Leaving a live duel forfeits it.
          Your rating is linked to this browser.
        </small>
      </div>
    </section>
  );
}
