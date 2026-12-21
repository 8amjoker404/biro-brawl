import { dismissRegister } from "./attendance-helper.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { venues } from "../src/data/venues.js";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 730 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  await page.goto(process.env.GAME_URL || "http://localhost:5173");
  await dismissRegister(page);
  await page.getByLabel("Battle environments").click();
  for (const [i, v] of venues.entries()) {
    await page.locator(".venueList button").nth(i).click();
    await page.getByRole("heading", { name: v.name, exact: true }).waitFor();
    await page.waitForTimeout(250);
    await page.screenshot({ path: "/tmp/court" + i + ".jpg" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "/tmp/courtM.jpg" });
  await page.locator(".venueDetails .cta").click();
  await page.reload();
  assert.equal(
    await page.locator(".venueLink").innerText(),
    "Tournament arena",
  );
  await page.getByText("VS Friends").click();
  await page.getByText("Start duel").click();
  await page.locator(".desk").waitFor();
  await page.locator(".match:not(.introducing) .desk").waitFor();
  await page.screenshot({ path: "/tmp/arenaGame.jpg" });
  await page.mouse.move(195, 548);
  await page.mouse.down();
  await page.mouse.move(195, 690, { steps: 5 });
  await page.locator(".meter").waitFor();
  await page.mouse.up();
  await page.getByText(/Player 2 · Pull/i).waitFor();
  assert.deepEqual(errors, []);
  console.log("Passed six previews, saved venue and local turn");
} finally {
  await browser.close();
}
