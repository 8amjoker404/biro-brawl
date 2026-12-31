import { useEffect, useState } from "react";
import { Maximize, Minimize } from "lucide-react";

function currentMode() {
  if (document.fullscreenElement || document.webkitFullscreenElement)
    return "page";
  if (window.matchMedia("(display-mode: fullscreen)").matches) return "system";
  if (
    navigator.standalone ||
    window.matchMedia("(display-mode: standalone)").matches
  )
    return "app";
  return "window";
}

export default function FullscreenSetting({ install }) {
  const [mode, setMode] = useState(currentMode);
  const [message, report] = useState("");
  const [busy, wait] = useState(false);
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  const enabled =
    document.fullscreenEnabled ?? document.webkitFullscreenEnabled;
  const active = mode === "page" || mode === "system";
  const Icon = active ? Minimize : Maximize;
  const fallback =
    "Full screen was blocked. Open the game directly in your browser or use Install app below.";

  useEffect(() => {
    const media = window.matchMedia("(display-mode: fullscreen)");
    function sync() {
      setMode(currentMode());
      report("");
    }
    const failed = () => report(fallback);
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    document.addEventListener("fullscreenerror", failed);
    document.addEventListener("webkitfullscreenerror", failed);
    media.addEventListener("change", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
      document.removeEventListener("fullscreenerror", failed);
      document.removeEventListener("webkitfullscreenerror", failed);
      media.removeEventListener("change", sync);
    };
  }, []);

  async function toggle() {
    report("");
    if (mode === "system") {
      report(
        "Your browser or installed app is already full screen. Use its controls to exit.",
      );
      return;
    }
    if (!active && !request && mode === "app") {
      report("The game is already running as a standalone app.");
      return;
    }
    wait(true);
    try {
      if (mode === "page") await exit.call(document);
      else if (!request) await install();
      else if (enabled === false) report(fallback);
      else await request.call(root);
    } catch {
      report(
        active
          ? "Use your device’s Back button or Escape to leave full screen."
          : fallback,
      );
    } finally {
      setMode(currentMode());
      wait(false);
    }
  }

  return (
    <>
      <button
        className="settingsRow"
        aria-pressed={active}
        disabled={busy}
        onClick={toggle}
      >
        <span>Full screen</span>
        <small>
          {active
            ? "On"
            : !request
              ? mode === "app"
                ? "App mode"
                : "Install app"
              : "Off"}
        </small>
        <Icon />
      </button>
      {message && (
        <p className="fullscreenHelp" role="status">
          {message}
        </p>
      )}
    </>
  );
}
