import { subscribe,connected } from "../../lib/realtime";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { connect, send } from "../../lib/session";
import { playTurn, skipTurn } from "../../game/competition";
import Match from "../Match/Match";

import { league } from "../../game/league";

function Viewer({ data, quit, ...props }) {
  const [current, update] = useState(data.initial || data.state);
  const [next, show] = useState(null);
  useEffect(() => {
    if (!data.moves || current.winner != null) return;
    const id = setTimeout(() => {
      const shot = data.moves[current.serial - data.initial.serial];
      if (shot === undefined) return show({ state: data.final });
      const { state } = shot ? playTurn(current, shot) : skipTurn(current);
      show({ shot, state });
      if (!shot) update(state);
    }, 450);
    return () => clearTimeout(id);
  }, [data, current]);
  const watching = data.highlight
    ? "Final flick"
    : data.moves
      ? "Saved replay"
      : "Live spectator";
  return (
    <Match
      {...props}
      online={{
        ...data,
        seat: 0,
        watching,
        state: data.moves ? current : data.state,
        ...next,
      }}
      quit={quit}
      onPlayed={data.moves ? update : undefined}
    />
  );
}

export default function League({ initial, back, ...props }) {
  const [tab, select] = useState(initial ? "highlight" : "Global");
  const [rows, list] = useState([]);
  const [video, open] = useState(null);
  const [message, report] = useState("");
  const [link, setLink] = useState("");
  const liveId = video && !video.moves ? video.id : null;
  useEffect(() => {
    let active = true,
      timer;
    function accept(result) {
      if (!active) return;
      open(old => old?.id===result.id && (old.state?.serial>result.state?.serial ||
        old.state?.winner!=null) ? old : result);
      report("");
    }
    const stop=liveId ? subscribe("watch",accept,liveId) : null;
    async function load() {
      try {
        await connect();
        const action = liveId
          ? "watch"
          : tab === "Live"
            ? "live"
            : tab === "History"
              ? "history"
              : tab === "highlight"
                ? "highlight"
                : "board";
        const result = await send({
          action,
          friends: tab === "Friends",
          id: liveId,
          share: initial,
        });
        if (!active) return;
        if (result.rows) list(result.rows);
        else accept(result);
        report("");
        if (action === "watch" && result.state.winner == null)
          timer = setTimeout(load, connected()?5000:650);
        if (action==="live") timer=setTimeout(load,3000);
      } catch (e) {
        if (active) {
          report(e.message);
          if (liveId) timer = setTimeout(load, 2000);
        }
      }
    }
    load();
    return () => {
      active = false;
      stop?.();
      clearTimeout(timer);
    };
  }, [tab, liveId, initial]);

  async function choose(action, id) {
    try {
      const result = await send({ action, id });
      if (action !== "share") {
        report("");
        return open(result);
      }
      const url = new URL("/", location.origin);
      url.searchParams.set("highlight", result.share);
      setLink(url.href);
      try {
        await navigator.clipboard.writeText(url.href);
        report("Highlight link copied");
      } catch {
        report("Copy this highlight link");
      }
    } catch (e) {
      report(e.message);
    }
  }
  if (video)
    return (
      <Viewer
        {...props}
        data={video}
        error={message}
        quit={() => (initial ? back() : open(null))}
      />
    );
  return (
    <section className="hub">
      <div className="hubBar">
        <button data-back aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        Leaderboard
      </div>
      <div className="setup leaguePanel">
        <h2>Class standings</h2>
        <div className="leagueTabs">
          {["Global", "Friends", "History", "Live"].map((label) => (
            <button
              key={label}
              aria-pressed={tab === label}
              onClick={() => {
                if (tab === label) return;
                list([]);
                report("");
                setLink("");
                select(label);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === "Friends" && (
          <small>{localStorage.biroAuthToken ? "You and your classmates" : "You and opponents from completed invite matches"}</small>
        )}
        {tab === "Global" && (
          <small>Top 100 by trophies · Bronze to Grandmaster</small>
        )}
        {tab === "History" && (
          <small>
            Last 40 matches · Anyone with the link can watch a shared final
            flick.
          </small>
        )}
        {message && <p role="status">{message}</p>}
        {link && (
          <input
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
            aria-label="Highlight link"
          />
        )}
        {!rows.length && !message && (
          <p>
            {tab === "Live"
              ? "No public matches in progress"
              : "No results yet"}
          </p>
        )}
        {["Global", "Friends"].includes(tab) && (
          <div className="boardLabels"><span>#</span><span>Player</span><span>Trophies</span></div>
        )}
        {rows.map((row, i) => (
          <div className="leagueRow" data-me={row.me} key={row.id || i}>
            {tab === "History" ? (
              <>
                <div>
                  <b>
                    {row.winner === row.seat ? "Win" : "Loss"} ·{" "}
                    {row.names[1 - row.seat]}
                  </b>
                  <small>
                    {row.kind} · {new Date(row.at).toLocaleDateString()}
                  </small>
                </div>
                <button onClick={() => choose("replay", row.id)}>Replay</button>
                <button onClick={() => choose("share", row.id)}>Share</button>
              </>
            ) : tab === "Live" ? (
              <>
                <div>
                  <b>{row.names.join(" vs ")}</b>
                  <small>
                    {row.kind} · {row.score.join(" – ")}
                  </small>
                </div>
                <button onClick={() => choose("watch", row.id)}>Watch</button>
              </>
            ) : (
              <>
                <b>{i + 1}</b>
                <div>
                  {row.name}
                  {row.me ? " · You" : ""}
                  <small>{league(row.trophies)} · {row.wins}W / {row.losses}L</small>
                </div>
                <b>{row.trophies}</b>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
