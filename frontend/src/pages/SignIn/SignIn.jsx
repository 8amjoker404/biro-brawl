import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { adminSignIn, errorMessage, googleSignIn } from "../../lib/auth";

export default function SignIn() {
  const adminRoute = window.location.pathname === "/lia";
  const [email, setEmail] = useState("8amlight@gmail.com");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
            const data = await googleSignIn(credential);
            localStorage.setItem("biroAuthToken", data.token);
            localStorage.setItem("biroAuthUser", JSON.stringify(data.user));
            if (new URLSearchParams(window.location.search).get("intent") === "online")
              sessionStorage.setItem("biroOpenOnline", "1");
            window.location.assign("/");
          } catch (e) { setError(errorMessage(e, "Sign-in failed")); }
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
      const data = await adminSignIn(email, password);
      localStorage.setItem("biroAdminToken", data.token);
      localStorage.setItem("biroAdmin", JSON.stringify(data.admin));
      window.location.assign("/lia");
    } catch (e) { setError(errorMessage(e, "Login failed")); }
  }

  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#101110", color: "#f4f0e7", fontFamily: "Barlow, sans-serif", padding: 24 }}>
    <section style={{ width: "min(420px, 100%)", padding: 32, border: "1px solid #454840", borderRadius: 18, background: "#1a1c19" }}>
      <p style={{ color: "#b7d64b", letterSpacing: ".18em", fontWeight: 800 }}>BIRO BRAWL</p>
      <h1 style={{ fontFamily: "Anton, sans-serif", fontSize: 38, margin: "8px 0 22px" }}>{adminRoute ? "ADMIN ACCESS" : "PLAYER SIGN IN"}</h1>
      {adminRoute ? <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <label>Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} /></label>
        <label>Password<div style={{ position: "relative" }}>
          <input required type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} style={{ ...inputStyle, paddingRight: 48 }} />
          <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)} style={toggleStyle}>
            {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div></label>
        <button style={buttonStyle}>Sign in</button>
      </form> : <><div id="google-signin" />{!import.meta.env.VITE_GOOGLE_CLIENT_ID && <p>Google sign-in needs VITE_GOOGLE_CLIENT_ID in the frontend environment.</p>}</>}
      {error && <p role="alert" style={{ color: "#ff8c72" }}>{error}</p>}
      {!adminRoute && <>
        <p style={{ color: "#aaa" }}>Sign in to play online and save your progress across devices. You can keep playing as a guest.</p>
        <button type="button" onClick={() => { sessionStorage.removeItem("biroOpenOnline"); window.location.assign("/"); }} style={guestStyle}>CONTINUE AS GUEST</button>
      </>}
    </section>
  </main>;
}

const inputStyle = { display: "block", boxSizing: "border-box", width: "100%", marginTop: 6, padding: 12, borderRadius: 8, border: "1px solid #555", background: "#101110", color: "#fff" };
const buttonStyle = { padding: 13, border: 0, borderRadius: 8, background: "#b7d64b", fontWeight: 800, cursor: "pointer" };
const toggleStyle = { position: "absolute", right: 4, top: 4, width: 40, height: 40, padding: 0, border: 0, background: "transparent", color: "#cfc8bd", boxShadow: "none" };
const guestStyle = { width: "100%", marginTop: 8, padding: 12, border: "1px solid #555", borderRadius: 8, background: "transparent", color: "#ddd", fontWeight: 700, cursor: "pointer" };
