import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  channel: "chrome",
  args: [
    process.env.LIGHTWEIGHT ? "--disable-webgl" : "--enable-unsafe-swiftshader",
  ],
});
try {
  const p = await browser.newPage({
    viewport: { width: 690, height: 560 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(60000);
  const errors = [];
  p.on("pageerror", (error) => errors.push(error.message));
  await p.addInitScript(() => {
    localStorage.biro1 ||= JSON.stringify({
      started: true,
      rep: 100,
      flickLesson: true,
    });
  });
  await p.goto(process.env.GAME_URL || "http://localhost:5173");
  const button = (name) => p.getByRole("button", { name, exact: true });
  await p.locator(".story").click();
  await button("Challenge Tobi").click();
  await p.getByText("Skip", { exact: true }).click();
  const handle = button("Camera controls");
  await handle.waitFor();
  assert.equal(await p.locator(".matchPrompt").count(), 0);
  for (const [width, height] of [
    [690, 560],
    [390, 844],
    [320, 568],
    [568, 320],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height });
    await handle.click();
    await button("Switch to top view").waitFor();
    const bounds = await p
      .locator(".controls button")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().toJSON()),
      );
    for (const [i, rect] of bounds.entries()) {
      assert.ok(
        rect.left >= 0 &&
          rect.right <= width &&
          rect.top >= 0 &&
          rect.bottom <= height,
        JSON.stringify(rect),
      );
      if (i)
        assert.ok(
          rect.left >= bounds[i - 1].right,
          "Buttons overlap at " + width,
        );
    }
    if (process.env.CAPTURE)
      await p.screenshot({ path: "/tmp/biro-controls-" + width + ".png" });
    await button("Switch to top view").click();
    await button("Rotate table view 90 degrees").click();
    await button("Switch to desk view").click();
    await p.keyboard.press("Escape");
    assert.equal(await handle.getAttribute("aria-expanded"), "false");
    console.log(width, height, "passed");
  }
  await handle.click();
  await button("Pause").click();
  await button("Flick hints · Off").click();
  await button("Resume").click();
  await p.getByText(/Your flick · Pull back/).waitFor();
  await p.reload();
  await button("Resume").click();
  await p.getByText(/Your flick · Pull back/).waitFor();
  await button("Pause").click();
  await button("Flick hints · On").click();
  await button("Resume").click();
  await handle.waitFor();
  assert.equal(await p.locator(".matchPrompt").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Hint preferences passed");
} finally {
  await browser.close();
}
