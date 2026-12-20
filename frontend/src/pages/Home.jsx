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
} from "lucide-react";
import { Pen } from "../components/Pen";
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
            <img src={face(10)} />
            <small>{d.started ? "Continue" : "Start here"}</small>Story
            <span>{d.rank} / 10 rivals</span>
            <ArrowUpRight />
          </button>
          <button className="poster free" onClick={() => go("Free period")}>
            <img src={face(3)} />
            <img src={face(7)} />
            <small>Quick play</small>Free period<span>Win a pen</span>
            <ArrowUpRight />
          </button>
          <button onClick={() => go("Local duel")}>
            Vs friend
            <Users />
          </button>
          <button onClick={() => go("Vs CPU")}>
            Vs CPU
            <span className="mini">
              <Pen color="#bd2735" />
              <Pen color="#498ee4" />
            </span>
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
