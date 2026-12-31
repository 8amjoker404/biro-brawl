import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createPlayRouter } from "../../backend/routes/play.routes.js";

// Exercise the guest register with a real in-memory game server and no login.
let now = Date.now();
const play = createPlayRouter(":memory:", () => now);
const browser = await chromium.launch({
  channel: "chrome",
  timeout: 120000,
  args: ["--disable-webgl"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.route("**/api/community/catalog", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/api/play", async (route) => {
    const json = await play.request(route.request().postDataJSON());
    await route.fulfill({ json });
  });
  const url = process.env.GAME_URL || "http://localhost:5173";
  const reminder = page.getByRole("dialog", { name: "Daily attendance" });
  await page.goto(url, { timeout: 120000 });
  await reminder.waitFor();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("biroAuthToken")),
    null,
  );
  await page.getByLabel("Close attendance").click();
  await page.reload();
  await page.locator(".home").waitFor();
  await page.locator(".game-loader").waitFor({ state: "detached" });
  await page.waitForTimeout(450);
  assert.equal(await reminder.count(), 0);
  console.log("Guest opening and same-day dismissal passed");
  now += 86400000;
  await page.reload();
  await reminder.waitFor();
  await page.getByRole("button", { name: /^Claim /i }).click();
  await reminder.getByText(/Collected/).waitFor();
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.biro1).cash > 0));
  assert.deepEqual(errors, []);
  console.log("Guest next-day reminder and claiming passed");
} finally {
  play.close();
  await browser.close();
}
