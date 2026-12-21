import { roster } from "../data/roster.js";
import { opening } from "./script.js";
import { pens, rivals, signature } from "../data/catalog.js";
import durations from "./durations.js";

export function timeline(shots) {
  let length = 0;
  const cues = shots.map((shot) => {
    const start = length;
    length += shot.seconds;
    return { ...shot, start, end: length };
  });
  return {
    cues,
    length,
    at(time) {
      const cue = cues.find((c) => time < c.end) ?? cues.at(-1);
      return {
        cue,
        t: Math.min(1, Math.max(0, (time - cue.start) / cue.seconds)),
      };
    },
  };
}

export function storyFilm(kind, d, i = 0, scores) {
  const name = rivals[i],
    chapter = roster[i].chapter,
    pen = pens[signature(d, i)];
  const memory = d.encounters?.[i] || {};
  const won = memory.wins || d.rank > i;
  const returning =
    memory.last === "loss" ? "retry" : won ? "returning" : "first";
  const headline =
    "Chapter " + String(i + 1).padStart(2, "0") + "  /  " + chapter.title;
  const identity = d.name + "  ·  " + pens[d.pen];
  const rival = name + "  ·  " + pen;
  const post = kind === "outro",
    opener = kind === "opening";
  const line = (shot, key, text, speaker, kicker, seconds) => ({
    shot,
    key,
    text,
    speaker,
    kicker,
    seconds: seconds ?? Math.max(3.6, (durations[key] || 4) + 1.25),
  });
  let shots;
  if (opener) {
    const shotsList = [
      "hall",
      "graffiti",
      "player",
      "ace",
      "arrival",
      "orbit",
      "logo",
      "handoff",
    ];
    const labels = [
      "The Last Bell",
      "Back row  /  3:45 PM",
      identity,
      "Ace  ·  " + pens[signature(d, 9)],
      rival,
      d.name + "  vs  " + name,
      "Biro Brawl",
      headline,
    ];
    shots = opening.map((text, n) =>
      line(
        shotsList[n],
        "bell" + n,
        text,
        [4, 5].includes(n) ? name : "Narrator",
        labels[n],
        [5, 6.3, 5.5, 5.2, 5, 4.2, 4.5, 4.3][n],
      ),
    );
  } else {
    const branch = post ? (scores[0] === 2 ? "win" : "loss") : returning;
    const record =
      (memory.wins ?? Number(d.rank > i)) +
      " W  /  " +
      (memory.losses || 0) +
      " L";
    const note = post
      ? d.name + "   " + scores.join(" – ") + "   " + name
      : returning !== "first"
        ? d.name + "   /   " + record
        : d.rep >= 300
          ? [
              "The whole school knows your name, ",
              "The scoreboard has a spot for you, ",
              "I know that silhouette, ",
              "They kept your seat by the window, ",
              "The club needs your signature, ",
              "My brother has heard about you, ",
              "Even the quiet kids know you, ",
              "I built this for you, ",
              "Your record got Ace’s attention, ",
              "I’ve been expecting you, ",
            ][i] +
            d.name +
            "."
          : i
            ? "So you beat " + rivals[i - 1] + ", " + d.name + "."
            : "Pull up a chair, " + d.name + ".";
    shots = [
      {
        shot: post ? "winner" : "player",
        kicker: headline,
        text: note,
        speaker: post ? "Final score" : name,
        seconds: 2.8,
      },
      line(
        post ? "portrait" : "arrival",
        i + "-" + branch,
        chapter[branch],
        name,
        rival,
      ),
      {
        shot: post ? "salute" : "handoff",
        seconds: 2.7,
        kicker: post ? d.rep + " REP  /  " + d.rank + " of 10" : identity,
        text: post
          ? branch === "win"
            ? i === 9
              ? "The desk is yours, " + d.name + "."
              : rivals[i + 1] + " is watching."
            : "The desk will be here tomorrow."
          : headline,
      },
    ];
  }
  return {
    ...timeline(shots),
    kind,
    i,
    player: d.pen,
    enemy: signature(d, i),
    champion: signature(d, 9),
    victor: post && scores[1] === 2 ? 1 : 0,
    level: d.level,
  };
}
