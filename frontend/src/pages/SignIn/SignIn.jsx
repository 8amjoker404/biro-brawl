import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Room from "../../scenes/Room";
import {
  adminSignIn,
  errorMessage,
  googleSignIn,
  loginAccount,
  registerAccount,
} from "../../lib/auth";

export default function SignIn() {
  const roomApi = useRef(null);
  const adminRoute = window.location.pathname === "/lia";
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(adminRoute ? "8amlight@gmail.com" : "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const googleOrigins = (import.meta.env.VITE_GOOGLE_AUTH_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const googleAvailable =
    Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID) &&
    googleOrigins.includes(window.location.origin);

  useEffect(() => {
    if (adminRoute || !googleAvailable) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    document.head.appendChild(script);
    script.onload = () => {
      window.__biroGoogleCredential = async ({ credential }) => {
          try {
            const data = await googleSignIn(credential);
            finishPlayerLogin(data);
          } catch (e) {
            setError(errorMessage(e, "Google sign-in failed"));
          }
      };
      const google = window.google?.accounts.id;
      if (!google) return;
      if (window.__biroGoogleClient !== import.meta.env.VITE_GOOGLE_CLIENT_ID) {
        google.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
          callback: (response) => window.__biroGoogleCredential?.(response),
        });
        window.__biroGoogleClient = import.meta.env.VITE_GOOGLE_CLIENT_ID;
      }
      const target = document.getElementById("google-signin");
      if (!target) return;
      const renderGoogleButton = () => {
        const width = Math.max(180, Math.floor(target.getBoundingClientRect().width));
        target.replaceChildren();
        google.renderButton(target, {
          theme: "filled_black", size: "large", shape: "rectangular", width,
          text: "continue_with", logo_alignment: "left",
        });
      };
      renderGoogleButton();
      const observer = new ResizeObserver(renderGoogleButton);
      observer.observe(target);
      target.__biroGoogleObserver = observer;
    };
    script.onerror = () => setError("Google sign-in could not load. Use email and password below.");
    return () => {
      document.getElementById("google-signin")?.__biroGoogleObserver?.disconnect();
      script.remove();
    };
  }, [adminRoute, googleAvailable]);

  function finishPlayerLogin(data) {
    localStorage.setItem("biroAuthToken", data.token);
    localStorage.setItem("biroAuthUser", JSON.stringify(data.user));
    if (new URLSearchParams(window.location.search).get("intent") === "online")
      sessionStorage.setItem("biroOpenOnline", "1");
    window.location.assign("/");
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      if (adminRoute) {
        const data = await adminSignIn(email, password);
        localStorage.setItem("biroAdminToken", data.token);
        localStorage.setItem("biroAdmin", JSON.stringify(data.admin));
        window.location.assign("/lia/admin-dashboard");
        return;
      }
      const data = mode === "register"
        ? await registerAccount(email, password, name)
        : await loginAccount(email, password);
      finishPlayerLogin(data);
    } catch (e) {
      setError(errorMessage(e, adminRoute ? "Admin login failed" : "Account sign-in failed"));
    }
  }

  const passwordField = (
    <label>Password
      <div style={{ position: "relative" }}>
        <input
          required
          minLength={mode === "register" && !adminRoute ? 8 : undefined}
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          style={{ ...inputStyle, paddingRight: 48 }}
          autoComplete={adminRoute ? "current-password" : mode === "register" ? "new-password" : "current-password"}
        />
        <button
          type="button"
          aria-label={showPassword ? "Hide password" : "Show password"}
          onClick={() => setShowPassword((visible) => !visible)}
          style={toggleStyle}
        >
          {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
    </label>
  );

  return (
    <main style={mainStyle}>
      <Room
        api={roomApi}
        mode="home"
        color="#ff772f"
        player={0}
        opponent={4}
        rivalKit={undefined}
        mods={{}}
        collection={[]}
        selected={0}
        rot={0}
        venue={0}
      />
      <div style={sceneShadeStyle} aria-hidden="true" />
      <section style={cardStyle}>
        <p style={brandStyle}>BIRO BRAWL</p>
        <h1 style={titleStyle}>{adminRoute ? "ADMIN ACCESS" : mode === "register" ? "CREATE ACCOUNT" : "PLAYER SIGN IN"}</h1>
        {adminRoute ? (
          <form onSubmit={submit} style={formStyle}>
            <label>Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} style={inputStyle} autoComplete="username" /></label>
            {passwordField}
            <button style={buttonStyle}>Sign in</button>
          </form>
        ) : (
          <>
            {googleAvailable ? (
              <div id="google-signin" className="googleSignInButton" />
            ) : (
              <div style={googleBlockedStyle}>
                <b>Google sign-in is unavailable on this address.</b>
                <span>Add {window.location.origin} to the OAuth client’s authorized JavaScript origins, then add it to VITE_GOOGLE_AUTH_ORIGINS in backend/.env.</span>
              </div>
            )}
            <div style={dividerStyle}><span>OR USE EMAIL</span></div>
            <form onSubmit={submit} style={formStyle}>
              {mode === "register" && (
                <label>Name<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} style={inputStyle} autoComplete="name" /></label>
              )}
              <label>Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} style={inputStyle} autoComplete="email" /></label>
              {passwordField}
              <button style={buttonStyle}>{mode === "register" ? "Create account" : "Sign in with email"}</button>
            </form>
            <p style={switchStyle}>
              {mode === "register" ? "Already have an account? " : "New to Biro Brawl? "}
              <button type="button" onClick={() => { setError(""); setMode(mode === "register" ? "login" : "register"); }} style={textButtonStyle}>
                {mode === "register" ? "Sign in" : "Create account"}
              </button>
            </p>
            <p style={hintStyle}>Sign in to play online and sync your progress. You can play solo as a guest.</p>
            <button type="button" onClick={() => { sessionStorage.removeItem("biroOpenOnline"); window.location.assign("/"); }} style={guestStyle}>CONTINUE AS GUEST</button>
          </>
        )}
        {error && <p role="alert" style={errorStyle}>{error}</p>}
      </section>
    </main>
  );
}

