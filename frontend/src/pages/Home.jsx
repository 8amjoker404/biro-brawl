import { venues } from "../data/venues";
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
} from "lucide-react";

import { face } from "../data/catalog";
export default function Home({ d, go, story, browse }) {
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
        <button aria-label="Settings" onClick={() => go("Settings")}>
          <Settings />
        </button>
      </header>
      <section className="home">
        <h1>
          <svg viewBox="0 0 90 80">
            <path fill="#fff1db" d="M0 34L90 5 53 53 38 55 65 23Z" />
            <path fill="#ff7128" d="M39 33L62 26 8 79Z" />
          </svg>
          BIRO <em>BRAWL</em>
        </h1>
        <nav>
          <button className="poster story" onClick={story}>
            <img src="/art/0.webp" alt="" />
            <small>{d.started ? "Continue" : "Start here"}</small>Story
            <span>{d.rank} / 10 rivals</span>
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
