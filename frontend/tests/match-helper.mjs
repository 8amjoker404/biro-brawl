import assert from "node:assert/strict";

export async function checkMatch(page) {
  await page.locator(".match:not(.introducing) .controls").waitFor();
  assert.equal(await page.locator(".desk").count(), 1);
  assert.equal(await page.locator(".score").count(), 1);
  assert.equal(await page.locator(".controls").count(), 1);
  assert.equal(await page.locator(".match input[type=range]").count(), 0);
  for (const name of [/React/, "Pause", "Camera controls"]) {
    assert.equal(await page.getByRole("button", { name }).count(), 1);
  }
  const bounds = await page.locator(".controls button:not(#cameraTools button)").evaluateAll((buttons) =>
    buttons.map((button) => button.getBoundingClientRect().toJSON()),
  );
  for (const [i, r] of bounds.entries()) {
    assert.ok(r.left >= 0 && r.right <= page.viewportSize().width);
    if (i) assert.ok(r.left >= bounds[i - 1].right, "Toolbar controls overlap");
  }
}

// Take the first shot from the actual table. After an AI turn the pen may
// have moved, so probe the desk for a legal grip before dragging the mouse.
export async function pull(page, { side = 0, travel = 105, cancel = false } = {}) {
  const { width, height } = page.viewportSize();
  const portrait = width < height;
  const direction = side ? -1 : 1;
  let x = width / 2 - (portrait ? direction * width * 0.19 : 0);
  let y = height / 2 + (portrait ? 0 : direction * height * 0.175);
  await page.mouse.move(x, y);
  await page.mouse.down();
  if (!(await page.locator(".grip").count())) {
    const pos = await page.evaluate(async () => {
      const desk = document.querySelector(".desk");
      for (let y = 80; y < innerHeight - 60; y += 24) {
        for (let x = 15; x < innerWidth; x += 24) {
          desk.dispatchEvent(new PointerEvent("pointerdown", {
            bubbles: true, pointerId: 1, pointerType: "mouse", button: 0, clientX: x, clientY: y,
          }));
          await Promise.resolve();
          if (document.querySelector(".grip")) return { x, y };
        }
      }
    });
    assert.ok(pos, "No playable pen found");
    ({ x, y } = pos);
  }
  await page.mouse.move(x + (portrait ? direction * travel : 0), y - (portrait ? 0 : direction * travel));
  await page.locator(".desk .meter").waitFor();
  assert.equal(await page.locator(".desk .flickHand").count(), 1);
  if (cancel) await page.mouse.move(x, y);
  await page.mouse.up();
  await page.locator(".grip").waitFor({ state: "detached" });
}

export async function switchCamera(page) {
  const handle = page.getByRole("button", { name: "Camera controls" });
  if (await handle.getAttribute("aria-expanded") !== "true") await handle.click();
  await page.getByRole("button", { name: /Switch to (desk|top) view/ }).click();
}
