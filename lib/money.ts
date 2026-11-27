/**
 * Money is integer pence everywhere. These helpers convert at the edges only: pence to text for
 * display, typed pounds to pence for forms, and the margin arithmetic the screens share.
 */

/** The largest amount the database `integer` columns hold. */
export const MAX_PENCE = 2_147_483_647;

const POUNDS = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

/** 123450 → "£1,234.50". Always shows pence. */
export function formatPence(pence: number): string {
  if (!Number.isSafeInteger(pence)) throw new RangeError(`Not an integer amount of pence: ${pence}`);
  const sign = pence < 0 ? "-" : "";
  const abs = Math.abs(pence);
  const pounds = Math.trunc(abs / 100);
  const rest = String(abs % 100).padStart(2, "0");
  return `${sign}£${POUNDS.format(pounds)}.${rest}`;
}

/** 64900 → "£649", 64999 → "£649.99": pence only where the amount is not whole (the screens' style). */
export function formatPenceShort(pence: number): string {
  const full = formatPence(pence);
  return pence % 100 === 0 ? full.slice(0, -3) : full;
}

const POUNDS_INPUT = /^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/;

/**
 * "1,234.50" → 123450. Accepts an optional leading £, thousands commas and up to two decimals.
 * Returns null for anything else: empty text, negatives, three decimals, letters, or an amount
 * the database cannot hold.
 */
export function parsePounds(input: string): number | null {
  const text = input.trim().replace(/^£\s*/, "");
  if (!POUNDS_INPUT.test(text)) return null;
  const [whole = "", fraction = ""] = text.replaceAll(",", "").split(".");
  const pence = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(pence) && pence <= MAX_PENCE ? pence : null;
}

/** Price less cost, in pence. Negative when the price is below cost. */
export function marginPence(pricePence: number, costPence: number): number {
  return pricePence - costPence;
}

/** Margin as a whole percentage of the price (rounded half up); null when the price is zero. */
export function marginPercent(pricePence: number, costPence: number): number | null {
  if (pricePence === 0) return null;
  return Math.round((marginPence(pricePence, costPence) * 100) / pricePence);
}

export type MarginSummary = {
  marginPence: number;
  /** Margin as a percentage of the price to one decimal ("55.9"); null when the price is zero. */
  percentOfPrice: string | null;
  /** Price as a multiple of cost to two decimals ("2.27"); null when the cost is zero. */
  multipleOfCost: string | null;
};

/** The receive form's margin readout: the amount, the percentage of price and the multiple of cost. */
export function marginSummary(pricePence: number, costPence: number): MarginSummary {
  const margin = marginPence(pricePence, costPence);
  return {
    marginPence: margin,
    percentOfPrice: pricePence === 0 ? null : ((margin * 100) / pricePence).toFixed(1),
    multipleOfCost: costPence === 0 ? null : (pricePence / costPence).toFixed(2),
  };
}
