import RivalArt from "../components/RivalArt";
import { useRef, useState, useEffect, useEffectEvent } from "react";
import {
  BookOpenCheck,
  Coins,
  PaintBucket,
  X,
  Star,
  PenTool,
} from "lucide-react";
import { pens } from "../data/catalog";
import { connect, send } from "../lib/session";
import { loadUserAttendance } from "../lib/auth";
import { finishesById, syncRegister } from "../data/register";
import { penSound } from "../lib/audio";
import "./Attendance.css";

function label(r) {
  if (r.coins) return r.coins + " cheese";
  if (r.skin) return r.skin === "lagoon" ? "Lagoon skin" : "Sakura skin";
  if (r.tape) return "Copper grip";
  return r.mystery ? "Mystery pen" : pens[r.pen];
}
function Prize({ reward: r }) {
  if (r.coins) return <Coins className="gold" />;
  if (r.skin) return <PaintBucket fill={finishesById[r.skin]} />;
  if (r.tape)
    return (
      <svg viewBox="0 0 44 44" stroke="#702e17" fill="#ee9148">
        <g transform="rotate(34 22 22)">
          <rect x="12" y="5" width="20" height="34" rx="5" />
          <path
            d="M12 12h20M12 17h20M12 22h20M12 27h20M12 32h20"
            strokeWidth="3"
          />
          <path stroke="#ffd997" strokeWidth="3" d="M18 7v29" />
        </g>
      </svg>
    );
  return <PenTool fill="#ffc053" />;
}
function countdown(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(remainder).padStart(2, "0")}s`;
}
export default function Attendance({ d, save, automatic = false, initial }) {
  const identity = localStorage.biroAuthToken
    ? "account:" + d.ownerId
    : "guest";
  const seenKey = "biroAttendanceSeen:" + identity;
  const [data, set] = useState(() =>
      initial?.resetAt > Date.now() ? initial : null,
    ),
    [tick, setTick] = useState(0),
    [attempt, retry] = useState(0),
    [error, fail] = useState(false),
    [busy, wait] = useState(false),
    [open, show] = useState(false);
  const dialog = useRef(),
    pending = useRef(false);
  async function read(day) {
    if (pending.current) return;
    pending.current = true;
    wait(true);
    fail(false);
    try {
      const token = localStorage.getItem("biroAuthToken");
      let status;
      if (token) {
        status = await loadUserAttendance(token, day != null, day);
      } else {
        await connect();
        status = await send({
          action: day == null ? "attendance" : "claimAttendance",
          day,
        });
      }
      if (!status.calendar) throw Error();
      if (token !== localStorage.getItem("biroAuthToken")) return;
      save((old) => {
        if (!status.wallet) return syncRegister(old, status.grants);
        if (old.walletRevision >= status.wallet.walletRevision) return old;
        return { ...old, ...status.wallet };
      });
      set({ ...status, resetAt: Date.now() + status.refreshIn });
      setTick(0);
      if (status.granted && d.sound) penSound("stamp");
    } catch {
      fail(true);
      retry((n) => n + 1);
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  const check = useEffectEvent(() => read());
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void check();
    };
    const delay = error
      ? 30000
      : data
        ? Math.max(0, data.resetAt - Date.now() + 100)
        : 0;
    const timer = setTimeout(refresh, delay);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [data, error, attempt]);
  useEffect(() => {
    if (
      !automatic ||
      !data ||
      data.claimed ||
      document.hidden ||
      localStorage.getItem(seenKey) === String(data.day)
    )
      return;
    const timer = setTimeout(() => {
      if (
        !document.hidden &&
        Date.now() < data.resetAt &&
        localStorage.getItem(seenKey) !== String(data.day)
      )
        show(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [automatic, data, seenKey]);
  useEffect(() => {
    if (!open) return;
    if (!dialog.current.open) dialog.current.showModal();
    if (data) localStorage.setItem(seenKey, String(data.day));
  }, [open, data, seenKey]);
  useEffect(() => {
    if (!open || !data) return;
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open, data]);
  const remaining = data
    ? Math.max(0, data.resetAt - (tick || data.resetAt - data.refreshIn))
    : 0;
  function dismiss() {
    show(false);
  }
  const due = data && !data.claimed;
  return (
    <>
      {!automatic && (
        <button
          aria-label="Daily attendance"
          className={"rollCall" + (due ? " due" : "")}
          onClick={() => {
            show(true);
            read();
          }}
        >
          <BookOpenCheck />
          <span>Attendance</span>
        </button>
      )}
      {open && (
        <dialog
          ref={dialog}
          className="register"
          aria-label="Daily attendance"
          onCancel={dismiss}
        >
          <div className="sheet">
            <button
              className="shut"
              aria-label="Close attendance"
              onClick={dismiss}
            >
              <X />
            </button>
            <div className="regTitle">
              <RivalArt i={Math.min(d.rank, 9)} />
              <div>
                <strong>BIRO BRAWL &nbsp; / &nbsp; CLASS REGISTER</strong>
                <h2>Daily attendance</h2>
                <div>
                  {d.name} &nbsp; · &nbsp;{" "}
                  {data
                    ? new Date(data.day * 86400000).toLocaleDateString(
                        "en-GB",
                        {
                          timeZone: "UTC",
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        },
                      )
                    : "Roll call"}
                </div>
              </div>
            </div>
            {data && (
              <>
                <div className="regGrid">
                  {data.calendar.map((r, i) => {
                    const taken =
                      i + 1 < data.slot ||
                      (i + 1 === data.slot && data.claimed);
                    return (
                      <div
                        key={i}
                        className={
                          taken ? "signed" : i + 1 === data.slot ? "today" : ""
                        }
                      >
                        <strong>DAY 0{i + 1}</strong>
                        <Prize reward={r} />
                        <b>{label(r)}</b>
                        {taken && (
                          <i
                            key={data.day}
                            className={
                              data.granted && i + 1 === data.slot ? "slam" : ""
                            }
                          >
                            Present
                          </i>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="regNote">
                  <Star size={18} fill="#ffb130" /> Check in 7 days in a row to
                  earn a mystery pen.
                </div>
              </>
            )}
            <div aria-live="polite">
              {error ? (
                <button className="cta" onClick={() => read()}>
                  Reconnect to register
                </button>
              ) : due ? (
                <button
                  className="cta"
                  disabled={busy}
                  onClick={() => read(data.day)}
                >
                  {busy
                    ? "Checking…"
                    : "Claim " + label(data.calendar[data.slot - 1])}
                </button>
              ) : data ? (
                <button className="cta" onClick={dismiss}>
                  Collected · {label(data.calendar[data.slot - 1])} ✓
                </button>
              ) : (
                "Opening register…"
              )}
            </div>
            <footer>
              {data?.claimed
                ? `Next reward in ${countdown(remaining)} · 00:00 UTC`
                : data
                  ? `Claim before reset in ${countdown(remaining)} · Miss a day and restart at Day 1.`
                  : "Resets at 00:00 UTC."}
            </footer>
          </div>
        </dialog>
      )}
    </>
  );
}
