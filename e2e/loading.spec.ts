import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { signInAs, view } from "./sign-in";

/**
 * Loading states on a slow connection. A link prefetches the page's static shell (the skeleton); the
 * dynamic content comes in an RSC request when the link is followed, and holding that request back
 * makes the wait as long as a test needs it. Prefetches are let through, and a test lets them finish
 * (`settle`) before it clicks: without the shell the router has nothing to show while it waits.
 */
async function slowDown(page: Page, path: RegExp, ms: number) {
  await page.route(
    (url) => path.test(url.pathname),
    async (route) => {
      const headers = route.request().headers();
      const prefetch = headers["next-router-prefetch"] || headers["next-router-segment-prefetch"];
      if (headers["rsc"] && !prefetch) await new Promise((resolve) => setTimeout(resolve, ms));
      await route.fallback();
    },
  );
}

/** Waits until the page's prefetches are in. */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
}

/** The loading region of the visible page: a skeleton, or results waiting on a filter. */
function busy(page: Page) {
  return view(page).locator('[aria-busy="true"]');
}

/** Top, left, width and height of the first visible match of each selector in the visible page. */
async function boxes(page: Page, selectors: Record<string, string>) {
  return view(page).evaluate((main, wanted) => {
    const found: Record<string, number[] | null> = {};
    for (const [name, selector] of Object.entries(wanted)) {
      const element = [...main.querySelectorAll(selector)].find((match) => match.getBoundingClientRect().height > 0);
      const box = element?.getBoundingClientRect();
      found[name] = box ? [box.top, box.left, box.width, box.height].map(Math.round) : null;
    }
    return found;
  }, selectors);
}

/** Screenshots in both themes, switched in place so the page keeps the state it is in. */
async function shoot(page: Page, testInfo: TestInfo, name: string) {
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => (document.documentElement.dataset.theme = value), theme);
    const path = testInfo.outputPath(`${name}-${page.viewportSize()?.width}-${theme}.png`);
    await page.screenshot({ path, animations: "disabled" });
    await testInfo.attach(`${name} ${theme}`, { path, contentType: "image/png" });
  }
  await page.evaluate(() => delete document.documentElement.dataset.theme);
}

const LIST = { heading: "h1", filters: ".grid", results: "table, ul", firstRow: "tbody tr, ul > li" };
const DETAIL = { title: ".text-title", photo: ".aspect-\\[4\\/3\\]", price: ".rounded-lg:has(.text-display)" };

/**
 * Records where the skeleton put things, then checks the content put them in the same place: top and
 * left of each, and the width of each but the heading, whose box is as wide as the count line under it.
 */
async function expectNoShift(page: Page, testInfo: TestInfo, selectors: Record<string, string>, label: string) {
  const before = await boxes(page, selectors);
  await expect(busy(page)).toHaveCount(0, { timeout: 15_000 });
  const after = await boxes(page, selectors);
  await testInfo.attach(`${label} positions`, { body: JSON.stringify({ skeleton: before, content: after }, null, 2), contentType: "application/json" });
  for (const name of Object.keys(selectors)) {
    expect(before[name], `${label}: ${name} in the skeleton`).not.toBeNull();
    const [top, left, width] = before[name]!;
    const [newTop, newLeft, newWidth] = after[name]!;
    expect.soft(Math.abs(newTop! - top!), `${label}: ${name} top`).toBeLessThanOrEqual(1);
    expect.soft(Math.abs(newLeft! - left!), `${label}: ${name} left`).toBeLessThanOrEqual(1);
    if (name !== "heading") expect.soft(Math.abs(newWidth! - width!), `${label}: ${name} width`).toBeLessThanOrEqual(1);
  }
}

