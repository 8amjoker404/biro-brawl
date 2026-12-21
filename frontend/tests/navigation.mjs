import { dismissRegister } from "./attendance-helper.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { modes } from "../src/game/competition.js";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1152, height: 760 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(60000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e.message);
  });
  await p.addInitScript(() => {
    localStorage.biro1 = JSON.stringify({
      started: true,
      rep: 100,
      owned: [0, 1, 2],
    });
  });
  await p.goto(process.env.GAME_URL || "http://localhost:3210", {
    timeout: 90000,
  });
  await dismissRegister(p);
  const snap = async (name) => {
    await p.waitForTimeout(520);
    await p.screenshot({
      path: "../review/navigation/" + name + ".jpg",
      quality: 84,
    });
  };
  const click = (t) => p.getByText(t, { exact: true }).click();
  await p.locator(".game-loader").waitFor({ state: "detached" });
  await snap("home");
  await p.locator(".story").click();
  await p.getByLabel("Back", { exact: true }).click();
  await p.locator(".story").click();
  await click("Challenge Tobi");
  await click("Skip");
  await p.getByLabel("Pause").click();
  await click("Quit match");
  await p.locator(".home").waitFor();
  await click("VS Computer");
  await snap("carousel");
  await p.setViewportSize({ width: 390, height: 844 });
  await snap("phone");
  for (let m = 0; m < 10; m++) {
    const title = modes[m][0];
    await p.getByLabel(title, { exact: true }).click();
    await p.locator(".picker .cta").click();
    if (m !== 7) await p.locator(".setup button").first().click();
    if (m !== 9) {
      if (m === 2) {
        await p.locator(".loadout button").nth(1).click();
        await p.locator(".loadout button").nth(2).click();
        await p.locator(".setup .cta").click();
      } else await p.locator(".loadout button").first().click();
      await p.locator(".setup button").first().click();
    }
    await p.locator(".arenaHUD").waitFor();
    await snap("mode-" + m);
    if (process.env.FULL) {
      const played = await p.evaluate(async (mode) => {
        const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        let n = 0;
        for (let ticks = 0; ticks < 1600; ticks++) {
          const end = document.querySelector(".arenaOverlay h2");
          if (end) return [end.textContent, n];
          const panel = document.querySelector(".actionBar details");
          if (panel) {
            panel.open = true;
            const ranges = panel.querySelectorAll("input");
            const set = (input, v) => {
              Object.getOwnPropertyDescriptor(
                HTMLInputElement.prototype,
                "value",
              ).set.call(input, v);
              input.dispatchEvent(new Event("input", { bubbles: true }));
            };
            set(ranges[0], mode === 7 ? 0 : 180);
            if (mode === 7) set(ranges[1], [-70, 0, 70][n % 3]);
            await sleep(45);
            panel.querySelector("button").click();
            n++;
          }
          await sleep(120);
        }
        throw Error("No end " + mode);
      }, m);
      console.log(title, played);
      await snap("end-" + m);
      if (m === 8) {
        await click("Replay final shot");
        await p.locator(".arenaOverlay").waitFor();
      }
      await click("Choose mode");
    } else {
      console.log(title);
      await p.getByLabel("Pause").click();
      await click("Quit match");
      await click("VS Computer");
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
