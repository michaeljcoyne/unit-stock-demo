import { describe, expect, it } from "vitest";
import {
  formatPence,
  formatPenceShort,
  MAX_PENCE,
  marginPence,
  marginPercent,
  marginSummary,
  parsePounds,
} from "@/lib/money";

describe("formatPence", () => {
  it.each([
    [0, "£0.00"],
    [5, "£0.05"],
    [99, "£0.99"],
    [100, "£1.00"],
    [64900, "£649.00"],
    [123450, "£1,234.50"],
    [100000000, "£1,000,000.00"],
    [MAX_PENCE, "£21,474,836.47"],
    [-5, "-£0.05"],
    [-123450, "-£1,234.50"],
  ])("%i → %s", (pence, text) => {
    expect(formatPence(pence)).toBe(text);
  });

  it("refuses fractional or non-finite amounts", () => {
    expect(() => formatPence(10.5)).toThrow(RangeError);
    expect(() => formatPence(Number.NaN)).toThrow(RangeError);
    expect(() => formatPence(Infinity)).toThrow(RangeError);
  });
});

describe("formatPenceShort", () => {
  it("drops the pence on whole pounds only", () => {
    expect(formatPenceShort(64900)).toBe("£649");
    expect(formatPenceShort(114900)).toBe("£1,149");
    expect(formatPenceShort(64999)).toBe("£649.99");
    expect(formatPenceShort(50)).toBe("£0.50");
    expect(formatPenceShort(0)).toBe("£0");
  });
});

describe("parsePounds", () => {
  it.each([
    ["1,234.50", 123450],
    ["1234.5", 123450],
    ["649", 64900],
    ["649.00", 64900],
    ["0", 0],
    ["0.05", 5],
    [".5", null],
    ["  £ 12.30 ", 1230],
    ["£1,000,000", 100000000],
    ["21474836.47", MAX_PENCE],
  ])("%j → %j", (input, pence) => {
    expect(parsePounds(input)).toBe(pence);
  });

  it.each([
    ["empty", ""],
    ["blank", "   "],
    ["negative", "-5"],
    ["negative with pounds sign", "-£5.00"],
    ["plus sign", "+5"],
    ["three decimals", "1.234"],
    ["bare dot", "."],
    ["trailing dot", "5."],
    ["letters", "twelve"],
    ["mixed letters", "12a"],
    ["misplaced comma", "12,34"],
    ["leading comma", ",123"],
    ["two dots", "1.2.3"],
    ["exponent", "1e3"],
    ["one pence over the database limit", "21474836.48"],
    ["far too large", "99999999999999999999"],
  ])("rejects %s", (_name, input) => {
    expect(parsePounds(input)).toBeNull();
  });

  it("round-trips whatever formatPence prints", () => {
    for (const pence of [0, 1, 99, 100, 123450, 99999999, MAX_PENCE]) {
      expect(parsePounds(formatPence(pence))).toBe(pence);
    }
  });
});

describe("margin", () => {
  it("is price less cost, in pence", () => {
    expect(marginPence(64900, 31000)).toBe(33900);
    expect(marginPence(10000, 12500)).toBe(-2500);
  });

  it("is a whole percentage of the price", () => {
    expect(marginPercent(64900, 31000)).toBe(52);
    expect(marginPercent(13900, 6000)).toBe(57);
    expect(marginPercent(10000, 10000)).toBe(0);
  });

  it("rounds half up and can go negative", () => {
    expect(marginPercent(200, 199)).toBe(1); // 0.5%
    expect(marginPercent(10000, 12500)).toBe(-25);
  });

  it("has no percentage for a free unit", () => {
    expect(marginPercent(0, 0)).toBeNull();
  });
});

describe("marginSummary", () => {
  it("gives the amount, percent of price and multiple of cost", () => {
    expect(marginSummary(32900, 14500)).toEqual({ marginPence: 18400, percentOfPrice: "55.9", multipleOfCost: "2.27" });
  });

  it("goes negative when the price is below cost", () => {
    expect(marginSummary(15000, 20000)).toEqual({ marginPence: -5000, percentOfPrice: "-33.3", multipleOfCost: "0.75" });
  });

  it("leaves out what cannot be divided", () => {
    expect(marginSummary(0, 5000)).toMatchObject({ percentOfPrice: null, multipleOfCost: "0.00" });
    expect(marginSummary(5000, 0)).toMatchObject({ percentOfPrice: "100.0", multipleOfCost: null });
  });
});