test("filter changes dim the results with a progress bar until the new rows are in", async ({ page }) => {
  await signInAs(page, "manager");
  await expect(view(page).getByRole("link", { name: /^MB-\d+$/ }).first()).toBeVisible();
  await slowDown(page, /^\/stock$/, 2000);

  await view(page).getByLabel("Status").selectOption("reserved");
  await expect(busy(page)).toBeVisible();
  await expect(view(page).getByTestId("results-pending-bar")).toBeVisible();
  // The old rows stay up, dimmed, rather than giving way to a skeleton.
  await expect(view(page).getByRole("link", { name: /^MB-\d+$/ }).first()).toBeVisible();

  await expect(page).toHaveURL(/status=reserved/);
  await expect(busy(page)).toHaveCount(0, { timeout: 15_000 });
  await expect(view(page).getByTestId("results-pending-bar")).toHaveCount(0);
  await expect(view(page).getByRole("table").getByText("In stock", { exact: true })).toHaveCount(0);
});

for (const [device, viewport] of [
  ["desktop", { width: 1280, height: 900 }],
  ["phone", { width: 375, height: 812 }],
] as const) {
  test.describe(device, () => {
    test.use({ viewport });

    test("skeletons hold the layout and the filter state shows, in light and dark", async ({ page }, testInfo) => {
      test.slow();
      // Screenshots without the Vercel preview toolbar.
      await page.setExtraHTTPHeaders({ "x-vercel-skip-toolbar": "1" });
      await signInAs(page, "manager");

      // The stock list, opened from another page so it loads afresh.
      await page.goto("/stock/receive");
      await settle(page);
      await slowDown(page, /^\/stock$/, 4000);
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Stock" }).click();
      await expect(busy(page)).toBeVisible();
      await shoot(page, testInfo, "skeleton-stock");
      await expectNoShift(page, testInfo, LIST, "stock list");

      // A filter change on the loaded list. Graded B first: the units the @writes specs book in
      // (newest, so at the top) are all New, and the shot should show the demo's own stock.
      await view(page).getByLabel("Condition").selectOption("graded_b");
      await expect(busy(page)).toHaveCount(0, { timeout: 15_000 });
      await view(page).getByLabel("Status").selectOption("in_stock");
      await expect(view(page).getByTestId("results-pending-bar")).toBeVisible();
      await shoot(page, testInfo, "filter-pending");
      await expect(busy(page)).toHaveCount(0, { timeout: 15_000 });

      // A unit's page.
      await page.goto("/stock?q=MB-000001");
      // The table's SKU link on a desktop; on a phone the card's title is the link.
      const link =
        device === "desktop"
          ? view(page).getByRole("link", { name: "MB-000001" })
          : view(page).getByRole("listitem").getByRole("link").first();
      await expect(link).toBeVisible();
      await settle(page);
      await slowDown(page, /^\/stock\/MB-000001$/, 4000);
      await link.click();
      await expect(busy(page)).toBeVisible();
      await shoot(page, testInfo, "skeleton-unit");
      await expectNoShift(page, testInfo, DETAIL, "unit page");
      await expect(view(page).getByText("MB-000001", { exact: true })).toBeVisible();
    });
  });
}

test("reduced motion: no pulse, no sliding bar and no page fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signInAs(page, "manager");
  await page.goto("/stock/receive");
  await settle(page);
  await slowDown(page, /^\/stock$/, 3000);

  // Collects every animation that starts from here on, view transitions included.
  await page.evaluate(() => {
    const seen = new Set<string>();
    (window as unknown as { seenAnimations: Set<string> }).seenAnimations = seen;
    const watch = () => {
      for (const animation of document.getAnimations()) {
        const duration = Number(animation.effect?.getComputedTiming().duration ?? 0);
        if (duration > 0) seen.add(`${(animation as CSSAnimation).animationName ?? "transition"} ${duration}ms`);
      }
      requestAnimationFrame(watch);
    };
    watch();
  });
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Stock" }).click();
  await expect(busy(page)).toBeVisible();
  await expect(busy(page)).toHaveCount(0, { timeout: 15_000 });
  await view(page).getByLabel("Status").selectOption("reserved");
  await expect(view(page).getByTestId("results-pending-bar")).toBeVisible();
  await expect(busy(page)).toHaveCount(0, { timeout: 15_000 });

  const seen = await page.evaluate(() => [...(window as unknown as { seenAnimations: Set<string> }).seenAnimations]);
  expect(seen).toEqual([]);
});
