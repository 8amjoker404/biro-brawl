import { useEffect, useState } from "react";
import { Activity, ArrowLeft, LogOut, RefreshCw, Users, Save } from "lucide-react";
import { errorMessage, loadAdminDashboard } from "../../lib/auth";

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem("biroAdminToken");

  async function refresh() {
    if (!token) {
      window.location.replace("/lia");
      return;
    }
    setLoading(true);
    setError("");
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
  }

  useEffect(() => { void refresh(); }, []);

  function signOut() {
    localStorage.removeItem("biroAdminToken");
    localStorage.removeItem("biroAdmin");
    window.location.assign("/lia");
  }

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
        <p style={eyebrow}>CONTROL ROOM</p>
        <h1 style={heading}>Admin dashboard</h1>
        <p style={muted}>Signed in as {data?.admin?.email || "admin"}. Account totals and recent registrations.</p>

        {error && <div role="alert" style={errorBox}>{error}</div>}
        <div style={statsGrid}>
          <article style={statCard}>
            <div style={statLabel}><Users size={17} /> PLAYER ACCOUNTS</div>
            <strong style={statValue}>{loading ? "—" : data?.stats.users ?? 0}</strong>
          </article>
          <article style={statCard}>
            <div style={statLabel}><Save size={17} /> CLOUD SAVES</div>
            <strong style={statValue}>{loading ? "—" : data?.stats.savedAccounts ?? 0}</strong>
          </article>
          <article style={statCard}>
            <div style={statLabel}><Activity size={17} /> API STATUS</div>
            <strong style={{ ...statValue, color: error ? "#fa8267" : "#f4f0e7" }}>{error ? "Check" : loading ? "Loading" : "Ready"}</strong>
          </article>
        </div>

        <section style={tablePanel}>
          <div style={tableHeader}>
            <div><h2 style={subheading}>Recent players</h2><p style={mutedSmall}>Latest accounts registered in MySQL.</p></div>
            <span style={countBadge}>{data?.recentUsers?.length || 0} shown</span>
          </div>
          {loading ? <p style={empty}>Loading account activity…</p> : data?.recentUsers?.length ? (
            <div style={tableScroll}>
              <table style={table}>
                <thead><tr><th style={th}>PLAYER</th><th style={th}>EMAIL</th><th style={th}>JOINED</th></tr></thead>
                <tbody>{data.recentUsers.map((user) => (
                  <tr key={user.id}>
                    <td style={td}><b>{user.display_name || "Player"}</b></td>
                    <td style={td}>{user.email}</td>
                    <td style={td}>{new Date(user.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p style={empty}>No player accounts yet.</p>}
        </section>
      </section>
    </main>
  );
}

const page = { minHeight: "100dvh", height: "auto", overflow: "auto", background: "radial-gradient(ellipse at 50% 0%, #28201c, #131111 62%)", color: "#f4f0e7", fontFamily: "Barlow, sans-serif" };
const topbar = { minHeight: 64, padding: "10px clamp(16px, 4vw, 52px)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, borderBottom: "1px solid #ffffff18", background: "#100e0dd9" };
const topActions = { display: "flex", gap: 8 };
const quietButton = { display: "inline-flex", alignItems: "center", gap: 8, padding: "9px 12px", border: "1px solid #ffffff20", borderRadius: 8, background: "#ffffff08", color: "#eee3d7", cursor: "pointer", font: "600 13px Barlow, sans-serif" };
const brand = { color: "#fff2df", font: "800 14px 'Barlow Condensed', sans-serif", letterSpacing: ".16em" };
const content = { width: "min(1040px, calc(100% - 36px))", margin: "0 auto", padding: "clamp(32px, 7vw, 72px) 0" };
const eyebrow = { margin: "0 0 8px", color: "#ff9a52", font: "800 12px 'Barlow Condensed', sans-serif", letterSpacing: ".2em" };
const heading = { margin: 0, font: "400 clamp(34px, 6vw, 48px)/1 Anton, sans-serif", color: "#fff2df" };
const muted = { color: "#bdb0a3", lineHeight: 1.5 };
const mutedSmall = { margin: "5px 0 0", color: "#a99d91", fontSize: 13 };
const statsGrid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 14, margin: "28px 0" };
const statCard = { minHeight: 120, padding: 20, border: "1px solid #ffffff20", borderRadius: 12, background: "linear-gradient(145deg, #211b18ed, #111011f2 72%)" };
const statLabel = { display: "flex", alignItems: "center", gap: 8, color: "#c4b6a8", font: "800 12px 'Barlow Condensed', sans-serif", letterSpacing: ".1em" };
const statValue = { display: "block", marginTop: 18, font: "400 38px Anton, sans-serif", color: "#ff9a52" };
const tablePanel = { overflow: "hidden", border: "1px solid #ffffff20", borderRadius: 12, background: "#171514e8" };
const tableHeader = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "18px 20px", borderBottom: "1px solid #ffffff16" };
const subheading = { margin: 0, font: "400 23px Anton, sans-serif" };
const countBadge = { padding: "5px 9px", borderRadius: 999, background: "#ff772f20", color: "#ffae74", fontSize: 12 };
const tableScroll = { overflowX: "auto" };
const table = { width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 14 };
const th = { padding: "12px 20px", color: "#a99d91", font: "800 11px 'Barlow Condensed', sans-serif", letterSpacing: ".1em" };
const td = { padding: "14px 20px", borderTop: "1px solid #ffffff12", color: "#ded3c7" };
const empty = { margin: 0, padding: 24, color: "#b9aa9b" };
const errorBox = { padding: 12, border: "1px solid #ff8c7266", borderRadius: 8, background: "#ff8c7212", color: "#ff9b84" };
