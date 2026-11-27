import { expect, test, type Page } from "@playwright/test";
import { signInAs, uniqueTitle } from "./sign-in";

/**
 * These change data, so they are tagged `@writes`. Each one books in its own unit with a title of
 * its own and works only on that unit; the nightly demo reset removes them (docs/demo.md).
 */

async function receive(page: Page, title: string, site: string) {
  await page.goto("/stock/receive");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Cost").fill("100");
  await page.getByLabel("Price").fill("249.99");
  await page.getByLabel("Site").selectOption({ label: site });
  await page.getByRole("button", { name: "Book in unit" }).click();
  await expect(page).toHaveURL(/\/stock\/MB-\d+$/);
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
}

test("warehouse receives a unit and moves it @writes", { tag: "@writes" }, async ({ page }) => {
  const title = uniqueTitle("warehouse");
  await signInAs(page, "warehouse");

  await receive(page, title, "Riverside Warehouse");
  await expect(page.getByText("In stock", { exact: true })).toBeVisible();
  await expect(page.getByText("Received at Riverside Warehouse")).toBeVisible();

  await page.getByRole("button", { name: "Move", exact: true }).click();
  await page.getByLabel(/^Move from/).selectOption({ label: "Eastgate" });
  await page.getByRole("button", { name: "Confirm move" }).click();

  await expect(page.getByText("Moved Riverside Warehouse → Eastgate")).toBeVisible();
  await expect(page.getByText("Site", { exact: true }).locator("xpath=following-sibling::dd")).toHaveText("Eastgate");
});

test("manager reprices a unit and sees the event in its history @writes", { tag: "@writes" }, async ({ page }) => {
  const title = uniqueTitle("manager");
  await signInAs(page, "manager");

  await receive(page, title, "Millbrook");
  await page.getByRole("button", { name: "Reprice" }).click();
  await page.getByLabel("New price").fill("199.99");
  await expect(page.getByText(/^Margin at £199\.99/)).toBeVisible();
  await page.getByRole("button", { name: "Save price" }).click();

  await expect(page.getByText("Repriced £249.99 → £199.99")).toBeVisible();
  await expect(page.getByRole("region", { name: "History" }).getByText(/^Dana Okafor/).first()).toBeVisible();
});

test("a refused price shows a message and keeps the panel open @writes", { tag: "@writes" }, async ({ page }) => {
  await signInAs(page, "manager");
  await receive(page, uniqueTitle("refusal"), "Millbrook");

  await page.getByRole("button", { name: "Reprice" }).click();
  await page.getByLabel("New price").fill("not a price");
  await page.getByRole("button", { name: "Save price" }).click();

  await expect(page.getByRole("region", { name: "Actions" }).getByRole("alert")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save price" })).toBeVisible();
  await expect(page.getByText(/^Repriced/)).toHaveCount(0);
});
