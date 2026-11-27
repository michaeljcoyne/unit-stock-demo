import { z } from "zod";
import { parsePounds } from "@/lib/money";
import { UNIT_CATEGORIES, UNIT_CONDITIONS } from "@/lib/queries/units";

export const MAX_TITLE_LENGTH = 120;

export const SALES_REFUSED = "Sales can't book in stock. Ask a manager or the warehouse team.";

export const MISSING_MONEY = "Enter a cost and a price.";

/** The book-in form as the browser sends it: every field is text, money is typed in pounds. */
const pence = z.string().transform((text) => parsePounds(text)).pipe(z.number({ error: MISSING_MONEY }));

export const receiveSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Add a title.")
    .max(MAX_TITLE_LENGTH, `Keep the title to ${MAX_TITLE_LENGTH} characters.`),
  category: z.enum(UNIT_CATEGORIES, { error: "Choose a category." }),
  condition: z.enum(UNIT_CONDITIONS, { error: "Choose a condition." }),
  cost: pence,
  price: pence,
  site: z
    .string()
    .regex(/^[1-9]\d{0,4}$/, "Choose a site.")
    .transform(Number),
});

export type ReceiveInput = {
  title: string;
  category: (typeof UNIT_CATEGORIES)[number];
  condition: (typeof UNIT_CONDITIONS)[number];
  costPence: number;
  pricePence: number;
  siteId: number;
};

export type ReceiveParse = { ok: true; input: ReceiveInput } | { ok: false; error: string };

const FIELDS = ["title", "category", "condition", "cost", "price", "site"] as const;

/**
 * Checks the submitted form and converts pounds to pence. A missing or non-text field counts as
 * empty. On failure the error is the one message to show: the first field, in form order, that is wrong.
 */
export function parseReceiveForm(formData: FormData): ReceiveParse {
  const raw = Object.fromEntries(
    FIELDS.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  );
  const result = receiveSchema.safeParse(raw);
  if (result.success) {
    const { title, category, condition, cost, price, site } = result.data;
    return { ok: true, input: { title, category, condition, costPence: cost, pricePence: price, siteId: site } };
  }
  const first = [...result.error.issues].sort(
    (a, b) => FIELDS.indexOf(a.path[0] as (typeof FIELDS)[number]) - FIELDS.indexOf(b.path[0] as (typeof FIELDS)[number]),
  )[0];
  return { ok: false, error: first?.message ?? "Check the form and try again." };
}
