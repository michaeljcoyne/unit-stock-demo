"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { stockErrorMessage, type DbError, type StockAction, type StockActionResult } from "@/lib/unit-actions";
import { moveUnitSchema, parseForm, repriceUnitSchema, unitRefSchema, type UnitRef } from "@/lib/validation/unit";

/**
 * The stock actions on a unit's page. Each one checks the user is signed-in staff, validates the
 * form, and calls the matching SQL function (never a raw update). It does not check the role:
 * the functions and row-level security decide, so a form posted by hand meets the same rules as
 * a button. A refusal comes back as one sentence; success refreshes the unit's page and the list.
 */
async function runStockAction<T extends UnitRef>(
  action: StockAction,
  schema: z.ZodType<T>,
  formData: FormData,
  call: (supabase: SupabaseClient, input: T) => PromiseLike<{ error: DbError | null }>,
): Promise<StockActionResult> {
  const staff = await requireStaff();
  const parsed = parseForm(schema, formData);
  if (!parsed.ok) return parsed;

  const supabase = await createClient();
  const { error } = await call(supabase, parsed.data);
  if (error) {
    let currentStatus: string | null = null;
    if (error.code === "US002") {
      // The unit changed under the page: say what it is now, and show the page as it is.
      const { data } = await supabase.from("units").select("status").eq("id", parsed.data.unitId).maybeSingle();
      currentStatus = data?.status ?? null;
      revalidatePath(`/stock/${parsed.data.sku}`);
    } else if (!error.code?.startsWith("US") && error.code !== "42501") {
      console.error(`Stock action ${action} failed`, error);
    }
    return { ok: false, error: stockErrorMessage(action, error, { role: staff.role, currentStatus }) };
  }

  revalidatePath(`/stock/${parsed.data.sku}`);
  revalidatePath("/stock");
  return { ok: true };
}

export async function reserveUnit(formData: FormData): Promise<StockActionResult> {
  return runStockAction("reserve", unitRefSchema, formData, (supabase, { unitId }) =>
    supabase.rpc("reserve_unit", { unit_id: unitId }),
  );
}

export async function releaseUnit(formData: FormData): Promise<StockActionResult> {
  return runStockAction("release", unitRefSchema, formData, (supabase, { unitId }) =>
    supabase.rpc("release_unit", { unit_id: unitId }),
  );
}

export async function sellUnit(formData: FormData): Promise<StockActionResult> {
  return runStockAction("sell", unitRefSchema, formData, (supabase, { unitId }) =>
    supabase.rpc("sell_unit", { unit_id: unitId }),
  );
}

export async function moveUnit(formData: FormData): Promise<StockActionResult> {
  return runStockAction("move", moveUnitSchema, formData, (supabase, { unitId, siteId }) =>
    supabase.rpc("move_unit", { unit_id: unitId, site_id: siteId }),
  );
}

export async function repriceUnit(formData: FormData): Promise<StockActionResult> {
  return runStockAction("reprice", repriceUnitSchema, formData, (supabase, { unitId, pricePence }) =>
    supabase.rpc("reprice_unit", { unit_id: unitId, price_pence: pricePence }),
  );
}

export async function writeOffUnit(formData: FormData): Promise<StockActionResult> {
  return runStockAction("write_off", unitRefSchema, formData, (supabase, { unitId }) =>
    supabase.rpc("write_off_unit", { unit_id: unitId }),
  );
}
