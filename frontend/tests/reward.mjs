import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  timeout: 120000,
  args: [process.env.LIGHTWEIGHT ? "--disable-webgl" : "--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on("pageerror", (err) => {
    errors.push(err);
    console.log(err.message);
  });
  await p.addInitScript(() => {
    if (!localStorage.biro1)
      localStorage.biro1 = JSON.stringify({
        started: true,
        rep: 100,
        owned: [0, 5],
      });
  });
  // Start the decisive shot from an in-flight save. Exercise the actual
  // simulation, playback, finish callback and award code on both wins.
  async function finishRound() {
    await p.waitForFunction(() => JSON.parse(sessionStorage.getItem("biroActiveMatch"))?.checkpoint?.state);
    await p.evaluate(() => {
      const save = JSON.parse(sessionStorage.biroActiveMatch);
      const { state } = save.checkpoint;
      state.score = [1, 0];
      state.turn = 0;
      Object.assign(state.pieces[0], { x: 300, y: 420, angle: -0.33 });
      Object.assign(state.pieces[1], { x: 300, y: 125, angle: 0.12 });
      save.checkpoint = {
        state, shot: { index: 0, angle: -Math.PI / 2, power: 1, offset: 0 }, cursor: 5,
      };
      sessionStorage.biroActiveMatch = JSON.stringify(save);
    });
    await p.reload();
    await p.locator(".game-loader").waitFor({ state: "detached" });
    await click("Resume");
  }
  await p.goto(process.env.GAME_URL || "http://localhost:5173");
  await p.locator(".game-loader").waitFor({ state: "detached" });
  const click = (t) => p.getByText(t, { exact: true }).click();
  await p.locator(".story").click();
  await click("Practice for reputation");
  await p.keyboard.press("Escape");
  await click("Practice for reputation");
  await p.keyboard.press("Escape");
  await click("Challenge Tobi");
  assert.equal(await p.locator(".filmTools button").count(), 1);
  await click("Skip");
  await finishRound();
  await click("Skip");
  await p.getByText("Added to My pens").waitFor();
  await p.screenshot({ path: "../output/playwright/claim.jpg" });
  await click("Continue");
  await p.waitForTimeout(750);
  await p.screenshot({ path: "../output/playwright/victory.jpg" });
  await p.getByRole("button", { name: /^Equip / }).click();
  await click("Rematch");
  await p.locator(".match:not(.introducing) .controls").waitFor();
  await finishRound();
  await click("Skip");
  await p.getByText(/Rival already beaten/).waitFor();
  assert.equal(await p.locator(".winRun").count(), 0);
  const saved = await p.evaluate(() => JSON.parse(localStorage.biro1));
  assert.deepEqual(saved.owned, [0, 5, 32]);
  assert.equal(saved.cash, 50);
  assert.equal(saved.rep, 200);
  assert.equal(saved.pen, 32);
  assert.equal(saved.rank, 1);
  assert.equal(saved.penStats[0].streak, 1);
  assert.equal(saved.penStats[32].streak, 1);
  assert.deepEqual(saved.encounters[0], {
    wins: 2,
    losses: 0,
    last: "win",
    score: [2, 0],
  });
  await p.reload();
  await p.locator(".story").click();
  assert.equal(await p.getByText("Replay The Last Bell").count(), 0);
  await p.getByText("Challenge Maya").waitFor();
  await p.waitForFunction(() => JSON.parse(localStorage.biro1).revealed === 1);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.biro1)), {
    ...saved,
    revealed: 1,
  });
  console.log("Story reward and rematch passed");
  await click("Practice for reputation");
  await p.getByRole("button", { name: /Theo/ }).click();
  await finishRound();
  await p.getByRole("dialog", { name: "Match results" }).waitFor();
  const practice = await p.evaluate(() => JSON.parse(localStorage.biro1));
  assert.equal(practice.rep, saved.rep + 50);
  assert.equal(practice.cash, saved.cash + 50);
  assert.ok(practice.owned.includes(4));
  await click("Replay final shot");
  await p.getByText("Instant replay").waitFor();
  await click("Rematch");
  await finishRound();
  await p.getByText(/Rival already beaten/).waitFor();
  const after = await p.evaluate(() => JSON.parse(localStorage.biro1));
  assert.deepEqual({ ...after, penStats:practice.penStats }, practice);
  assert.equal(after.penStats[32].streak, practice.penStats[32].streak + 1);
  await p.locator(".winRun").waitFor();
  assert.deepEqual(errors, []);
  console.log("Practice reward, replay and rematch passed");
} finally {
  await browser.close();
}
