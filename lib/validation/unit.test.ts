import { describe, expect, it } from "vitest";
import { moveUnitSchema, parseForm, repriceUnitSchema, unitRefSchema } from "@/lib/validation/unit";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

const STALE = "This form is out of date. Reload the page and try again.";

describe("unitRefSchema", () => {
  it("reads the unit id as a number and keeps the SKU", () => {
    expect(parseForm(unitRefSchema, form({ unitId: "42", sku: "MB-000042" }))).toEqual({
      ok: true,
      data: { unitId: 42, sku: "MB-000042" },
    });
  });

  it("accepts a SKU wider than six digits", () => {
    expect(parseForm(unitRefSchema, form({ unitId: "1", sku: "MB-1234567" })).ok).toBe(true);
  });

  it.each([
    ["missing", {}],
    ["empty", { unitId: "", sku: "MB-000001" }],
    ["zero", { unitId: "0", sku: "MB-000001" }],
    ["negative", { unitId: "-1", sku: "MB-000001" }],
    ["a decimal", { unitId: "1.5", sku: "MB-000001" }],
    ["exponent notation", { unitId: "1e3", sku: "MB-000001" }],
    ["leading zero", { unitId: "01", sku: "MB-000001" }],
    ["longer than a safe integer", { unitId: "9".repeat(16), sku: "MB-000001" }],
  ])("refuses a unit id that is %s", (_name, fields) => {
    expect(parseForm(unitRefSchema, form(fields))).toEqual({ ok: false, error: STALE });
  });

  it.each(["", "MB-123", "mb-000001", "U-24-0187", "MB-000001/../x", " MB-000001"])(
    "refuses the SKU %j",
    (sku) => {
      expect(parseForm(unitRefSchema, form({ unitId: "1", sku }))).toEqual({ ok: false, error: STALE });
    },
  );

  it("drops fields it does not know", () => {
    const parsed = parseForm(unitRefSchema, form({ unitId: "1", sku: "MB-000001", status: "sold" }));
    expect(parsed).toEqual({ ok: true, data: { unitId: 1, sku: "MB-000001" } });
  });

  it("uses the first value of a repeated field and ignores files", () => {
    const data = form({ unitId: "7", sku: "MB-000007" });
    data.append("unitId", "8");
    data.append("sku", new Blob(["x"]));
    expect(parseForm(unitRefSchema, data)).toEqual({ ok: true, data: { unitId: 7, sku: "MB-000007" } });
  });
});

describe("moveUnitSchema", () => {
  it("reads the target site as a number", () => {
    expect(parseForm(moveUnitSchema, form({ unitId: "3", sku: "MB-000003", siteId: "2" }))).toEqual({
      ok: true,
      data: { unitId: 3, sku: "MB-000003", siteId: 2 },
    });
  });

  it.each(["", "0", "abc", "123456", "-2"])("asks for a site when siteId is %j", (siteId) => {
    expect(parseForm(moveUnitSchema, form({ unitId: "3", sku: "MB-000003", siteId }))).toEqual({
      ok: false,
      error: "Choose a site to move the unit to.",
    });
  });

  it("asks for a site when there is none", () => {
    expect(parseForm(moveUnitSchema, form({ unitId: "3", sku: "MB-000003" }))).toEqual({
      ok: false,
      error: "Choose a site to move the unit to.",
    });
  });
});

describe("repriceUnitSchema", () => {
  it.each([
    ["649", 64900],
    ["649.99", 64999],
    ["£1,234.5", 123450],
    [" 0 ", 0],
  ])("reads %j as %i pence", (price, pricePence) => {
    expect(parseForm(repriceUnitSchema, form({ unitId: "9", sku: "MB-000009", price }))).toEqual({
      ok: true,
      data: { unitId: 9, sku: "MB-000009", pricePence },
    });
  });

  it.each(["", "abc", "-5", "1.234", "99999999", "12,34"])("refuses the price %j", (price) => {
    expect(parseForm(repriceUnitSchema, form({ unitId: "9", sku: "MB-000009", price }))).toEqual({
      ok: false,
      error: "Enter a price in pounds, like 649 or 649.99.",
    });
  });

  it("checks the unit before the price", () => {
    expect(parseForm(repriceUnitSchema, form({ unitId: "x", sku: "MB-000009", price: "x" }))).toEqual({
      ok: false,
      error: STALE,
    });
  });
});
