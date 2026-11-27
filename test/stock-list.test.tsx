import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StockTable } from "@/components/stock-table";
import { listUnits, parseUnitFilters, type UnitRow } from "@/lib/queries/units";

type Call = { table: string; select?: string };

/** A just-enough PostgREST query builder: records the tables and columns asked for, returns canned rows. */
function fakeClient(calls: Call[]) {
  const units = [
    { id: 1, sku: "MB-000001", title: "Oak table", category: "Tables", condition: "new", status: "in_stock", price_pence: 64900, site_id: 1, site: { name: "Millbrook" } },
    { id: 2, sku: "MB-000002", title: "Velvet sofa", category: "Sofas", condition: "graded_b", status: "reserved", price_pence: 89999, site_id: 2, site: [{ name: "Eastgate" }] },
  ];
  return {
    from(table: string) {
      const call: Call = { table };
      calls.push(call);
      const builder: Record<string, unknown> = {
        select(columns: string) {
          call.select = columns;
          return builder;
        },
        then(resolve: (value: unknown) => unknown) {
          const data = table === "units" ? units : [{ unit_id: 1, cost_pence: 31000 }, { unit_id: 2, cost_pence: 42000 }];
          return resolve({ data, error: null, count: data.length });
        },
      };
      for (const method of ["eq", "or", "order", "range", "in"]) builder[method] = () => builder;
      return builder;
    },
  } as never;
}

describe("listUnits", () => {
  it("never selects cost_pence from units, and skips unit_costs without withCost", async () => {
    const calls: Call[] = [];
    const page = await listUnits(fakeClient(calls), parseUnitFilters({}), { withCost: false });
    expect(calls.map((c) => c.table)).toEqual(["units"]);
    expect(calls[0]?.select).not.toContain("cost");
    expect(page.rows.every((row) => row.costPence === null)).toBe(true);
    expect(page.rows[1]?.siteName).toBe("Eastgate");
    expect(page.total).toBe(2);
  });

  it("reads cost from the unit_costs view when asked", async () => {
    const calls: Call[] = [];
    const page = await listUnits(fakeClient(calls), parseUnitFilters({}), { withCost: true });
    expect(calls.map((c) => c.table)).toEqual(["units", "unit_costs"]);
    expect(calls[0]?.select).not.toContain("cost");
    expect(page.rows.map((row) => row.costPence)).toEqual([31000, 42000]);
  });
});

const rows = (cost: number | null): UnitRow[] => [
  { id: 1, sku: "MB-000001", title: "Oak table", category: "Tables", condition: "new", status: "in_stock", pricePence: 64900, siteId: 1, siteName: "Millbrook", costPence: cost },
];

describe("StockTable", () => {
  it("shows cost and margin when the rows carry a cost", () => {
    const html = renderToStaticMarkup(<StockTable rows={rows(31000)} showCost />);
    expect(html).toContain("Cost");
    expect(html).toContain("£310");
    expect(html).toContain("£339");
    expect(html).toContain("52%");
    expect(html).toContain("New (boxed)");
  });

  it("has no cost or margin anywhere in the markup without it", () => {
    const html = renderToStaticMarkup(<StockTable rows={rows(null)} showCost={false} />);
    expect(html).not.toMatch(/cost|margin/i);
    expect(html).toContain("£649");
    expect(html).toContain("MB-000001");
  });
});
