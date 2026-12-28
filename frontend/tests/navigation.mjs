import { chromium } from "playwright";
import assert from "node:assert/strict";
import { modes, friendModes } from "../src/game/competition.js";
import { checkMatch, pull, switchCamera } from "./match-helper.mjs";
const b = await chromium.launch({
  channel: "chrome",
  timeout: 120000,
  args: [process.env.LIGHTWEIGHT ? "--disable-webgl" : "--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1152, height: 760 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(60000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await p.addInitScript(() => {
    if (!localStorage.biro1) localStorage.biro1 = JSON.stringify({
      started: true, flickHints: true, rep: 100, owned: [0, 1, 2],
    });
  });
  const snap = (name) => p.screenshot({
    path: "../output/playwright/" + name + ".jpg", quality: 82,
  });
  const click = (t) => p.getByText(t, { exact: true }).click();
  const pause = () => p.getByLabel("Pause", { exact: true }).click();
  const quit = async () => {
    await pause();
    await click("Quit match");
  };
  await p.goto(process.env.GAME_URL || "http://localhost:3210", { timeout: 120000 });
  console.log("Home ready");
  await p.locator(".game-loader").waitFor({ state: "detached" });
  await p.locator(".story").click();
  await click("Challenge Tobi");
  await click("Skip");
  await checkMatch(p);
  await quit();
  await p.locator(".story").click();
  console.log("Story handoff passed");
  await click("Practice for reputation");
  await p.getByRole("button", { name: /Theo/ }).click();
  await checkMatch(p);
  await switchCamera(p);
  await pull(p, { cancel: true });
  await pull(p, { travel: 38 });
  await pause();
  console.log("Practice paused");
  await p.reload();
  await p.locator(".game-loader:not(.match-prep)").waitFor({ state: "detached" });
  await p.getByRole("dialog", { name: "Match paused" }).waitFor();
  await click("Resume");
  await p.locator(".matchPrompt").filter({ hasText: /lining up|Your flick/ }).waitFor();
  await quit();
  console.log("Story and Practice, including resume");
  await click("VS Computer");
  await p.setViewportSize({ width: 390, height: 844 });
  for (const [m, [title]] of modes.entries()) {
    await p.getByLabel(title, { exact: true }).click();
    await p.locator(".picker .cta").click();
    if (m !== 7) {
      await p.locator(".difficultyCard").first().click();
      await p.locator(".difficultyContinue").click();
    }
    if (m === 0) {
      await p.locator(".matchSetup .market-stats-card").click();
      const stats = p.getByRole("dialog", { name: /stats$/ });
      await stats.getByText(/Mastery/).waitFor();
      await p.keyboard.press("Escape");
      await stats.waitFor({ state: "hidden" });
      await p.locator(".matchSetup .market-stats-card").waitFor();
    }
    if (m !== 9) {
      if (m === 2) {
        for (const pen of ["Mint Strike", "Purple Haze"]) {
          await p.getByLabel(pen, { exact: true }).click();
          await p.locator(".setupSquad button").click();
        }
      }
      await click("Choose arena");
      await p.getByLabel("Classroom", { exact: true }).click();
      await click("Review match");
    }
    assert.equal(await p.locator(".match").count(), 0);
    const review = p.locator(".reviewing");
    assert.equal(await review.locator(".setupChoices").count(), Number(m !== 9));
    assert.equal(await review.getByText(/difficulty$/).count(), Number(m !== 7));
    await review.locator(".cta").click();
    await checkMatch(p);
    await snap("mode-" + m);
    if (m === 2) {
      assert.equal(await p.locator("button.penMarker").count(), 3);
      await p.locator("button.penMarker").nth(1).click();
      await p.locator('.score').getByText("Mint Strike").waitFor();
    }
    if (m === 7) await p.getByText(/6 attempts left/).waitFor();
    if (m === 3) assert.equal(await p.locator(".healthParts span").count(), 8);
    await switchCamera(p);
    if (m === 0) {
      await pull(p, { cancel: true });
      await p.getByLabel("Camera controls").click();
      await p.getByLabel("Rotate table view 90 degrees").click();
      await p.getByLabel("Switch to desk view").waitFor();
      for (let i = 0; i < 3; i++) await p.getByLabel("Rotate table view 90 degrees").click();
      await p.keyboard.press("Escape");
      await pause();
      await click("Sound on");
      await click("Aim guide · Long");
      await p.keyboard.press("Escape");
    }
    console.log(title);
    if (process.env.FULL || m === 8) {
      let n = 0;
      const result = p.getByRole("dialog", { name: "Match results" });
      while (n < 80) {
        await p.locator(".matchPrompt, .afterMatch").filter({ hasText: /Your flick|Victory|Defeat/ }).first().waitFor({ timeout: 120000 });
        if (await result.count()) break;
        await pull(p);
        n++;
      }
      await result.waitFor();
      console.log("Final", await result.locator("h2").textContent(), n, "flicks");
      if (m === 8) {
        const save = await p.evaluate(() => localStorage.biro1);
        await click("Replay final shot");
        await result.waitFor({ state: "detached" });
        await result.waitFor();
        assert.equal(await p.evaluate(() => localStorage.biro1), save);
      }
      await click("Choose mode");
    } else {
      await quit();
      await click("VS Computer");
    }
  }
  await p.getByLabel("Back", { exact: true }).click();
  await click("VS Friends");
  await click("Same screen");
  for (const rule of friendModes) {
    await click(rule.label);
    await click("Start same-screen match");
    await checkMatch(p);
    if (rule.firstBlood) await p.getByLabel("First Blood pen health").waitFor();
    if (rule.id === "straight") {
      await switchCamera(p);
      await pull(p, { travel: 31 });
      await p.locator(".matchPrompt").filter({ hasText: "Player 2" }).waitFor();
    }
    await quit();
    console.log("Friends", rule.label);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
