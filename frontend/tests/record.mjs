import { dismissRegister } from "./attendance-helper.mjs";
import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const size = { width: 390, height: 844 },
  label = process.argv[2];
const p = await browser.newPage({
  viewport: size,
  recordVideo: { dir: "/tmp/biro-pw", size },
});
p.on("pageerror", (e) => console.error(e.message));
const click = (t) => p.getByText(t, { exact: true }).click(),
  wait = (n) => p.waitForTimeout(n);
p.setDefaultTimeout(60000);
try {
  if (process.env.STATIC)
    await p.route("http://localhost:5174/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      return route.fulfill({
        path: "dist" + (path === "/" ? "/index.html" : path),
      });
    });
  await p.goto(process.env.GAME_URL || "http://localhost:5174", {
    timeout: 90000,
  });
  if (!process.env.STATIC) await dismissRegister(p);
  await p.screenshot({ path: "/tmp/market-loaded.jpg" });
  await click("Black market");
  await wait(2900);
  await p.getByLabel("Next pen").click();
  await wait(1200);
  await p.getByLabel("Previous pen").click();
  await wait(850);
  await p.screenshot({ path: "/tmp/market-start.jpg" });
  await p.mouse.move(110, 305);
  await p.mouse.down();
  await p.mouse.move(305, 305, { steps: 6 });
  await p.mouse.up();
  await p.screenshot({ path: "/tmp/market-end.jpg" });
  await p.getByLabel("Back", { exact: true }).click();
  await click("My pens");
  await wait(2200);
  await click("Customize");
  await wait(1900);
  await click("Rear +2g");
  await p.getByText(/Grip tape/).click();
  await wait(1500);
  await p.screenshot({ path: "/tmp/" + label + "-studio.jpg" });
  await click("Done");
  await wait(800);
  await p.keyboard.press("Escape");
  await click("VS Friends");
  await click("Start duel");
  await p.locator(".match:not(.introducing) .desk").waitFor();
  for (const y of [710, 365]) {
    const off = y === 710 && label.startsWith("spin");
    await p.mouse.move(off ? 280 : 195, off ? 531 : 548);
    await p.mouse.down();
    await p.locator(".flickHand").waitFor({ timeout: 3500 });
    await p.mouse.move(off ? 280 : 195, y, { steps: 6 });
    await wait(670);
    await p.mouse.up();
    if (y === 710) {
      await wait(3200);
      await p.getByLabel("Pause").click();
      await click("Quit match");
      await click("VS Friends");
      await click("Start duel");
      await p.getByText(/Skip intro/).click();
      await wait(500);
    }
  }
  await p.getByText(/wins the round/).waitFor({ timeout: 15000 });
  await wait(250);
} finally {
  await p.close();
  await p.video().saveAs("../review/" + label + ".webm");
  await browser.close();
}
