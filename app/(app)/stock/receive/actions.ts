"use server";

import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseReceiveForm, SALES_REFUSED } from "@/lib/validation/receive";

export type ReceiveState = { error: string } | null;

/**
 * Books in one unit through the `receive_unit` database function, then opens the new unit.
 * The database decides who may receive (SQLSTATE US003); the sales check here only gives the
 * same refusal without a round trip. Returns an error for the form, or redirects on success.
 */
export async function receiveUnit(_previous: ReceiveState, formData: FormData): Promise<ReceiveState> {
  const staff = await requireStaff();
  if (staff.role === "sales") return { error: SALES_REFUSED };

  const parsed = parseReceiveForm(formData);
  if (!parsed.ok) return { error: parsed.error };
  const { title, category, condition, costPence, pricePence, siteId } = parsed.input;

  const supabase = await createClient();
  const { data: sku, error } = await supabase.rpc("receive_unit", {
    title,
    category,
    condition,
    cost_pence: costPence,
    price_pence: pricePence,
    site_id: siteId,
  });
  if (error) {
    if (error.code === "US003") return { error: SALES_REFUSED };
    if (error.code === "US005") return { error: "The database refused those details. Check the form and try again." };
    return { error: "Could not book in the unit right now. Try again shortly." };
  }
  if (typeof sku !== "string") return { error: "Could not book in the unit right now. Try again shortly." };

  redirect(`/stock/${encodeURIComponent(sku)}`);
}
