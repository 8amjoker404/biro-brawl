// Run against a production preview. Development mode has no service worker.
import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "chrome",
  timeout: 120000,
  args: ["--disable-webgl"],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(120000);
  await page.goto(process.env.GAME_URL || "http://localhost:4173");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.locator(".home").waitFor();
  await page.context().setOffline(true);
  const response = await page.reload();
  assert.ok(response.fromServiceWorker());
  await page.locator(".home").waitFor();
  await page.locator(".game-loader").waitFor({ state: "detached" });
  assert.ok(await page.locator(".online img").evaluate(img => img.naturalWidth > 0));
  console.log("Offline home screen and artwork passed");
} finally {
  await browser.close();
}
