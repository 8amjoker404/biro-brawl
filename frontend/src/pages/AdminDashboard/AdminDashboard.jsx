import ShopAdmin,{TopUp} from "./ShopAdmin";
import BiroPlayers from "./BiroPlayers";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft, CalendarDays, Database, LogOut, RefreshCw,
  Search, Users, Save,
} from "lucide-react";
import { errorMessage, loadAdminDashboard, loadAdminHealth, loadAdminUsers } from "../../lib/auth";

export default function AdminDashboard() {
  const token = localStorage.getItem("biroAdminToken");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const [query, setQuery] = useState("");
  const [players, setPlayers] = useState([]);
  const [playersLoading, setPlayersLoading] = useState(false);
  const [playersError, setPlayersError] = useState("");

  const refresh = useCallback(async (showLoading = true) => {
    if (!token) {
      window.location.replace("/lia");
      return;
    }
    if (showLoading) {
      setLoading(true);
      setError("");
    }
    try {
      setData(await loadAdminDashboard(token));
    } catch (cause) {
      const message = errorMessage(cause, "Could not load admin dashboard");
      if (cause.response?.status === 401) {
        localStorage.removeItem("biroAdminToken");
        localStorage.removeItem("biroAdmin");
        window.location.replace("/lia");
        return;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timer = setTimeout(() => void refresh(false), 0);
    return () => clearTimeout(timer);
  }, [refresh]);

  useEffect(() => {
    if (tab !== "players" || !token) return;
    let active = true;
    const timer = setTimeout(() => {
      setPlayersLoading(true);
      setPlayersError("");
      loadAdminUsers(token, query)
        .then((result) => { if (active) setPlayers(result.users || []); })
        .catch((cause) => { if (active) setPlayersError(errorMessage(cause, "Could not load players")); })
        .finally(() => { if (active) setPlayersLoading(false); });
    }, 220);
    return () => { active = false; clearTimeout(timer); };
  }, [tab, query, token]);

  function signOut() {
    localStorage.removeItem("biroAdminToken");
    localStorage.removeItem("biroAdmin");
    window.location.assign("/lia");
  }

  const stats = data?.stats || {};
  return (
    <main style={page}>
      <div style={topbar}>
        <button style={quietButton} onClick={() => window.location.assign("/")}><ArrowLeft size={17} /> Game</button>
        <span style={brand}>BIRO BRAWL <i>ADMIN</i></span>
        <div style={topActions}>
          <button style={quietButton} onClick={() => void refresh()} aria-label="Refresh dashboard"><RefreshCw size={17} /> Refresh</button>
          <button style={quietButton} onClick={signOut}><LogOut size={17} /> Sign out</button>
        </div>
      </div>

      <section style={content}>
        <div style={introRow}>
          <div>
            <p style={eyebrow}>CONTROL ROOM</p>
            <h1 style={heading}>Admin dashboard</h1>
            <p style={muted}>Signed in as {data?.admin?.email || "admin"}. Player activity and account health.</p>
          </div>
          <div style={liveBadge}><span style={liveDot} /> API {error ? "needs attention" : loading ? "checking" : "connected"}</div>
        </div>

        {error && <div role="alert" style={errorBox}>{error}</div>}
        <nav style={tabs} aria-label="Admin sections">
          <button style={tab === "overview" ? activeTab : tabButton} onClick={() => setTab("overview")}>Overview</button>
          <button style={tab === "players" ? activeTab : tabButton} onClick={() => setTab("players")}>Players</button>
          <button style={tab === "bots" ? activeTab : tabButton} onClick={() => setTab("bots")}>Biro players</button>
          <button style={tab === "health" ? activeTab : tabButton} onClick={() => setTab("health")}>Health</button>
          <button style={tab === "shop" ? activeTab : tabButton} onClick={() => setTab("shop")}>Shop</button>
        </nav>

        <div style={statsGrid}>
          <Stat icon={<Users size={17} />} label="PLAYER ACCOUNTS" value={loading ? "—" : stats.users ?? 0} />
          <Stat icon={<Save size={17} />} label="CLOUD SAVES" value={loading ? "—" : stats.savedAccounts ?? 0} />
          <Stat icon={<CalendarDays size={17} />} label="CHECK-INS TODAY" value={loading ? "—" : stats.attendanceToday ?? 0} />
          <Stat icon={<Database size={17} />} label="ACTIVE SESSIONS" value={loading ? "—" : stats.activeSessions ?? 0} />
        </div>

        {tab === "shop" ? <ShopAdmin token={token}/> : tab === "health" ? <HealthPanel token={token} /> : tab === "bots" ? <BiroPlayers token={token} players={data?.bots || []}
          onSaved={bots => setData(old => ({ ...old, bots }))} /> : tab === "overview" ? <section style={panel}>
          <div style={panelHeader}>
            <div><h2 style={subheading}>Recent players</h2><p style={mutedSmall}>Latest Google accounts and cloud-save status.</p></div>
            <span style={countBadge}>{data?.recentUsers?.length || 0} shown</span>
          </div>
          <PlayerTable users={data?.recentUsers || []} loading={loading} compact />
        </section> : <section style={panel}>
          <div style={panelHeader}>
            <div><h2 style={subheading}>Player directory</h2><p style={mutedSmall}>Search by name, @username or Google email. Up to 50 matches.</p></div>
          </div>
          <label style={searchBox}>
            <Search size={18} />
            <input aria-label="Search players" placeholder="Search players or email" value={query} onChange={(event) => setQuery(event.target.value)} style={searchInput} />
          </label>
          {playersError && <div role="alert" style={errorBox}>{playersError}</div>}
          <PlayerTable token={token} users={players} loading={playersLoading} query={query} />
        </section>}
      </section>
    </main>
  );
}

function HealthPanel({ token }) {
  const [report, setReport] = useState();
  const [revision, refresh] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    loadAdminHealth(token).then(data => {
      if (active) setReport(data);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token, revision]);
  const cell = { ...td, whiteSpace: "normal", minWidth: 140 };
  const statusColor = { ok: "#9be1b8", warning: "#ffbc76", error: "#ff9281" };
  return <section style={panel}>
    <div style={panelHeader}>
      <div><h2 style={subheading}>System health</h2>
        <p style={mutedSmall} role="status">{failed ? "Report unavailable" : report ?
          report.status.toUpperCase() + " · " + new Date(report.checkedAt).toLocaleString() : "Checking services…"}</p>
      </div>
      <button style={quietButton} onClick={() => { setReport(null); setFailed(false); refresh(n => n + 1); }}>
        <RefreshCw size={16} />Check again
      </button>
    </div>
    {failed && <div style={errorBox}>Check the API and your admin session. Run <code>npm run db:check</code> in backend to diagnose MySQL even when sign-in fails.</div>}
    {report && <>
      <div style={tableScroll}><table style={table}>
        <thead><tr>{["Check", "Status", "Finding", "How to fix"].map(label => <th key={label} style={th}>{label}</th>)}</tr></thead>
        <tbody>{[...report.checks].sort((a,b) => Number(a.status==="ok") - Number(b.status==="ok")).map((c,i) =>
          <tr key={c.name+i}><td style={td}>{c.name}</td>
            <td style={{ ...td, color: statusColor[c.status] }}>{c.status.toUpperCase()}</td>
            <td style={cell}>{c.detail}</td><td style={cell}>{c.fix || "—"}</td></tr>)}</tbody>
      </table></div>
      <details style={{ padding: 18 }}><summary style={{ cursor: "pointer" }}>Recent reports · every 5 minutes</summary>
        {!report.history.length && <p style={mutedSmall}>No reports saved yet.</p>}
        {report.history.map((r,i) => <p key={i} style={mutedSmall}>
          {new Date(r.at).toLocaleString()} · <b style={{color:statusColor[r.status]}}>{r.status.toUpperCase()}</b>
          {r.issues.map(c => <span key={c.name}> · {c.name} — {c.detail}. {c.fix}</span>)}
        </p>)}
      </details>
    </>}
  </section>;
}

function Stat({ icon, label, value }) {
  return <div style={statCard}>
    <div style={statLabel}>{icon}{label}</div>
    <strong style={statValue}>{value}</strong>
  </div>;
}

function PlayerTable({ token, users, loading, compact = false, query = "" }) {
  if (loading) return <p style={empty}>Loading player activity…</p>;
  if (!users.length) return <p style={empty}>{query ? "No players match that search." : "No player accounts yet."}</p>;
  return <div style={tableScroll}>
    <table style={table}>
      <thead><tr>
        <th style={th}>PLAYER</th>{!compact&&<th style={th}>WALLET</th>}<th style={th}>TROPHIES</th><th style={th}>EMAIL</th><th style={th}>JOINED</th>
        <th style={th}>CLOUD SAVE</th>{!compact && <th style={th}>LAST CHECK-IN</th>}
      </tr></thead>
      <tbody>{users.map((user) => (
        <tr key={user.id}>
          <td style={td}><b>{user.display_name || "Player"}</b>{user.username&&<small>@{user.username}</small>}</td>
          {!compact&&<td style={td}><TopUp token={token} user={user}/></td>}
          <td style={td}>{user.trophies ?? 0}</td>
          <td style={td}>{user.email}</td>
          <td style={td}>{user.created_at ? new Date(user.created_at).toLocaleDateString() : "—"}</td>
          <td style={td}><span style={user.has_save ? positiveBadge : quietBadge}>{user.has_save ? "Saved" : "No save"}</span></td>
          {!compact && <td style={td}>{user.last_attendance == null ? "—" : new Date(Number(user.last_attendance) * 86400000).toLocaleDateString("en-GB", { timeZone: "UTC" })}</td>}
        </tr>
      ))}</tbody>
    </table>
  </div>;
}

const page = { height: "auto", minHeight: "100dvh", overflow: "auto", background: "radial-gradient(ellipse at 50% 0%, #28201c, #131111 62%)", color: "#f4f0e7", fontFamily: "Barlow, sans-serif" };
const topbar = { minHeight: 64, padding: "10px clamp(16px, 4vw, 52px)", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, borderBottom: "1px solid #ffffff18", background: "#100e0dd9" };
const topActions = { display: "flex", gap: 8 };
const quietButton = { display: "inline-flex", alignItems: "center", gap: 8, padding: "9px 12px", border: "1px solid #ffffff20", borderRadius: 8, background: "#ffffff08", color: "#eee3d7", cursor: "pointer", font: "600 13px Barlow, sans-serif" };
const brand = { color: "#fff2df", font: "800 14px 'Barlow Condensed', sans-serif", letterSpacing: ".16em", whiteSpace: "nowrap" };
const content = { width: "min(1120px, calc(100% - 36px))", margin: "0 auto", padding: "clamp(30px, 6vw, 68px) 0" };
const introRow = { display: "flex", alignItems: "end", justifyContent: "space-between", gap: 20, flexWrap: "wrap" };
const eyebrow = { margin: "0 0 8px", color: "#ff9a52", font: "800 12px 'Barlow Condensed', sans-serif", letterSpacing: ".2em" };
const heading = { display: "block", margin: 0, transform: "none", textShadow: "none", font: "400 clamp(34px, 6vw, 48px)/1 Anton, sans-serif", color: "#fff2df" };
const muted = { color: "#bdb0a3", lineHeight: 1.5 };
const liveBadge = { display: "flex", alignItems: "center", gap: 8, padding: "8px 11px", border: "1px solid #ffffff18", borderRadius: 999, color: "#bdb0a3", fontSize: 12 };
const liveDot = { width: 7, height: 7, borderRadius: "50%", background: "#7bd0a5", boxShadow: "0 0 12px #7bd0a577" };
const tabs = { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 26, borderBottom: "1px solid #ffffff18" };
const tabButton = { padding: "10px 14px", border: 0, borderBottom: "2px solid transparent", borderRadius: "8px 8px 0 0", background: "transparent", color: "#b9aa9b", font: "700 14px Barlow, sans-serif", textTransform: "none", cursor: "pointer" };
const activeTab = { ...tabButton, borderBottomColor: "#ff9a52", color: "#fff2df" };
const statsGrid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: 12, margin: "20px 0" };
const statCard = { boxSizing: "border-box", minWidth: 0, minHeight: 112, padding: 18, border: "1px solid #ffffff18", borderRadius: 12, background: "linear-gradient(145deg, #211b18ed, #111011f2 72%)" };
const statLabel = { display: "flex", alignItems: "center", gap: 8, color: "#c4b6a8", font: "800 11px 'Barlow Condensed', sans-serif", letterSpacing: ".1em" };
const statValue = { display: "block", marginTop: 15, font: "400 34px Anton, sans-serif", color: "#ff9a52" };
const panel = { overflow: "hidden", border: "1px solid #ffffff20", borderRadius: 12, background: "#171514e8" };
const panelHeader = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "18px 20px", borderBottom: "1px solid #ffffff16" };
const subheading = { margin: 0, font: "400 23px Anton, sans-serif" };
const mutedSmall = { margin: "5px 0 0", color: "#a99d91", fontSize: 13 };
const countBadge = { padding: "5px 9px", borderRadius: 999, background: "#ff772f20", color: "#ffae74", fontSize: 12 };
const tableScroll = { overflowX: "auto" };
const table = { width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 14 };
const th = { padding: "12px 18px", color: "#a99d91", font: "800 11px 'Barlow Condensed', sans-serif", letterSpacing: ".1em", whiteSpace: "nowrap" };
const td = { padding: "13px 18px", borderTop: "1px solid #ffffff12", color: "#ded3c7", whiteSpace: "nowrap" };
const searchBox = { display: "flex", alignItems: "center", gap: 10, margin: 16, padding: "0 13px", minHeight: 44, border: "1px solid #ffffff22", borderRadius: 8, color: "#b9aa9b", background: "#100f0e" };
const searchInput = { width: "100%", border: 0, outline: 0, background: "transparent", color: "#fff2df", font: "15px Barlow, sans-serif" };
const positiveBadge = { padding: "4px 8px", borderRadius: 999, color: "#9be1b8", background: "#4db77c20", fontSize: 12 };
const quietBadge = { padding: "4px 8px", borderRadius: 999, color: "#c0b4a8", background: "#ffffff0b", fontSize: 12 };
const empty = { margin: 0, padding: 24, color: "#b9aa9b" };
const errorBox = { padding: 12, border: "1px solid #ff8c7266", borderRadius: 8, background: "#ff8c7212", color: "#ff9b84" };
