import { chromium } from "playwright";
import assert from "node:assert/strict";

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
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on("pageerror", (error) => {
    errors.push(error);
    console.log(error.message);
  });
  let day = 20000,
    claimed = false,
    credits = 0;
  const wallet = () => ({
    cash: credits,
    owned: [0],
    skins: [],
    modPens: [],
    walletRevision: credits + 1,
  });
  const attendance = () => ({
    day,
    claimed,
    slot: 1,
    calendar: Array.from({ length: 7 }, () => ({ coins: 25 })),
    grants: [],
    refreshIn: 3600000,
  });
  await page.addInitScript(() => {
    localStorage.biroAuthToken = "fixture";
    localStorage.biroAuthUser = JSON.stringify({ id: 1 });
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let json = {};
    if (path === "/api/community/catalog") json = [];
    if (path.endsWith("/wallet")) json = wallet();
    if (path === "/api/users/me")
      json = {
        user: { id: 1 },
        wallet: wallet(),
        attendance: attendance(),
        save: { sound: false },
      };
    if (path === "/api/users/attendance") {
      const { claim, day: expected } = route.request().postDataJSON();
      const granted = claim && !claimed && expected === day;
      if (granted) {
        credits += 25;
        claimed = true;
      }
      json = { ...attendance(), wallet: wallet(), granted };
    }
    await route.fulfill({ json });
  });
  const dialog = page.getByRole("dialog", { name: "Daily attendance" });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const ready = async () => {
    await page.locator(".home").waitFor();
    await page.locator(".game-loader").waitFor({ state: "detached" });
  };
  await page.goto(process.env.GAME_URL || "http://localhost:5173", {
    timeout: 120000,
  });
  await ready();
  await dialog.waitFor();
  await button("Close attendance").click();
  await page.reload();
  await ready();
  await page.waitForTimeout(350);
  assert.equal(await dialog.count(), 0);
  console.log("Daily reminder dismissed across reload");
  day++;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await button("Claim 25 cheese").click();
  await dialog.getByText(/Collected/).waitFor();
  await button("Close attendance").click();
  assert.equal(credits, 25);
  await page.reload();
  await ready();
  await button("Settings").click();
  await button("Daily attendance").click();
  await dialog.getByText(/Collected/).waitFor();
  await button("Close attendance").click();
  console.log("Day rollover, claim and manual reopening passed");
  const full = page.locator(".settingsRow").filter({ hasText: "Full screen" });
  await full.click();
  await page.waitForFunction(() => !!document.fullscreenElement);
  await full.getByText("On", { exact: true }).waitFor();
  await full.click();
  await page.waitForFunction(() => !document.fullscreenElement);
  await full.getByText("Off", { exact: true }).waitFor();
  console.log("Native fullscreen enter and exit passed");
  await page.evaluate(() => {
    document.documentElement.requestFullscreen = () =>
      Promise.reject(new Error("denied"));
  });
  await button("Back").click();
  await button("Settings").click();
  await full.click();
  await page.locator(".fullscreenHelp").waitFor();
  await page.evaluate(() => {
    const root = document.documentElement;
    Object.defineProperty(document, "webkitFullscreenElement", {
      value: null,
      writable: true,
      configurable: true,
    });
    root.requestFullscreen = undefined;
    root.webkitRequestFullscreen = () => {
      document.webkitFullscreenElement = root;
      document.dispatchEvent(new Event("webkitfullscreenchange"));
    };
    document.exitFullscreen = undefined;
    document.webkitExitFullscreen = () => {
      document.webkitFullscreenElement = null;
      document.dispatchEvent(new Event("webkitfullscreenchange"));
    };
  });
  await button("Back").click();
  await button("Settings").click();
  await full.click();
  await full.getByText("On", { exact: true }).waitFor();
  await full.click();
  await full.getByText("Off", { exact: true }).waitFor();
  await page.evaluate(() => {
    document.documentElement.webkitRequestFullscreen = undefined;
  });
  await button("Back").click();
  await button("Settings").click();
  await full.click();
  await page.getByText(/Add Biro Brawl to your home screen/).waitFor();
  assert.deepEqual(errors, []);
  console.log("Blocked, simulated WebKit and unsupported fullscreen passed");
} finally {
  await browser.close();
}
