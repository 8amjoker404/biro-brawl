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
try {
  await p.goto("http://localhost:5174");
  await click("My pens");
  await wait(2300);
  await click("Customize");
  await wait(1900);
  await click("Rear +2g");
  await p.getByText(/Grip tape/).click();
  await wait(1500);
  await p.screenshot({ path: "/tmp/" + label + "-studio.jpg" });
  await click("Done");
  await wait(800);
  await p.keyboard.press("Escape");
  await click("Vs friend");
  await click("Start duel");
  await p.locator(".match:not(.introducing) .desk").waitFor();
  for (const y of [710, 365]) {
    const off = y === 710 && label === "spin";
    await p.mouse.move(off ? 280 : 195, off ? 531 : 548);
    await p.mouse.down();
    await p.mouse.move(off ? 280 : 195, y, { steps: 6 });
    await wait(670);
    await p.mouse.up();
    if (y === 710) {
      await wait(3200);
      await p.getByLabel("Pause").click();
      await click("Quit match");
      await click("Vs friend");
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
