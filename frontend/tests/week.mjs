import { chromium } from "playwright";
import http from "node:http";
import assert from "node:assert/strict";
import service from "../../backend/server.js";
// Advance only the isolated server clock. The browser keeps real device time.
let now = Date.now();
const api = service(":memory:", () => now);
const server = http.createServer(api);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(90000);
  await p.route("**/api/play", async (route) => {
    const response = await route.fetch({
      url: "http://127.0.0.1:" + server.address().port + "/api/play",
    });
    await route.fulfill({ response });
  });
  await p.goto(process.env.GAME_URL || "http://127.0.0.1:5221");
  await p.locator(".game-loader").waitFor({ state: "detached" });
  for (let i = 1; i <= 7; i++) {
    await p
      .locator(".today")
      .getByText("DAY 0" + i)
      .waitFor();
    await p.getByRole("button", { name: /^Claim /i }).tap();
    await p
      .locator(".signed")
      .nth(i - 1)
      .waitFor();
    if (i === 7)
      await p.screenshot({ path: "../review/register/week.jpg", quality: 90 });
    await p.getByLabel("Close attendance").tap();
    now += 86400000;
    await p.evaluate(() => window.dispatchEvent(new Event("online")));
  }
  await p.locator(".today").getByText("DAY 01").waitFor();
  await p.getByLabel("Close attendance").tap();
  const read = () => p.evaluate(() => JSON.parse(localStorage.biro1));
  const d = await read();
  assert.equal(d.cash, 175);
  assert.equal(d.owned.length, 2);
  await p.getByText("My pens", { exact: true }).tap();
  await p.getByText("Customize", { exact: true }).tap();
  await p.locator(".paintsRow button").last().tap();
  await p.getByText(/Copper grip/).tap();
  await p.getByText("Done", { exact: true }).tap();
  const mod = (await read()).mods[0];
  assert.equal(mod.wrap, "copper");
  assert.equal(mod.color, "#ff75a4");
  console.log("All seven claims, renewal and equipment passed");
} finally {
  server.close();
  api.close();
  await browser.close();
}
