import { describe, expect, it } from "vitest";
import { MISSING_MONEY, parseReceiveForm } from "@/lib/validation/receive";

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  const fields = {
    title: "Walnut sideboard, 4-door",
    category: "Storage",
    condition: "graded_b",
    cost: "145",
    price: "329.00",
    site: "3",
    ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("parseReceiveForm", () => {
  it("turns typed pounds into pence and the site into a number", () => {
    expect(parseReceiveForm(form())).toEqual({
      ok: true,
      input: {
        title: "Walnut sideboard, 4-door",
        category: "Storage",
        condition: "graded_b",
        costPence: 14500,
        pricePence: 32900,
        siteId: 3,
      },
    });
  });

  it("trims the title and accepts £ signs and thousands commas", () => {
    const result = parseReceiveForm(form({ title: "  Oak table ", cost: "£1,234.50", price: "£2,000" }));
    expect(result).toMatchObject({ ok: true, input: { title: "Oak table", costPence: 123450, pricePence: 200000 } });
  });

  it("allows a price below cost: the form only warns", () => {
    expect(parseReceiveForm(form({ cost: "200", price: "150" }))).toMatchObject({ ok: true });
  });

  it("asks for a title", () => {
    expect(parseReceiveForm(form({ title: "   " }))).toEqual({ ok: false, error: "Add a title." });
  });

  it("caps the title length", () => {
    const result = parseReceiveForm(form({ title: "x".repeat(121) }));
    expect(result).toEqual({ ok: false, error: "Keep the title to 120 characters." });
  });

  it.each(["", "abc", "-5", "1.234", "99999999999"])("refuses %j as an amount", (bad) => {
    expect(parseReceiveForm(form({ cost: bad }))).toEqual({ ok: false, error: MISSING_MONEY });
    expect(parseReceiveForm(form({ price: bad }))).toEqual({ ok: false, error: MISSING_MONEY });
  });

  it("refuses a category, condition or site that is not offered", () => {
    expect(parseReceiveForm(form({ category: "Lamps" }))).toEqual({ ok: false, error: "Choose a category." });
    expect(parseReceiveForm(form({ condition: "graded" }))).toEqual({ ok: false, error: "Choose a condition." });
    expect(parseReceiveForm(form({ site: "" }))).toEqual({ ok: false, error: "Choose a site." });
    expect(parseReceiveForm(form({ site: "0" }))).toEqual({ ok: false, error: "Choose a site." });
  });

  it("reports the first wrong field in form order", () => {
    expect(parseReceiveForm(form({ title: "", cost: "" }))).toEqual({ ok: false, error: "Add a title." });
    expect(parseReceiveForm(form({ cost: "", site: "" }))).toEqual({ ok: false, error: MISSING_MONEY });
  });

  it("treats missing fields as empty", () => {
    expect(parseReceiveForm(new FormData())).toEqual({ ok: false, error: "Add a title." });
  });
});
