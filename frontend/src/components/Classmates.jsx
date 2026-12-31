import { useState, useRef, useEffect } from "react";
import { Users, X, Search, Trophy } from "lucide-react";
import { community, errorMessage } from "../lib/auth";
import { face } from "../data/catalog";
import { league } from "../game/league";
import "./Classmates.css";

export default function Classmates({ d, editProfile }) {
  const modal = useRef(null);
  const [open, show] = useState(false);
  const [query, search] = useState("");
  const [rows, list] = useState([]);
  const [selected, select] = useState(null);
  const [busy, wait] = useState(false);
  const [loading, load] = useState(false);
  const [message, report] = useState("");
  const [revision, refresh] = useState(0);
  const [confirm, arm] = useState(false);
  const term = query.trim().replace(/^@/, "");
  const profile = rows.find((row) => row.id === selected);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(
      async () => {
        if (term.length === 1) {
          list([]);
          report("Enter at least two characters.");
          return;
        }
        load(true);
        try {
          const data = await community(
            "/friends?q=" + encodeURIComponent(term),
          );
          if (active) {
            list(data.rows);
            report("");
          }
        } catch (e) {
          if (active) report(errorMessage(e, "Could not load classmates."));
        } finally {
          if (active) load(false);
        }
      },
      term ? 250 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, open, revision]);
  async function change(action) {
    wait(true);
    try {
      await community("/friends/" + profile.id, "POST", { action });
      select(null);
      arm(false);
      search("");
      list([]);
      refresh((n) => n + 1);
    } catch (e) {
      report(errorMessage(e, "Could not update friends."));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button
        className="classLink"
        onClick={() => {
          show(true);
          modal.current.showModal();
        }}
      >
        <Users size={19} /> Friends{" "}
        <span>{d.username ? "@" + d.username : "Find classmates"}</span>
      </button>
      <dialog
        className="classBook"
        ref={modal}
        onClose={() => {
          show(false);
          select(null);
          arm(false);
          search("");
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div className="bookTitle">
          <div>
            <small>BIRO BRAWL · CLASS REGISTER</small>
            <h2>{profile ? "Player profile" : "Friends"}</h2>
          </div>
          <button
            aria-label="Close friends"
            onClick={() => modal.current.close()}
          >
            <X />
          </button>
        </div>
        {!d.username && (
          <div className="bookNotice">
            Pick a username in Profile → Edit profile to send and receive
            requests.
            {editProfile && (
              <button
                onClick={() => {
                  modal.current.close();
                  editProfile();
                }}
              >
                Set username
              </button>
            )}
          </div>
        )}
        {message && <p role="alert">{message}</p>}
        {profile ? (
          <div className="bookProfile">
            <img src={face(profile.avatar)} alt="" />
            <h3>{profile.name}</h3>
            <span>
              @{profile.username} · {league(profile.trophies)}
            </span>
            <div className="bookStats">
              <b>
                <Trophy size={17} /> {profile.trophies} trophies
              </b>
              <b>{profile.wins} wins</b>
              <b>{profile.losses} losses</b>
            </div>
            <small>Ranked results</small>
            {d.username && profile.relation === "none" && (
              <button disabled={busy} onClick={() => change("request")}>
                Add friend
              </button>
            )}
            {profile.relation === "received" && (
              <button disabled={busy} onClick={() => change("accept")}>
                Accept request
              </button>
            )}
            {profile.relation !== "none" && (
              <button
                disabled={busy}
                onClick={() => {
                  if (profile.relation === "friend" && !confirm)
                    return arm(true);
                  void change("remove");
                }}
              >
                {profile.relation === "sent"
                  ? "Cancel request"
                  : profile.relation === "received"
                    ? "Decline"
                    : confirm
                      ? "Confirm removal"
                      : "Remove friend"}
              </button>
            )}
            <button
              className="bookBack"
              onClick={() => {
                select(null);
                arm(false);
              }}
            >
              Back to list
            </button>
          </div>
        ) : (
          <>
            <label className="bookSearch">
              <Search size={18} />
              <input
                type="search"
                placeholder="Find a friend by @username"
                aria-label="Find a friend"
                maxLength={21}
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  list([]);
                }}
              />
            </label>
            {!term && <small>FRIENDS & REQUESTS · {rows.length}</small>}
            {loading ? (
              <p>Checking the register…</p>
            ) : !rows.length && !message ? (
              <p>
                {term
                  ? "No matching usernames."
                  : "Search for a classmate to add your first friend."}
              </p>
            ) : null}
            {rows.map((row) => (
              <button
                className="bookRow"
                key={row.id}
                onClick={() => select(row.id)}
              >
                <img alt="" src={face(row.avatar)} />
                <span>
                  {row.name}
                  <small>@{row.username}</small>
                </span>
                <b>
                  {
                    {
                      sent: "Sent",
                      received: "Request",
                      friend: "Friend",
                      none: "View",
                    }[row.relation]
                  }{" "}
                  ›
                </b>
              </button>
            ))}
          </>
        )}
      </dialog>
    </>
  );
}
