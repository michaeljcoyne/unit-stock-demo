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

/**
 * Types a username and password on `/login`, submits, and waits for `outcome` to hold. Right after
 * `goto("/login")` the page holds two forms: the Suspense fallback and the streamed copy, which React
 * swaps in a moment later. A fill into the fallback is lost with it and the `required` fields of the new
 * form are empty, so no sign-in is sent. The whole fill-submit-assert runs under `toPass()` and starts
 * again against whichever form is there.
 */
export async function signInWithPassword(
  page: Page,
  username: string,
  password: string,
  outcome: () => Promise<void>,
) {
  await expect(async () => {
    await view(page).getByLabel("Username").fill(username);
    await view(page).getByLabel("Password").fill(password);
    await view(page).getByRole("button", { name: "Sign in", exact: true }).click();
    await outcome();
  }).toPass({ timeout: 20_000 });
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
