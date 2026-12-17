import { test, expect } from "@playwright/test";
test("username signup, private review, logout and returning sign-in", async ({
  page,
}) => {
  let enabled = false;
  let unavailable = true;
  const saved: unknown[] = [];
  await page.route("**/auth/v1/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path.endsWith("/settings"))
      return route.fulfill({ json: { mailer_autoconfirm: enabled } });
    if (path.endsWith("/logout")) return route.fulfill({ status: 204 });
    const { email, password } = req.postDataJSON();
    expect(email).toBe("tester@players.knightline.invalid");
    expect(password).toBe("demo-only-password");
    return route.fulfill({
      json: {
        access_token: "sample",
        refresh_token: "sample-refresh",
        token_type: "bearer",
        expires_in: 3600,
        user: {
          id: "test-uid",
          email,
          app_metadata: {},
          user_metadata: {},
          aud: "authenticated",
        },
      },
    });
  });
  await page.route("**/api/games", async (route) => {
    expect(route.request().headers().authorization).toBe("Bearer sample");
    if (route.request().method() === "POST") {
      if (unavailable)
        return route.fulfill({
          status: 503,
          json: { error: "Library unavailable." },
        });
      saved.push(route.request().postDataJSON());
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: saved });
  });
  await page.goto("/");
  const signIn = page.getByRole("navigation").getByTitle("Sign in");
  await signIn.click();
  const dialog = page.getByRole("dialog");
  const fill = async () => {
    await dialog.getByLabel("Username").fill("Tester");
    await dialog
      .getByLabel("Password", { exact: true })
      .fill("demo-only-password");
  };
  await dialog.getByText("Create account").click();
  await fill();
  await dialog.locator("form button").click();
  await expect(dialog.getByRole("alert")).toContainText("confirmation");
  enabled = true;
  await dialog.locator("form button").click();
  await expect(page.getByTitle("tester")).toBeVisible();
  await page.getByText("Import PGN").click();
  await page.locator("textarea").fill('[White "Private game"]\n\n1. e4 e5 *');
  await page.getByText("Analyze game").click();
  await expect(page.locator(".warning")).toContainText("Saved on this device");
  await page.reload();
  await expect(page.getByTitle("tester")).toBeVisible();
  await page.getByText("Library", { exact: true }).click();
  unavailable = false;
  await page.getByTitle("Retry upload").click();
  await expect(page.getByTitle("Retry upload")).toHaveCount(0);
  await page.getByTitle("Close").click();
  await expect.poll(() => saved.length).toBe(1);
  await page.getByTitle("tester").click();
  await page.getByText("Sign out").click();
  await expect(signIn).toBeVisible();
  await page.getByText("Library", { exact: true }).click();
  await expect(dialog).not.toContainText("Private game");
  await page.getByTitle("Close").click();
  await signIn.click();
  await fill();
  await dialog.locator("form button").click();
  await expect(page.getByTitle("tester")).toBeVisible();
  await page.getByText("Library", { exact: true }).click();
  await expect(dialog).toContainText("Private game");
});
