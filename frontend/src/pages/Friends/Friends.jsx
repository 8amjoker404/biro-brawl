import Classmates from "../../components/Classmates";
import { subscribe,connected } from "../../lib/realtime";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, Link2, Share2, Users } from "lucide-react";
import { penResults } from "../../game/mastery";
import Match from "../Match/Match";
import { connect, send } from "../../lib/session";
import CrackTable from "../../components/CrackTable";
import SquadPicker from "../../components/SquadPicker";
import { friendModes } from "../../game/competition";
import "./Friends.css";

const lineup = (data) => [...new Set([data.pen, ...(data.owned || []), 0, 1, 2])].slice(0, 3);
const selectedMods = (mods, ids) => Object.fromEntries(
  ids.map((id) => [id, mods?.[id] || {}]),
);

export default function Friends({ d, edit, api, sceneReady, onBack }) {
  const initial = new URLSearchParams(window.location.search);
  const joinCode = initial.get("join")?.toUpperCase() || "";
  const initialRule = initial.get("r") || "straight";
  const [step, setStep] = useState(joinCode ? initialRule === "squad" ? "squadJoin" : "joining" : "choose");
  const [rule, setRule] = useState(initialRule);
  const [kit, setKit] = useState(() => lineup(d));
  const [localGame, setLocalGame] = useState(null);
  const [localRun, setLocalRun] = useState(0);
  const penPool = [...new Set([d.pen, ...(d.owned || []), 0, 1, 2])];
  const [invitation, setInvitation] = useState(null);
  const [info, setInfo] = useState(null);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [pendingAction, setPendingAction] = useState(false);
  const pending = useRef(false);
  const invitationCode = invitation?.code || info?.inviteCode;

  useEffect(() => {
    if (!joinCode || step !== "joining") return;
    let active = true;
    (async () => {
      try {
        await connect();
        const match = await send({
          action: "joinInvite",
          code: joinCode,
          name: d.name, avatar:d.avatar,
          pen: d.pen,
          kit,
          mods: selectedMods(d.mods, rule === "squad" ? kit : [d.pen]),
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
  }, [joinCode, d.avatar, d.name, d.pen, d.mods, kit, rule, step]);

  useEffect(() => {
    if (step !== "waiting" || !invitationCode) return;
    let active = true;
    let timer;
    function accept(status) {
      if (!active) return;
      if (status.id && status.inviteCode===invitationCode) {
        setInfo(status);
        setStep("match");
      } else if (status.invitation) setInvitation(status.invitation);
      setMessage("");
    }
    const stop=subscribe("status",accept);
    async function poll() {
      try { accept(await send({action:"status"})); }
      catch { if(active) setMessage("Connection lost · trying again…"); }
      if(active) timer=setTimeout(poll,connected()?5000:900);
    }
    timer=setTimeout(poll,500);
    return () => {active=false;stop();clearTimeout(timer);};
  }, [step, invitationCode]);

  const activeMatchId = info?.id;
  useEffect(() => {
    if (step !== "match" || !activeMatchId) return;
    let active=true,timer;
    function restore() { sessionStorage.biroOpenOnline = "1"; }
    window.addEventListener("pagehide", restore);
    function accept(status) {
      if (!active || pending.current || (status.id!==activeMatchId && status.previous!==activeMatchId)) return;
      setInfo(old => old.id===status.id && old.state.serial>status.state.serial ? old : status);
      setMessage("");
    }
    const stop=subscribe("status",accept);
    async function poll() {
      try { accept(await send({action:"status"})); }
      catch { if(active) setMessage("Connection lost · reconnecting…"); }
      if(active) timer=setTimeout(poll,connected()?5000:700);
    }
    timer=setTimeout(poll,300);
    return () => {
      active=false;
      stop();
      clearTimeout(timer);
      window.removeEventListener("pagehide",restore);
    };
  }, [step,activeMatchId]);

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
        name: d.name, avatar:d.avatar,
        pen: d.pen,
        kit,
        venue: d.venue,
        mods: selectedMods(d.mods, rule === "squad" ? kit : [d.pen]),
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

  function startLocal() {
    const selected = friendModes.find((item) => item.id === rule) || friendModes[0];
    const opponentPen = d.pen === 4 ? 0 : 4;
    setLocalGame({
      mode: selected.mode,
      firstBlood: Boolean(selected.firstBlood),
      kit: selected.mode === 2 ? kit : [d.pen],
      rivalKit: selected.mode === 2 ? [opponentPen, 6, 5] : [],
      foe: opponentPen,
      venue: d.venue,
      mods: d.mods || {},
      rivalMods: d.mods || {},
    });
    setLocalRun((run) => run + 1);
  }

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
      try {
        const { completed } = await send({ action: "leave" });
        if (completed) edit(penResults(d, completed.state, completed.seat, completed.id));
      } catch { /* The server may already have expired the room. */ }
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
      setMessage("");
      return result;
    } catch {
      setMessage("Connection lost · reconnecting…");
      return null;
    } finally {
      pending.current = false;
      setPendingAction(false);
    }
  }

  function chooseRule() {
    setLocalGame(null);
    setStep("localRules");
  }

  if (localGame) return (
    <Match
      key={localRun}
      {...{ api, sceneReady, d, edit }}
      options={localGame}
      local
      quit={chooseRule}
      again={() => {
        setLocalGame({ ...localGame, rematch: true });
        setLocalRun((run) => run + 1);
      }}
      menu={chooseRule}
    />
  );

  if (step === "match" && info?.id) return (
    <Match
      key={info.id}
      {...{ api, sceneReady, d, edit }}
      online={info}
      error={message}
      quit={leave}
      request={act}
    />
  );

  return (
    <section className="friendFlow">
      <header className="friendHeader">
        <button data-back aria-label="Back to game" onClick={leave}><ArrowLeft /></button>
        <div><b>Play a friend</b><small>{step === "choose" ? "Choose how to play" : step === "rules" ? "Pick a mode" : step === "waiting" ? invitation?.label : step === "squadJoin" ? "Choose your squad" : "Opening invite"}</small></div>
      </header>
      {step === "choose" && (
        <div className="friendChoices">
          {localStorage.biroAuthToken && <div style={{gridColumn:"1/-1"}}><Classmates d={d} /></div>}
          <button className="friendChoice same" onClick={() => setStep("localRules")}>
            <Users size={38} /><span><b>Same screen</b><small>Take turns on this device</small></span><b aria-hidden="true">›</b>
          </button>
          <button className="friendChoice link" onClick={() => setStep("rules")}>
            <Link2 size={38} /><span><b>Send a link</b><small>They play on their own phone</small></span><b aria-hidden="true">›</b>
          </button>
        </div>
      )}
      {(step === "rules" || step === "localRules") && (
        <div className="friendRuleStep">
          <div className="friendRuleGrid">
            {friendModes.map((item) => (
              <div className="friendRuleOption" key={item.id}>
                <button className={`friendRule${rule === item.id ? " selected" : ""}`} onClick={() => setRule(item.id)}>
                  <img src={item.image} alt="" />
                  <span><b>{item.label}</b><small>{item.text}</small></span>
                  {rule === item.id && <Check className="friendCheck" size={20} />}
                </button>
                {rule === item.id && item.id === "firstblood" && <CrackTable penId={d.pen} mod={d.mods?.[d.pen]} />}
                {rule === item.id && item.id === "squad" && <SquadPicker pool={penPool} kit={kit} owned={d.owned} mods={d.mods} onChange={(id) => setKit((current) => current.includes(id) ? current.filter((pen) => pen !== id) : current.length < 3 ? [...current, id] : current)} />}
              </div>
            ))}
          </div>
          {step === "localRules" ? (
            <button className="friendPrimary" disabled={rule === "squad" && kit.length !== 3} onClick={startLocal}>Start same-screen match</button>
          ) : (
            <button className="friendPrimary" disabled={pendingAction || (rule === "squad" && kit.length !== 3)} onClick={createInvite}>Create invite link</button>
          )}
        </div>
      )}
      {step === "squadJoin" && (
        <div className="friendRuleStep">
          <h2>Choose your squad</h2>
          <p>Pick three pens for your side before joining.</p>
          <SquadPicker pool={penPool} kit={kit} owned={d.owned} mods={d.mods} onChange={(id) => setKit((current) => current.includes(id) ? current.filter((pen) => pen !== id) : current.length < 3 ? [...current, id] : current)} />
          <button className="friendPrimary" disabled={kit.length !== 3} onClick={() => setStep("joining")}>Join Squad Battle</button>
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
