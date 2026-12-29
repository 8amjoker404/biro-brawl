import { useState } from "react";
import { face } from "../../data/catalog";
import { models } from "../../data/pens";
import { deleteBiroPlayer, saveBiroPlayer, errorMessage } from "../../lib/auth";
import "./BiroPlayers.css";

const styles = ["Attacker", "Defender", "All-rounder"];
const blank = { name: "", pen: 0, style: 0, avatar: 0, enabled: true };

export default function BiroPlayers({ token, players, onSaved }) {
  const [draft, setDraft] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [message, report] = useState("");
  const change = patch => setDraft(previous => ({ ...previous, ...patch }));
  async function remove() {
    const current = players.find(p => p.token === draft.token);
    if (!current || !window.confirm("Delete "+current.name+" and their trophies and training? Recorded matches will be kept.")) return;
    setBusy(true);
    try {
      const { bots } = await deleteBiroPlayer(token,current.token);
      onSaved(bots);
      setDraft(blank);
      report(current.name+" deleted.");
    } catch (error) {
      report(errorMessage(error,"Unable to delete player"));
    } finally {
      setBusy(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    report("");
    try {
      const { bots } = await saveBiroPlayer(token, draft);
      onSaved(bots);
      report(draft.name + " saved.");
      setDraft(blank);
    } catch (error) {
      report(errorMessage(error, "Unable to save player"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="biroRoster">
      <h2>Biro players</h2>
      <p>Game-controlled opponents join Ranked or Casual after 8 seconds. Ranked uses stock pens. Changes apply to future matches.</p>
      <div className="biroCards">
        {players.map(player => (
          <button key={player.token} disabled={busy} aria-pressed={player.token === draft.token}
            onClick={() => {
              const { token, name, avatar, style, pen, enabled } = player;
              setDraft({ token, name, avatar, style, pen, enabled: Boolean(enabled) });
              report("");
            }}>
            <img src={face(player.avatar)} alt="" />
            <span><b>{player.name}</b>
              <small>{styles[player.style]} · {models[player.pen].name}</small>
              <small>{player.trophies} trophies · {player.wins}W / {player.losses}L</small>
              <small>{player.games} training matches · {player.games >= 30 ? "Master" : player.games >= 8 ? "Expert" : "Skilled"}</small>
            </span>
            <em>{player.busy ? "In play" : player.enabled ? "Active" : "Off"}</em>
          </button>
        ))}
      </div>
      <form onSubmit={submit}>
        <h3>{draft.token ? "Edit player" : "Add a player"}</h3>
        <label>Name<input required maxLength={16} value={draft.name} onChange={e => change({ name:e.target.value })} /></label>
        <label>Casual pen<select value={draft.pen} onChange={e => change({ pen:Number(e.target.value) })}>
          {models.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select></label>
        <label>Playing style<select value={draft.style} onChange={e => change({ style:Number(e.target.value) })}>
          {styles.map((style,i) => <option key={style} value={i}>{style}</option>)}
        </select></label>
        <label>Matchmaking<select value={Number(draft.enabled)} onChange={e => change({ enabled:e.target.value === "1" })}>
          <option value="1">Active</option><option value="0">Off</option>
        </select></label>
        <div className="biroPortraits" aria-label="Portrait">
          {Array.from({ length:11 }, (_,i) => (
            <button key={i} type="button" aria-label={"Portrait "+(i+1)} aria-pressed={i === draft.avatar}
              onClick={() => change({ avatar:i })}><img src={face(i)} alt="" /></button>
          ))}
        </div>
        <button disabled={busy || !draft.name.trim()}>{draft.token ? "Save changes" : "Add Biro player"}</button>
        {draft.token && <button type="button" disabled={busy} onClick={() => setDraft(blank)}>Cancel</button>}
        {draft.token && <button type="button" disabled={busy} onClick={remove} style={{color:"#ff9a82"}}>Delete player</button>}
        <p role="status">{message}</p>
      </form>
    </section>
  );
}
