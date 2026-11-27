import { describe, expect, it } from "vitest";
import { hasActiveFilters, parseUnitFilters, searchFilter } from "@/lib/queries/units";

describe("parseUnitFilters", () => {
  it("reads every filter from the search params", () => {
    expect(
      parseUnitFilters({ site: "2", status: "reserved", category: "Sofas", condition: "graded_b", q: " oak  table ", page: "3" }),
    ).toEqual({ site: 2, status: "reserved", category: "Sofas", condition: "graded_b", search: "oak table", page: 3 });
  });

  it("defaults to no filters on page 1", () => {
    expect(parseUnitFilters({})).toEqual({ site: null, status: null, category: null, condition: null, search: "", page: 1 });
  });

  it("drops values it does not recognise", () => {
    const filters = parseUnitFilters({ site: "abc", status: "lost", condition: "graded", page: "-4", category: "  " });
    expect(filters).toEqual({ site: null, status: null, category: null, condition: null, search: "", page: 1 });
  });

  it("takes the first of a repeated param and caps the search length", () => {
    expect(parseUnitFilters({ status: ["sold", "reserved"] }).status).toBe("sold");
    expect(parseUnitFilters({ q: "x".repeat(200) }).search).toHaveLength(60);
  });
});

describe("hasActiveFilters", () => {
  it("ignores the page number", () => {
    expect(hasActiveFilters(parseUnitFilters({ page: "2" }))).toBe(false);
    expect(hasActiveFilters(parseUnitFilters({ q: "oak" }))).toBe(true);
    expect(hasActiveFilters(parseUnitFilters({ status: "sold" }))).toBe(true);
  });
});

describe("searchFilter", () => {
  it("searches SKU, title and category", () => {
    expect(searchFilter("oak")).toBe("sku.ilike.*oak*,title.ilike.*oak*,category.ilike.*oak*");
  });

  it("is null for empty text or text that is only syntax", () => {
    expect(searchFilter("")).toBeNull();
    expect(searchFilter(' ,()%_*"\\ ')).toBeNull();
  });

  it("cannot inject another filter or a wildcard", () => {
    const filter = searchFilter("a),status.eq.sold,(b%");
    expect(filter).toBe("sku.ilike.*a status.eq.sold b*,title.ilike.*a status.eq.sold b*,category.ilike.*a status.eq.sold b*");
    // Three conditions only: nothing the user typed became a separate one.
    expect(filter?.split(",")).toHaveLength(3);
  });
});
