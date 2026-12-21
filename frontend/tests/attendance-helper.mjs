// Existing game-flow tests start in a new browser context with an unclaimed day.
export async function dismissRegister(page) {
  await page.getByLabel("Close attendance").click({ timeout: 60000 });
}
