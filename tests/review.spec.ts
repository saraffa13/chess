import { test, expect } from "@playwright/test";
test("import, analyze, explore and restore a game", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator(".board piece")).toHaveCount(30);
  await expect(page.locator(".player strong")).toHaveText(["Black", "White"]);
  await expect(page.locator(".move-popup")).toHaveCount(0);
  await page.screenshot({ path: "test-results/desktop.png" });
  await page.getByText("Import PGN").click();
  await page.locator("textarea").fill("invalid");
  await page.getByText("Analyze game").click();
  await expect(page.getByRole("status")).toBeVisible();
  await page
    .locator("textarea")
    .fill('[White "Alice"]\n[Black "Ben"]\n\n1. f3 e5 2. g4 Qh4# 0-1');
  await page.getByText("Analyze game").click();
  await expect(page.locator(".accuracy b").first()).not.toHaveText("—", {
    timeout: 15000,
  });
  await expect(page.locator("progress")).toHaveCount(0);
  await page.getByTitle("Last position").click();
  await expect(page.locator(".evaluation b")).toHaveText("M0");
  await page.getByText("Review moves").click();
  await page.getByLabel("e2", { exact: true }).click();
  await page.getByLabel("e4", { exact: true }).click();
  await expect(page.locator(".move-popup")).toContainText(
    "Best continuation for Black",
  );
  await page.getByText("Exit variation").click();
  await page.reload();
  await page.getByText("Library", { exact: true }).click();
  await page.getByText("Alice vs Ben").click();
  await expect(page.locator(".player").last()).toContainText("Alice");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  expect([401, 503]).toContain((await request.get("/api/games")).status());
  expect(errors).toEqual([]);
});
test("upload PGN and inspect a suggested move", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Import PGN").click();
  await page.locator("input[type=file]").setInputFiles({
    name: "sample.pgn",
    mimeType: "application/x-chess-pgn",
    buffer: Buffer.from(
      '[White "File player"]\n[WhiteElo "1456"]\n[BlackElo "1334"]\n\n1. e4 c5 2. Nf3 d6 *',
    ),
  });
  await page.getByText("Analyze game").click();
  await expect(page.locator(".player").last()).toContainText("File player");
  await expect(page.locator("progress")).toHaveCount(0, { timeout: 15000 });
  await expect(page.locator(".accuracy strong small")).toHaveText([
    "(1456)",
    "(1334)",
  ]);
  await page.getByTitle("Next move").click();
  await expect(page.locator(".move-popup")).toContainText(
    "Best continuation for Black",
  );
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".move-popup")).toContainText(
    "Best continuation for White",
  );
  await expect(page.locator(".move-popup")).toHaveCount(0);
  await page.getByText("Review moves").click();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("aside .detail")).toContainText(
    "Best continuation for Black",
  );
  await expect(page.locator(".arrow")).toBeVisible();
});
