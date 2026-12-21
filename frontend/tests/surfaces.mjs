import { dismissRegister } from "./attendance-helper.mjs";
import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1152, height: 740 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 300));
  });
  await page.addInitScript(
    () =>
      (localStorage.biro1 = JSON.stringify({
        owned: [0, 1, 2],
        mods: { 0: { wrap: true, weight: 1 } },
      })),
  );
  await page.goto(process.env.GAME_URL || "http://localhost:3210");
  await dismissRegister(page);
  const click = (t) => page.getByText(t, { exact: true }).click();
  const snap = async (n) => {
    await page.waitForTimeout(1200);
    await page.screenshot({
      path: "../review/surfaces/" + process.argv[2] + "-" + n + ".jpg",
      quality: 92,
    });
    console.log(n);
  };
  await page.locator(".game-loader").waitFor({ state: "detached" });
  await snap("home");
  await click("Black market");
  await snap("market");
  await page.getByLabel("Back", { exact: true }).click();
  await click("My pens");
  await snap("drawer");
  await click("Customize");
  await snap("custom");
  await page.reload();
  await click("VS Friends");
  await click("Start duel");
  await page.locator(".match:not(.introducing) .desk").waitFor();
  await snap("match");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await click("VS Friends");
  await click("Start duel");
  await page.locator(".match:not(.introducing) .desk").waitFor();
  await snap("phone");
  if (errors.length) throw Error(errors.join());
} finally {
  await browser.close();
}
