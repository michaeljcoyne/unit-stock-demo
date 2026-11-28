import { expect, type Page } from "@playwright/test";

export type Role = "manager" | "sales" | "warehouse";

const LABELS: Record<Role, string> = { manager: "Manager", sales: "Sales", warehouse: "Warehouse" };

/**
 * The page the visitor is looking at. `cacheComponents` makes Next keep the previous route mounted but
 * hidden after a client navigation, so a locator on the whole page can match the hidden copy too and
 * Playwright's strict mode refuses it. Scope page-content locators to this instead: `view(page).getByText(...)`.
 */
export function view(page: Page) {
  return page.locator("main").filter({ visible: true });
}

/** Signs in with the sign-in page's one-click demo button and waits for the stock list. */
export async function signInAs(page: Page, role: Role) {
  await page.goto("/login");
  await page.getByRole("button", { name: `Try the demo as ${LABELS[role]}` }).click();
  await expect(page.getByRole("heading", { name: "Stock", level: 1 })).toBeVisible();
}

/** A title no seeded unit has, so a spec finds the unit it booked in and nothing else. */
export function uniqueTitle(label: string): string {
  return `E2E ${label} ${Date.now().toString(36)}`;
}

/** Opens the first unit on the list that has the given status (the list is already filtered by it). */
export async function openFirstUnit(page: Page, status: "in_stock" | "reserved") {
  await page.goto(`/stock?status=${status}`);
  const link = view(page).getByRole("link", { name: /^MB-\d+$/ }).first();
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/stock\/MB-\d+$/);
}
