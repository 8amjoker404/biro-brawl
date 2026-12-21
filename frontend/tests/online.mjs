import { dismissRegister } from "./attendance-helper.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const errors = [];
  const pages = await Promise.all(
    ["North", "South"].map(async (name) => {
      const p = await browser.newPage({ reducedMotion: "reduce" });
      p.on("pageerror", (e) => errors.push(e.message));
      await p.addInitScript((name) => {
        localStorage.biro1 = JSON.stringify({ name, started: true });
      }, name);
      await p.goto(process.env.GAME_URL || "http://localhost:3210");
      await dismissRegister(p);
      await p.locator(".poster.online").click();
      return p;
    }),
  );
  await pages[0].locator("[data-kind=Casual]").click();
  await pages[0].getByText("Cancel search").waitFor();
  await pages[1].locator("[data-kind=Casual]").click();
  for (const p of pages) await p.locator(".arenaHUD").waitFor();
  const turn = (p) => p.locator(".actionBar details");
  await Promise.race(pages.map((p) => turn(p).waitFor()));
  const a = (await turn(pages[0]).isVisible()) ? 0 : 1;
  await pages[a].screenshot({ path: "../review/navigation/online.jpg" });
  await turn(pages[a]).locator("summary").click();
  await turn(pages[a]).locator("button").click();
  await turn(pages[1 - a]).waitFor();
  await pages[1 - a].getByLabel("Pause").click();
  await pages[1 - a].getByText("Quit match").click();
  await pages[a].getByText("Victory", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Casual turn transfer and forfeit passed");
} finally {
  await browser.close();
}
