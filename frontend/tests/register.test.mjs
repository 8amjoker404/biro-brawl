import { models } from "../src/data/pens.js";
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import service from "../../backend/server.js";
import { standing } from "../src/story/elite.js";
import { syncRegister } from "../src/data/register.js";

test("seven UTC days, concurrent retries, rotation, late requests and missed days", async () => {
  let day = 20000;
  const api = service(":memory:", () => day * 86400000);
  const server = http.createServer(api);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const send = async (action, extra = {}) =>
      (
        await fetch("http://127.0.0.1:" + server.address().port + "/api/play", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...extra }),
        })
      ).json();
    const { token } = await send("register");
    const claim = (date = day) =>
      send("claimAttendance", { token, day: date, coins: 999999, slot: 7 });
    assert.ok((await send("claimAttendance")).error);
    assert.equal((await claim(day + 1)).granted, false);
    const results = await Promise.all(
      Array.from({ length: 12 }, () => claim()),
    );
    assert.equal(results.filter((r) => r.granted).length, 1);
    assert.equal(results[0].grants.length, 1);
    let d = { cash: 7, owned: [0], skins: [] };
    for (let i = 1; i <= 7; i++, day++) {
      const state = await claim();
      assert.equal(state.slot, i);
      assert.equal(state.grants.length, i);
      assert.equal(state.claimed, true);
      d = syncRegister(d, state.grants);
      assert.equal(syncRegister(d, state.grants), d);
    }
    assert.equal(d.cash, 182);
    assert.deepEqual(d.skins, ["lagoon", "sakura"]);
    assert.equal(d.copper, true);
    assert.ok(d.owned[1] >= 7 && d.owned[1] < models.length);
    const late = await claim(day - 1);
    assert.equal(late.claimed, false);
    assert.equal(late.slot, 1);
    assert.equal((await claim()).granted, true);
    day++;
    assert.deepEqual((await claim()).calendar[1], { coins: 75 });
    day += 2;
    const reset = await send("attendance", { token });
    assert.equal(reset.slot, 1);
    assert.equal(reset.claimed, false);
    assert.equal((await claim()).slot, 1);
    const other = await send("register");
    assert.equal((await send("attendance", other)).grants.length, 0);
  } finally {
    server.close();
    api.close();
  }
});
test("every rival gates first wins on rank and reputation but allows rematches", () => {
  for (let rank = 0; rank < 10; rank++) {
    const d = { rank, rep: rank * 150 + 49 };
    assert.equal(standing(d, rank).need, 1);
    assert.equal(standing(d, rank).ready, false);
    d.rep++;
    assert.ok(standing(d, rank).ready);
    for (let i = 0; i < 10; i++) assert.equal(standing(d, i).ready, i <= rank);
    assert.equal(
      standing({ ...d, rank: rank + 1, rep: 0 }, rank).state,
      "Defeated",
    );
  }
  assert.ok(standing({ bellStarted: true, rank: 0, rep: 0 }, 0).ready);
});

test("receipts survive a database reopen and never restore a sold pen", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const register = (await import("../../backend/services/attendance.js")).default;
  const dir = mkdtempSync(join(tmpdir(), "biro-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "register.sqlite");
  let db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE ratings(token TEXT PRIMARY KEY); INSERT INTO ratings VALUES('sam')",
  );
  let day = 1000;
  const clock = () => day * 86400000;
  const claim = register(db, clock);
  for (; day < 1007; day++) claim("sam", true, day);
  db.close();
  day--;
  db = new DatabaseSync(file);
  try {
    const state = register(db, clock)("sam", true, day);
    assert.equal(state.granted, false);
    assert.equal(state.grants.length, 7);
    const save = syncRegister({ cash: 0, owned: [0], skins: [] }, state.grants);
    const sold = { ...save, owned: [0], cash: save.cash + 10 };
    assert.equal(syncRegister(sold, state.grants), sold);
  } finally {
    db.close();
  }
});
