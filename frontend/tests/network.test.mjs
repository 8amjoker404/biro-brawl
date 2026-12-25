import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import service from "../../backend/server.js";
test("two real HTTP clients, queue isolation, turn ownership, results, forfeits and replay protection", async () => {
  const api = service(":memory:"),
    server = http.createServer(api);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const post = async (action, token, extra = {}) => {
      const response = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/play",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, token, ...extra }),
        },
      );
      return response.json();
    };
    const users = await Promise.all(
      [0, 1].map(async () => (await post("register")).token),
    );
    assert.equal(
      (await post("join", users[0], { kind: "Ranked" })).queued,
      true,
    );
    assert.equal(
      (await post("join", users[1], { kind: "Casual" })).queued,
      true,
    );
    let info = await post("join", users[1], { kind: "Ranked" });
    assert.equal(info.id, (await post("status", users[0])).id);
    const reaction = { match: info.id, text: "Nice flick!" };
    await post("react", users[0], reaction);
    const other = await post("status", users[1]);
    assert.equal(other.reactions[0].text, reaction.text);
    assert.equal(other.state.serial, 0);
    assert.equal((await post("react", users[0], { ...reaction, text: "Unlisted" })).error, "Reaction rejected");
    while (info.state.winner === null) {
      const index = info.state.turn;
      const move = {
        serial: info.state.serial,
        match: info.id,
        shot: {
          index,
          power: 1,
          angle: index ? -Math.PI / 2 : Math.PI / 2,
          offset: 0,
        },
      };
      assert.ok((await post("shoot", users[1 - index], move)).error);
      info = await post("shoot", users[index], move);
      assert.ok((await post("shoot", users[index], move)).error);
      assert.ok(info.state.serial < 10);
    }
    const rating = (await post("status", users[0])).rating;
    assert.ok([984, 1016].includes(rating));
    for (const token of users) await post("leave", token);
    for (const token of users) await post("join", token, { kind: "Casual" });
    await post("leave", users[1]);
    const final = await post("status", users[0]);
    assert.equal(final.reason, "Forfeit");
    assert.equal(final.rating, rating);
  } finally {
    server.close();
    api.close();
  }
});
