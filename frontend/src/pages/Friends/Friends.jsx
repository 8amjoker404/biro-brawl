import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, Link2, Share2, Users } from "lucide-react";
import Arena from "../Arena/Arena";
import { connect, send } from "../../lib/session";
import CrackTable from "../../components/CrackTable";
import "./Friends.css";

const rules = [
  { id: "straight", title: "Straight fight", text: "One pen each. Win two rounds and it’s yours.", image: "/art/1.webp" },
  { id: "extreme", title: "Extreme rules", text: "Faster, heavier, and built for wild shots.", image: "/art/2.webp" },
  { id: "squad", title: "Squad battle", text: "Three pens each. Your next pen steps in after a loss.", image: "/art/3.webp" },
  { id: "firstblood", title: "First blood", text: "Find the weak section, work the cage rim, and bank off the nails.", image: "/art/4.webp" },
];

export default function Friends({ d, api, sceneReady, onBack, onSameScreen, onModeChange }) {
  const initial = new URLSearchParams(window.location.search);
  const joinCode = initial.get("join")?.toUpperCase() || "";
  const [step, setStep] = useState(joinCode ? "joining" : "choose");
  const [rule, setRule] = useState(initial.get("r") || "straight");
  const [invitation, setInvitation] = useState(null);
  const [info, setInfo] = useState(null);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [pendingAction, setPendingAction] = useState(false);
  const pending = useRef(false);
  const invitationCode = invitation?.code || info?.inviteCode;

  useEffect(() => {
    if (!joinCode) return;
    let active = true;
    (async () => {
      try {
        await connect();
        const match = await send({
          action: "joinInvite",
          code: joinCode,
          name: d.name,
          pen: d.pen,
          mods: d.mods[d.pen] || {},
        });
        if (!active) return;
        if (match.id) {
          setInfo(match);
          setStep("match");
        } else if (match.invitation) {
          setInvitation(match.invitation);
          setStep("waiting");
        }
      } catch (error) {
        if (active) {
          setMessage(error.message || "That invite could not be opened.");
          setStep("invalid");
        }
      }
    })();
    return () => { active = false; };
  }, [joinCode, d.name, d.pen, d.mods]);

  useEffect(() => {
    if (step !== "waiting" || !invitationCode) return;
    let active = true;
    let timer;
    const poll = async () => {
      try {
        const status = await send({ action: "status" });
        if (!active) return;
        if (status.id) {
          setInfo(status);
          if (step === "waiting") setStep("match");
        } else if (step === "waiting" && status.invitation) {
          setInvitation(status.invitation);
        }
        setMessage("");
      } catch {
        if (active) setMessage("Connection lost · trying again…");
      }
      if (active) timer = setTimeout(poll, 900);
    };
    timer = setTimeout(poll, 500);
    return () => { active = false; clearTimeout(timer); };
  }, [step, invitationCode]);

  const activeMatchId = info?.id;
  useEffect(() => {
    if (step !== "match" || !activeMatchId) return;
    let active = true;
    let timer;
    const pollMatch = async () => {
      try {
        const status = await send({ action: "status" });
        if (!active) return;
        if (status.id === activeMatchId) setInfo(status);
      } catch {
        if (active) setMessage("Connection lost · reconnecting…");
      }
      if (active) timer = setTimeout(pollMatch, 700);
    };
    timer = setTimeout(pollMatch, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [step, activeMatchId]);

  async function createInvite() {
    if (pending.current) return;
    pending.current = true;
    setPendingAction(true);
    setMessage("");
    try {
      await connect();
      const result = await send({
        action: "createInvite",
        rule,
        name: d.name,
        pen: d.pen,
        venue: d.venue,
        mods: d.mods[d.pen] || {},
      });
      setInvitation(result.invitation);
      setStep("waiting");
    } catch (error) {
      setMessage(error.message || "Could not create an invite. Check the server and try again.");
    } finally {
      pending.current = false;
      setPendingAction(false);
    }
  }

  const inviteUrl = invitation
    ? (() => {
        const url = new URL("/", window.location.origin);
        url.searchParams.set("join", invitation.code);
        url.searchParams.set("r", invitation.rule);
        return url.toString();
      })()
    : "";

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setMessage("Copy was blocked by the browser. Select the link and copy it.");
    }
  }

  async function shareLink() {
    if (navigator.share) {
      try { await navigator.share({ title: "Play Biro Brawl with me", url: inviteUrl }); }
      catch (error) { if (error.name !== "AbortError") setMessage("Could not open sharing."); }
    } else {
      await copyLink();
    }
  }

  async function leave() {
    if (invitation || info) {
      try { await send({ action: "leave" }); } catch { /* The server may already have expired the room. */ }
    }
    onBack();
  }

  async function act(action, extra = {}) {
    if (pending.current) return null;
    pending.current = true;
    setPendingAction(true);
    try {
      const result = await send({ action, ...extra });
      if (result.id) setInfo(result);
      return result;
    } catch {
      setMessage("Connection lost · reconnecting…");
      return null;
    } finally {
      pending.current = false;
      setPendingAction(false);
    }
  }

  if (step === "match" && info?.id) return (
    <Arena
      key={info.id}
      api={api}
      sceneReady={sceneReady}
      d={d}
      online={info}
      error={message}
      quit={leave}
      sendReaction={(emoji) => act("react", { emoji, match: info.id })}
      submit={(shot) => act("shoot", { shot, match: info.id, serial: info.state.serial })}
    />
  );

  return (
    <section className="friendFlow">
      <header className="friendHeader">
        <button data-back aria-label="Back to game" onClick={leave}><ArrowLeft /></button>
        <div><b>Play a friend</b><small>{step === "choose" ? "Choose how to play" : step === "rules" ? "Pick a mode" : step === "waiting" ? invitation?.label : "Opening invite"}</small></div>
      </header>
      {step === "choose" && (
        <div className="friendChoices">
          <button className="friendChoice same" onClick={onSameScreen}>
            <Users size={38} /><span><b>Same screen</b><small>Take turns on this device</small></span><b aria-hidden="true">›</b>
          </button>
          <button className="friendChoice link" onClick={() => setStep("rules")}>
            <Link2 size={38} /><span><b>Send a link</b><small>They play on their own phone</small></span><b aria-hidden="true">›</b>
          </button>
        </div>
      )}
      {step === "rules" && (
        <div className="friendRuleStep">
          <div className="friendRuleGrid">
            {rules.map((item) => (
              <div className="friendRuleOption" key={item.id}>
                <button className={`friendRule${rule === item.id ? " selected" : ""}`} onClick={() => { setRule(item.id); onModeChange?.(item.id); }}>
                  <img src={item.image} alt="" />
                  <span><b>{item.title}</b><small>{item.text}</small></span>
                  {rule === item.id && <Check className="friendCheck" size={20} />}
                </button>
                {rule === item.id && item.id === "firstblood" && <CrackTable penId={d.pen} mod={d.mods?.[d.pen]} />}
              </div>
            ))}
          </div>
          <button className="friendPrimary" disabled={pendingAction} onClick={createInvite}>Create invite link</button>
        </div>
      )}
      {step === "waiting" && invitation && (
        <div className="friendWaiting">
          <p className="friendKicker">ROOM CODE</p>
          <strong className="friendCode">{invitation.code}</strong>
          <p className="friendSummary">{invitation.label} · {invitation.names?.[0] || d.name} is ready</p>
          <label className="friendUrlLabel">Invite link<input readOnly value={inviteUrl} onFocus={(event) => event.target.select()} /></label>
          <div className="friendActions">
            <button className="friendPrimary" onClick={shareLink}><Share2 size={18} /> Share link</button>
            <button className="friendSecondary" onClick={copyLink}>{copied ? <Check size={18} /> : <Copy size={18} />}{copied ? "Copied" : "Copy link"}</button>
          </div>
          <p className="friendWaitingText"><i /> Waiting for your friend to open the link…</p>
        </div>
      )}
      {(step === "joining" || step === "invalid") && (
        <div className="friendWaiting">
          <div className="friendKicker">{step === "joining" ? "JOINING ROOM" : "INVITE UNAVAILABLE"}</div>
          <h2>{step === "joining" ? `Room ${joinCode}` : "Can’t join this room"}</h2>
          <p className="friendSummary">{message || "Connecting to the match server…"}</p>
          {step === "invalid" && <button className="friendPrimary" onClick={onBack}>Back to game</button>}
        </div>
      )}
      {message && step !== "invalid" && <p className="friendMessage" role="status">{message}</p>}
    </section>
  );
}
