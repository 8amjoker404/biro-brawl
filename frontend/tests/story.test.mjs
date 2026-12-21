import test from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { migrate } from "../src/story/elite.js";
import { rivals, rankPens } from "../src/data/catalog.js";
import { storyFilm } from "../src/story/timeline.js";
import durations from "../src/story/durations.js";
const d = { name: "Sam", pen: 5, rank: 0, level: 1, rep: 0 };
test("The Last Bell has eight contiguous scenes and all local recordings", () => {
  const movie = storyFilm("opening", d);
  assert.equal(movie.length, 40);
  assert.equal(movie.cues.length, 8);
  assert.equal(movie.at(40).cue.shot, "handoff");
  assert.match(movie.cues[2].kicker, /Sam.*Midnight/);
  for (const c of movie.cues) {
    assert.equal(movie.at(c.start).cue, c);
    assert.ok(durations[c.key] + 0.5 < c.seconds);
  }
  for (const key of Object.keys(durations))
    assert.ok(
      statSync(
        new URL(
          "../public/story/" +
            (/^[1-8]-/.test(key) ? "elite-" : "") +
            key +
            ".mp3",
          import.meta.url,
        ),
      ).size > 8000,
    );
});
for (const [i, name] of rivals.entries())
  test(name + " remembers results and uses the correct pen", () => {
    const before = storyFilm("intro", d, i);
    assert.equal(before.enemy, rankPens[i]);
    assert.equal(before.cues[1].key, i + "-first");
    assert.notEqual(
      storyFilm("intro", { ...d, rep: 800 }, i).cues[0].text,
      before.cues[0].text,
    );
    for (const last of ["win", "loss"]) {
      const data = { ...d, encounters: { [i]: { last, wins: 1, losses: 1 } } };
      const film = storyFilm("intro", data, i);
      assert.equal(
        film.cues[1].key,
        i + (last === "loss" ? "-retry" : "-returning"),
      );
      const end = storyFilm("outro", data, i, last === "win" ? [2, 1] : [0, 2]);
      assert.equal(end.cues[1].key, i + "-" + last);
      for (const f of [before, film, end]) assert.ok(durations[f.cues[1].key]);
    }
  });
test("new rivals have distinct pens and previously earned pens stay with legacy saves", () => {
  assert.equal(new Set(rankPens).size, 10);
  const legacy = migrate({
    ...d,
    rank: 10,
    legacyChapters: 10,
    owned: [0, 4, 5, 6],
  });
  assert.deepEqual(legacy.owned, [0, 4, 5, 6, ...rankPens]);
  assert.deepEqual(
    [7, 8, 9].map((i) => storyFilm("intro", legacy, i).enemy),
    [39, 40, 41],
  );
  assert.equal(storyFilm("opening", legacy).champion, 41);
});
