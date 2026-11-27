import { expect, test } from "@playwright/test";
import { openFirstUnit, signInAs } from "./sign-in";

test.describe("sign in", () => {
  test("a signed-out visitor is sent to the sign-in page", async ({ page }) => {
    await page.goto("/stock");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  test("a wrong password is refused with a message", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill("demo_manager");
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Wrong username or password.")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("the demo accounts' username and password work", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill("demo_manager");
    await page.getByLabel("Password").fill("millbrook-demo-2026");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Stock", level: 1 })).toBeVisible();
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
  test("sees cost and margin, and can reprice and write off", async ({ page }) => {
    await signInAs(page, "manager");
    await expect(page.getByRole("columnheader", { name: "Cost" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Margin" })).toBeVisible();

    await openFirstUnit(page, "in_stock");
    await expect(page.getByText("Margin", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reprice" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Write off" })).toBeVisible();
  });
});

test.describe("sales", () => {
  test("sees no cost and has no reprice or write off", async ({ page }) => {
    await signInAs(page, "sales");
    await expect(page.getByRole("columnheader", { name: "Cost" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "Margin" })).toHaveCount(0);

    await openFirstUnit(page, "in_stock");
    await expect(page.getByText("Cost", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Margin", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reserve" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reprice" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Write off" })).toHaveCount(0);
    await expect(page.getByText("Pricing and write-offs are handled by a manager.")).toBeVisible();
  });

  test("is limited to one site and cannot receive stock", async ({ page }) => {
    await signInAs(page, "sales");
    await expect(page.getByRole("combobox", { name: "Site" })).toBeDisabled();
    await expect(page.getByRole("link", { name: "Receive" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Receive stock" })).toHaveCount(0);
  });
});

test.describe("warehouse", () => {
  test("can receive and move, but not sell or reprice", async ({ page }) => {
    await signInAs(page, "warehouse");
    await expect(page.getByRole("link", { name: "Receive stock" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Cost" })).toHaveCount(0);

    await openFirstUnit(page, "in_stock");
    await expect(page.getByRole("button", { name: "Move" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sell" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reprice" })).toHaveCount(0);
  });
});
