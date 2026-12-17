import { test, expect } from "@playwright/test";
test("mobile board spans screen with feedback above and evaluation below", async ({
  page,
}) => {
  await page.goto("/");
  const board = page.locator(".board"),
    bar = page.locator(".bar");
  for (const width of [320, 390, 430, 768]) {
    await page.setViewportSize({ width, height: 850 });
    const box = await board.boundingBox(),
      meter = await bar.boundingBox();
    expect(box?.x).toBe(0);
    expect(box?.width).toBe(width);
    expect(box?.height).toBe(width);
    expect(meter?.width).toBe(width);
    expect(meter?.y).toBe(box!.y + width);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTitle("Next move").click();
  const popup = page.locator(".move-popup");
  await expect(popup).toBeVisible();
  expect((await popup.boundingBox())!.y).toBeLessThan(
    (await board.boundingBox())!.y,
  );
  await page.getByTitle("Flip board").click();
  await expect(bar).toHaveClass(/reverse/);
  await page.screenshot({ path: "test-results/phone-popup.png" });
  await page.getByRole("button", { name: "Moves", exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByTitle("Last position").click();
  const note = page.locator(".left>.detail");
  await expect(note).toBeVisible();
  expect((await note.boundingBox())!.y).toBeLessThan(
    (await board.boundingBox())!.y,
  );
  await expect(page.locator("aside>.detail")).toBeHidden();
  await page.screenshot({ path: "test-results/phone-review.png" });
  await page.locator(".sq.lit:has(.badge)").click();
  await expect(popup).toContainText("Rc2#");
  await expect(popup.locator(".detail")).toHaveCSS(
    "background-color",
    "rgb(22, 41, 65)",
  );
  await expect(popup).toHaveCount(0);
  await page.locator(".moves .selected").click();
  await expect(popup).toBeVisible();
  await expect(popup).toContainText("Rc2#");
  await expect(page.locator(".controls > b")).toHaveText("82 / 82");
  await page.setViewportSize({ width: 1280, height: 900 });
  expect((await bar.boundingBox())!.height).toBe(
    (await board.boundingBox())!.height,
  );
  await expect(page.locator("aside>.detail")).toBeVisible();
});
