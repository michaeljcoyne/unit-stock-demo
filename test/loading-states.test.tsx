import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HeaderSessionSkeleton, StockListSkeleton, UnitDetailSkeleton } from "@/components/skeletons";
import { StockResults } from "@/components/stock-pending";
import { ROLE_HINT_STORAGE_KEY, roleHintScript } from "@/lib/role-hint";

/** The text a test or a screen reader could find: tags and attributes stripped. */
function textOf(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

describe("loading skeletons", () => {
  it("the stock list is a busy region with the real heading and nothing else to read", () => {
    const html = renderToStaticMarkup(<StockListSkeleton />);
    expect(html).toMatch(/^<div aria-busy="true"/);
    // Sample text is CSS-generated, so a page-wide getByText("In stock") never lands on a skeleton.
    expect(textOf(html)).toBe("Loading stock… Stock");
    expect(html.match(/<tr class="border-b border-line last:border-b-0"/g)).toHaveLength(8);
    expect(html.match(/<li class="rounded-lg/g)).toHaveLength(8);
  });

  it("hides the manager's cost columns unless the role hint says manager, and the Receive button from sales", () => {
    const html = renderToStaticMarkup(<StockListSkeleton />);
    expect(html.match(/hidden [^"]*as-manager:table-cell/g)).toHaveLength(2 + 2 * 8);
    expect(html).toMatch(/class="[^"]*as-sales:hidden/);
  });

  it("the unit page is a busy region with nothing to read", () => {
    const html = renderToStaticMarkup(<UnitDetailSkeleton />);
    expect(html).toMatch(/^<div aria-busy="true"/);
    expect(textOf(html)).toBe("Loading unit…");
    expect(html).toContain('data-bone="Cobham recliner armchair, charcoal"');
  });

  it("the header placeholder is hidden from assistive tech", () => {
    const html = renderToStaticMarkup(<HeaderSessionSkeleton />);
    expect(textOf(html)).toBe("");
    expect(html.match(/^<div aria-hidden="true"|<\/div><div aria-hidden="true"/g)).toHaveLength(2);
  });

  it("pulses only when the visitor has not asked for reduced motion", () => {
    const html = [<StockListSkeleton key="list" />, <UnitDetailSkeleton key="unit" />, <HeaderSessionSkeleton key="header" />]
      .map((node) => renderToStaticMarkup(node))
      .join("");
    expect(html).toContain("motion-safe:animate-pulse");
    expect(html.replace(/motion-safe:animate-pulse/g, "")).not.toContain("animate-");
  });
});

describe("StockResults", () => {
  it("is not busy or dimmed, and has no progress bar, while nothing is loading", () => {
    const html = renderToStaticMarkup(
      <StockResults>
        <p>rows</p>
      </StockResults>,
    );
    expect(html).toMatch(/^<div aria-busy="false"/);
    expect(html).not.toContain("opacity-60");
    expect(html).not.toContain("results-pending-bar");
    expect(html).toContain("<p>rows</p>");
  });
});

describe("roleHintScript", () => {
  function run(stored: string | null, storage: "ok" | "blocked" = "ok") {
    const dataset: Record<string, string> = {};
    const localStorage = {
      getItem(key: string) {
        if (storage === "blocked") throw new Error("SecurityError");
        return key === ROLE_HINT_STORAGE_KEY ? stored : null;
      },
    };
    new Function("localStorage", "document", roleHintScript)(localStorage, { documentElement: { dataset } });
    return dataset.role;
  }

  it("puts a stored role on <html> before first paint", () => {
    expect(run("manager")).toBe("manager");
    expect(run("sales")).toBe("sales");
  });

  it("ignores anything that is not a role, and blocked storage", () => {
    expect(run("admin")).toBeUndefined();
    expect(run(null)).toBeUndefined();
    expect(run("manager", "blocked")).toBeUndefined();
  });
});
