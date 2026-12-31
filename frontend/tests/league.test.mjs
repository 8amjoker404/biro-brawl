import test from "node:test";
import assert from "node:assert/strict";
import service from "../../backend/server.js";
import { penResults, accuracy } from "../src/game/mastery.js";
import { start, playTurn } from "../src/game/competition.js";

test("pen records follow the actual barrel, survive swaps and count online results once", () => {
  const save = {};
  function finish(id, winner, match) {
    const s = start({ kit: [id] });
    s.winner = winner;
    Object.assign(save, penResults(save, s, 0, match));
  }
  finish(4, 0, "a");
  finish(4, 0, "a");
  finish(1, 0, "b");
  finish(4, 0, "c");
  finish(1, 1, "d");
  assert.equal(save.penStats[4].streak, 2);
  assert.equal(save.penStats[1].streak, 0);
  assert.equal(save.penStats[1].bestStreak, 1);
  const initial = start();
  const [a,b] = initial.pieces;
  const { state } = playTurn(initial, {
    index: 0,
    offset: 0,
    power: 1,
    angle: Math.atan2(b.y-a.y,b.x-a.x),
  });
  assert.equal(accuracy(state.stats[0]), 100);
  assert.ok(state.stats[0].strongest > 0 && state.stats[0].best.points > 0);
});

test("ranked rematch, public spectating, private recordings, shared highlights and invite friends", async (t) => {
  const api = service(":memory:");
  const server = api.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => {
    server.close();
    api.close();
  });
  const post = async (token, action, extra = {}) => {
    const res = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/play",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, action, ...extra }),
      },
    );
    return res.json();
  };
  const users = await Promise.all(
    [0, 1, 2].map(async () => (await post(null, "register")).token),
  );
  const [a, b, c] = users;
  await post(a, "join", { kind: "Ranked", name: "North" });
  let m = await post(b, "join", { kind: "Ranked", name: "South" });
  const id = m.id;
  assert.equal((await post(c, "live")).rows[0].id, id);
  assert.equal((await post(c, "watch", { id })).state.serial, 0);
  assert.equal((await post(c, "shoot", { match: id })).error, "Shot rejected");
  while (m.state.winner == null) {
    const index = m.state.turn;
    m = await post(users[index], "shoot", {
      match: id,
      serial: m.state.serial,
      shot: {
        index,
        power: 1,
        angle: index ? -Math.PI / 2 : Math.PI / 2,
        offset: 0,
      },
    });
  }
  assert.equal((await post(a, "history")).rows[0].id, id);
  assert.equal((await post(a, "replay", { id })).moves.length, m.state.serial);
  assert.ok((await post(c, "replay", { id })).error);
  assert.ok((await post(c, "share", { id })).error);
  const { share } = await post(a, "share", { id });
  const clip = await post(c, "highlight", { share });
  assert.equal(clip.moves.length, 1);
  assert.equal(clip.final.winner, m.state.winner);
  const board = await post(c, "board");
  assert.equal(board.rows.length, 2);
  assert.ok(!JSON.stringify(board).includes(a));
  assert.equal((await post(a, "board", { friends: true })).rows.length, 1);
  assert.deepEqual((await post(a, "rematch", { match: id })).rematch, [
    true,
    false,
  ]);
  const next = await post(b, "rematch", { match: id });
  assert.notEqual(next.id, id);
  assert.equal(next.previous, id);
  assert.equal((await post(a, "status")).id, next.id);
  await post(a, "leave");
  await post(b, "leave");
  const { invitation } = await post(a, "createInvite", {
    rule: "straight",
    mods: { 0: { weight: 99, coin: 1e30 } },
  });
  const invite = await post(c, "joinInvite", { code: invitation.code });
  assert.deepEqual(invite.state.pieces[0].mod, {});
  assert.ok((await post(b, "watch", { id: invite.id })).error);
  const left = await post(c, "leave");
  assert.equal(left.completed.state.winner, 0);
  assert.equal(
    penResults({}, left.completed.state, 1, left.completed.id).penStats[0]
      .streak,
    0,
  );
  assert.equal((await post(a, "board", { friends: true })).rows.length, 2);
});
