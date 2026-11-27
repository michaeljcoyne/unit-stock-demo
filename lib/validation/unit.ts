import { z } from "zod";
import { parsePounds } from "@/lib/money";

/** Same rule as the `units_sku_format` check in the core schema. */
export const SKU_PATTERN = /^MB-[0-9]{6,}$/;

const STALE_FORM = "This form is out of date. Reload the page and try again.";

/** A positive whole number written in digits, as a form posts it; ids are bigint in the database. */
function idField(message: string, maxDigits: number) {
  return z
    .string({ error: message })
    .regex(new RegExp(`^[1-9][0-9]{0,${maxDigits - 1}}$`), { error: message })
    .transform(Number);
}

/** Which unit a stock action is for. The SKU is only used to refresh the unit's page afterwards. */
export const unitRefSchema = z.object({
  unitId: idField(STALE_FORM, 15),
  sku: z.string({ error: STALE_FORM }).regex(SKU_PATTERN, { error: STALE_FORM }),
});

export const moveUnitSchema = unitRefSchema.extend({
  siteId: idField("Choose a site to move the unit to.", 5),
});

const PRICE_MESSAGE = "Enter a price in pounds, like 649 or 649.99.";

/** The new price is typed in pounds and leaves as `pricePence`, an integer. */
export const repriceUnitSchema = unitRefSchema
  .extend({
    price: z.string({ error: PRICE_MESSAGE }).transform((text, ctx) => {
      const pence = parsePounds(text);
      if (pence === null) {
        ctx.addIssue({ code: "custom", message: PRICE_MESSAGE });
        return z.NEVER;
      }
      return pence;
    }),
  })
  .transform(({ price, ...rest }) => ({ ...rest, pricePence: price }));

export type UnitRef = z.output<typeof unitRefSchema>;
export type MoveUnitInput = z.output<typeof moveUnitSchema>;
export type RepriceUnitInput = z.output<typeof repriceUnitSchema>;

export type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Reads a form against a schema: text fields only (a file field reads as missing), and the first
 * problem as one sentence for the form.
 */
export function parseForm<T>(schema: z.ZodType<T>, formData: FormData): Parsed<T> {
  const fields: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string" && !(key in fields)) fields[key] = value;
  }
  const result = schema.safeParse(fields);
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, error: result.error.issues[0]?.message ?? STALE_FORM };
}