const mainStyle = { minHeight: "100dvh", display: "grid", placeItems: "center", background: "#120e0c", color: "#f4f0e7", fontFamily: "Barlow, sans-serif", padding: 16 };
const sceneShadeStyle = { position: "absolute", zIndex: -1, inset: 0, background: "linear-gradient(180deg, #100b09a8, #160e0bc9 52%, #100d0deb)", pointerEvents: "none" };
const cardStyle = { boxSizing: "border-box", position: "relative", zIndex: 1, width: "min(430px, 100%)", maxHeight: "calc(100dvh - 32px)", overflow: "auto", padding: "clamp(20px, 6vw, 30px)", border: "1px solid #f7dfbd55", borderRadius: 14, background: "linear-gradient(150deg, #211b18ee, #111011f2 72%)", boxShadow: "0 24px 80px #0009, inset 0 1px #fff1" };
const brandStyle = { color: "#ff9a52", letterSpacing: ".18em", fontWeight: 800, margin: "0 0 12px" };
const titleStyle = { fontFamily: "Anton, sans-serif", fontSize: 36, lineHeight: 1, color: "#fff2df", margin: "8px 0 22px", textAlign: "center", transform: "skew(-7deg)" };
const formStyle = { display: "grid", gap: 14 };
const inputStyle = { display: "block", boxSizing: "border-box", width: "100%", marginTop: 6, padding: 12, borderRadius: 8, border: "1px solid #645448", background: "#100f0e", color: "#fff2df" };
const buttonStyle = { width: "100%", padding: 13, border: "1px solid #ffad68", borderRadius: 8, background: "linear-gradient(#ff943c, #ed681d)", color: "#21130b", fontWeight: 900, cursor: "pointer" };
const toggleStyle = { position: "absolute", right: 4, top: 4, width: 40, height: 40, padding: 0, border: 0, background: "transparent", color: "#d4c5b6", boxShadow: "none" };
const guestStyle = { width: "100%", marginTop: 8, padding: 12, border: "1px solid #645448", borderRadius: 8, background: "#ffffff08", color: "#f1e5d7", fontWeight: 700, cursor: "pointer" };
const hintStyle = { color: "#b9aa9b", fontSize: 13, lineHeight: 1.4 };
const googleBlockedStyle = { display: "grid", gap: 5, padding: 12, border: "1px solid #ff772f55", borderRadius: 8, background: "#ff772f0d", color: "#e3d5c7", fontSize: 12, lineHeight: 1.4 };
const switchStyle = { color: "#b9aa9b", textAlign: "center", fontSize: 14 };
const dividerStyle = { display: "flex", justifyContent: "center", margin: "20px 0 14px", color: "#92958c", fontSize: 11, letterSpacing: ".12em" };
const textButtonStyle = { padding: 0, border: 0, background: "transparent", boxShadow: "none", color: "#ff9a52", font: "inherit", textTransform: "none" };
const errorStyle = { color: "#ff8c72", lineHeight: 1.4 };
