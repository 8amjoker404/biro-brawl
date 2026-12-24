import { useEffect, useState } from "react";

export default function SignIn() {
  const adminRoute = window.location.pathname === "/lia";
  const [email, setEmail] = useState("8amlight@gmail.com");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (adminRoute || !import.meta.env.VITE_GOOGLE_CLIENT_ID) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    document.head.appendChild(script);
    script.onload = () => {
      window.google?.accounts.id.initialize({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        callback: async ({ credential }) => {
          try {
            const response = await fetch("/api/auth/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential }) });
            const data = await response.json();
            if (!response.ok) throw Error(data.error || "Sign-in failed");
            localStorage.setItem("biroAuthToken", data.token);
            localStorage.setItem("biroAuthUser", JSON.stringify(data.user));
            window.location.assign("/");
          } catch (e) { setError(e.message); }
        },
      });
      window.google?.accounts.id.renderButton(document.getElementById("google-signin"), { theme: "filled_black", size: "large", shape: "pill" });
    };
    return () => script.remove();
  }, [adminRoute]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      const response = await fetch("/lia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Login failed");
      localStorage.setItem("biroAdminToken", data.token);
      localStorage.setItem("biroAdmin", JSON.stringify(data.admin));
      window.location.assign("/lia");
    } catch (e) { setError(e.message); }
  }

  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#101110", color: "#f4f0e7", fontFamily: "Barlow, sans-serif", padding: 24 }}>
    <section style={{ width: "min(420px, 100%)", padding: 32, border: "1px solid #454840", borderRadius: 18, background: "#1a1c19" }}>
      <p style={{ color: "#b7d64b", letterSpacing: ".18em", fontWeight: 800 }}>BIRO BRAWL</p>
      <h1 style={{ fontFamily: "Anton, sans-serif", fontSize: 38, margin: "8px 0 22px" }}>{adminRoute ? "ADMIN ACCESS" : "PLAYER SIGN IN"}</h1>
      {adminRoute ? <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <label>Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} /></label>
        <label>Password<input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={inputStyle} /></label>
        <button style={buttonStyle}>Sign in</button>
      </form> : <><div id="google-signin" />{!import.meta.env.VITE_GOOGLE_CLIENT_ID && <p>Google sign-in needs VITE_GOOGLE_CLIENT_ID in the frontend environment.</p>}</>}
      {error && <p role="alert" style={{ color: "#ff8c72" }}>{error}</p>}
      {!adminRoute && <p style={{ color: "#aaa" }}>Sign in to save your account across devices.</p>}
    </section>
  </main>;
}

const inputStyle = { display: "block", boxSizing: "border-box", width: "100%", marginTop: 6, padding: 12, borderRadius: 8, border: "1px solid #555", background: "#101110", color: "#fff" };
const buttonStyle = { padding: 13, border: 0, borderRadius: 8, background: "#b7d64b", fontWeight: 800, cursor: "pointer" };
