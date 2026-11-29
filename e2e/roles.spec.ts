import { expect, test } from "@playwright/test";
import { openFirstUnit, signInAs, signInWithPassword, view } from "./sign-in";

test.describe("sign in", () => {
  test("a signed-out visitor is sent to the sign-in page", async ({ page }) => {
    await page.goto("/stock");
    await expect(page).toHaveURL(/\/login/);
    await expect(
      view(page).getByRole("heading", { name: "Sign in" }),
    ).toBeVisible();
  });

  test("a wrong password is refused with a message", async ({ page }) => {
    await page.goto("/login");
    await signInWithPassword(page, "demo_manager", "not-the-password", () =>
      expect(view(page).getByText("Wrong username or password.")).toBeVisible({
        timeout: 3000,
      }),
    );
    await expect(page).toHaveURL(/\/login/);
  });

  test("the demo accounts' username and password work", async ({ page }) => {
    await page.goto("/login");
    await signInWithPassword(page, "demo_manager", "millbrook-demo-2026", () =>
      expect(
        view(page).getByRole("heading", { name: "Stock", level: 1 }),
      ).toBeVisible({ timeout: 3000 }),
    );
  });

  test("signing out ends the session", async ({ page }) => {
    await signInAs(page, "sales");
    await page.getByRole("button", { name: /^Sign out/ }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/stock");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("manager", () => {
  test("sees cost and margin, and can reprice and write off", async ({
    page,
  }) => {
    await signInAs(page, "manager");
    await expect(
      view(page).getByRole("columnheader", { name: "Cost" }),
    ).toBeVisible();
    await expect(
      view(page).getByRole("columnheader", { name: "Margin" }),
    ).toBeVisible();

    await openFirstUnit(page, "in_stock");
    await expect(view(page).getByText("Margin", { exact: true })).toBeVisible();
    await expect(
      view(page).getByRole("button", { name: "Reprice" }),
    ).toBeVisible();
    await expect(
      view(page).getByRole("button", { name: "Write off" }),
    ).toBeVisible();
  });
});

test.describe("sales", () => {
  test("sees no cost and has no reprice or write off", async ({ page }) => {
    await signInAs(page, "sales");
    await expect(
      view(page).getByRole("columnheader", { name: "Cost" }),
    ).toHaveCount(0);
    await expect(
      view(page).getByRole("columnheader", { name: "Margin" }),
    ).toHaveCount(0);

    await openFirstUnit(page, "in_stock");
    await expect(view(page).getByText("Cost", { exact: true })).toHaveCount(0);
    await expect(view(page).getByText("Margin", { exact: true })).toHaveCount(
      0,
    );
    await expect(
      view(page).getByRole("button", { name: "Reserve" }),
    ).toBeVisible();
    await expect(
      view(page).getByRole("button", { name: "Reprice" }),
    ).toHaveCount(0);
    await expect(
      view(page).getByRole("button", { name: "Write off" }),
    ).toHaveCount(0);
    await expect(
      view(page).getByText("Pricing and write-offs are handled by a manager."),
    ).toBeVisible();
  });

  test("is limited to one site and cannot receive stock", async ({ page }) => {
    await signInAs(page, "sales");
    await expect(
      view(page).getByRole("combobox", { name: "Site" }),
    ).toBeDisabled();
    // The Receive link lives in the header nav, outside <main>, so this one is page-wide on purpose.
    await expect(
      page
        .getByRole("navigation", { name: "Main" })
        .getByRole("link", { name: "Receive" }),
    ).toHaveCount(0);
    await expect(
      view(page).getByRole("link", { name: "Receive stock" }),
    ).toHaveCount(0);
  });
});

test.describe("warehouse", () => {
  test("can receive and move, but not sell or reprice", async ({ page }) => {
    await signInAs(page, "warehouse");
    await expect(
      view(page).getByRole("link", { name: "Receive stock" }),
    ).toBeVisible();
    await expect(
      view(page).getByRole("columnheader", { name: "Cost" }),
    ).toHaveCount(0);

    await openFirstUnit(page, "in_stock");
    await expect(
      view(page).getByRole("button", { name: "Move" }),
    ).toBeVisible();
    await expect(view(page).getByRole("button", { name: "Sell" })).toHaveCount(
      0,
    );
    await expect(
      view(page).getByRole("button", { name: "Reprice" }),
    ).toHaveCount(0);
  });
});

test.describe("header", () => {
  test("the Unit Stock logo goes back to the stock list", async ({ page }) => {
    await signInAs(page, "sales");
    await openFirstUnit(page, "in_stock");
    await page
      .getByRole("link", { name: /Unit Stock, go to the stock list/ })
      .click();
    await expect(page).toHaveURL(/\/stock$/);
  });
});
