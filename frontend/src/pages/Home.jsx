import RivalArt from "../components/RivalArt";
import { roster } from "../data/roster";
import Attendance from "../components/Attendance";
import { venues } from "../data/venues";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  MapPin,
  Settings,
  Trophy,
  Coins,
  ShoppingBag,
  PenLine,
  Users,
  HelpCircle,
  Cpu,
  Smartphone,
  X,
  Share,
} from "lucide-react";

import { face, rivals } from "../data/catalog";
export default function Home({ d, go, story, browse, save }) {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installOpen, setInstallOpen] = useState(false);
  const [installed, setInstalled] = useState(() =>
    window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true,
  );
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  useEffect(() => {
    const defer = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const done = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setInstallOpen(false);
    };
    window.addEventListener("beforeinstallprompt", defer);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", defer);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  async function addToHome() {
    if (!installPrompt) {
      setInstallOpen(false);
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallPrompt(null);
    setInstallOpen(false);
  }
  return (
    <>
      <header>
        <button
          className="profile"
          onClick={() => {
            go("Profile");
          }}
        >
          <img src={d.photo || face(d.avatar)} />
          <span>
            {d.name}
            <small>
              <Trophy size={14} />
              {d.wins} wins
            </small>
          </span>
        </button>
        <button onClick={() => go("Shop")}>
          <Coins />
          {d.cash}
        </button>
        <Attendance d={d} save={save} />
        <button aria-label="Settings" onClick={() => go("Settings")}>
          <Settings />
        </button>
        {!installed && (
          <button
            className="installShortcut"
            aria-label="Add Biro Brawl to home screen"
            onClick={() => setInstallOpen(true)}
          >
            <Smartphone />
            <span>INSTALL</span>
          </button>
        )}
      </header>
      {installOpen && (
        <div className="installShade" onClick={() => setInstallOpen(false)}>
          <section
            className="installDialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="installClose"
              aria-label="Close install instructions"
              onClick={() => setInstallOpen(false)}
            >
              <X />
            </button>
            <span className="installIcon"><Smartphone /></span>
            <small className="installEyebrow">YOUR DESK, ONE TAP AWAY</small>
            <h2 id="install-title">Keep the battle close.</h2>
            <p>
              Add Biro Brawl to your home screen for a clean, full-screen game.
              Loaded games can open offline.
            </p>
            {isIOS && !installPrompt && (
              <p className="installSteps"><Share size={17} /> Tap Share, then choose <b>Add to Home Screen</b>.</p>
            )}
            {!isIOS && !installPrompt && (
              <p className="installSteps">Open your browser menu and choose <b>Install app</b> or <b>Add to Home Screen</b>.</p>
            )}
            {installPrompt ? (
              <button className="installAction" onClick={addToHome}>ADD TO HOME SCREEN</button>
            ) : (
              <button className="installAction" onClick={() => setInstallOpen(false)}>GOT IT</button>
            )}
            <button className="installLater" onClick={() => setInstallOpen(false)}>Maybe later</button>
          </section>
        </div>
      )}
      <section className="home">
        <h1>
          <svg viewBox="0 0 90 80">
            <path fill="#fff1db" d="M0 34L90 5 53 53 38 55 65 23Z" />
            <path fill="#ff7128" d="M39 33L62 26 8 79Z" />
          </svg>
          BIRO <em>BRAWL</em>
        </h1>
        <nav>
          <button
            className="poster story"
            style={{ "--accent": roster[Math.min(9, d.rank)].color }}
            onClick={story}
          >
            <RivalArt i={Math.min(d.rank, 9)} full />
            <small>{d.started ? "Continue" : "Start here"}</small>Story
            <span>{d.rank} / 10 rivals</span>
            <b className="nextFace">
              {d.rank < 10 ? "#" + (10 - d.rank) + " " : ""}
              {rivals[d.rank] || "Cleared"}
            </b>
            <ArrowUpRight />
          </button>
          <button className="poster online" onClick={() => go("Online")}>
            <img src="/art/1.webp" alt="" />
            <small>Live duels</small>Online<span>Ranked & casual</span>
            <ArrowUpRight />
          </button>
          <button onClick={() => go("Local duel")}>
            VS Friends
            <Users />
          </button>
          <button onClick={() => go("Computer")}>
            VS Computer
            <Cpu />
          </button>
          <button onClick={() => go("My pens")}>
            <PenLine />
            My pens
          </button>
          <button onClick={() => go("Shop")}>
            <ShoppingBag />
            Black market
          </button>
        </nav>
      </section>
      <button
        className="venueLink"
        aria-label="Battle environments"
        onClick={browse}
      >
        <MapPin size={18} />
        {venues[d.venue].name}
      </button>
      <button className="help" onClick={() => go("How to play")}>
        <HelpCircle size={18} />
        How to play
      </button>
    </>
  );
}
