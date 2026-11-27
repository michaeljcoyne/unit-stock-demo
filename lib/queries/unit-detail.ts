import type { SupabaseClient } from "@supabase/supabase-js";

export type UnitDetail = {
  id: number;
  sku: string;
  title: string;
  category: string;
  condition: string;
  status: string;
  pricePence: number;
  siteId: number;
  siteName: string;
  receivedAt: string;
  /** Set only when the caller asked for cost; null otherwise. */
  costPence: number | null;
};

const UNIT_COLUMNS = "id, sku, title, category, condition, price_pence, status, site_id, created_at, site:sites(name)";

/**
 * One unit by SKU, or null when there is no such unit or the user cannot see it (row-level
 * security makes the two the same). Cost comes from the `unit_costs` view, and only with `withCost`.
 */
export async function getUnitBySku(
  supabase: SupabaseClient,
  sku: string,
  options: { withCost: boolean },
): Promise<UnitDetail | null> {
  const { data: unit, error } = await supabase.from("units").select(UNIT_COLUMNS).eq("sku", sku).maybeSingle();
  if (error) throw new Error(`Could not load unit ${sku}: ${error.message}`);
  if (!unit) return null;

  let costPence: number | null = null;
  if (options.withCost) {
    const { data: cost, error: costError } = await supabase
      .from("unit_costs")
      .select("cost_pence")
      .eq("unit_id", unit.id)
      .maybeSingle();
    if (costError) throw new Error(`Could not load the cost of ${sku}: ${costError.message}`);
    costPence = cost?.cost_pence ?? null;
  }

  const site = Array.isArray(unit.site) ? unit.site[0] : unit.site;
  return {
    id: unit.id,
    sku: unit.sku,
    title: unit.title,
    category: unit.category,
    condition: unit.condition,
    status: unit.status,
    pricePence: unit.price_pence,
    siteId: unit.site_id,
    siteName: site?.name ?? "",
    receivedAt: unit.created_at,
    costPence,
  };
}

/** The changed columns of a history row, as the audit trigger stores them. */
export type UnitState = Partial<{
  sku: string;
  title: string;
  category: string;
  condition: string;
  cost_pence: number;
  price_pence: number;
  status: string;
  site_id: number;
}>;

export type UnitEvent = {
  id: number;
  kind: string;
  /** Display name of who made the change; null when nobody was signed in (seed, migration). */
  actorName: string | null;
  fromState: UnitState | null;
  toState: UnitState;
  at: string;
};

/**
 * A unit's history, oldest first, from the `unit_history` view (which drops cost from the states
 * for sales). Who made each change is looked up in `staff_profiles`, which all staff can read.
 */
export async function listUnitHistory(supabase: SupabaseClient, unitId: number): Promise<UnitEvent[]> {
  const { data, error } = await supabase
    .from("unit_history")
    .select("id, kind, actor, from_state, to_state, at")
    .eq("unit_id", unitId)
    .order("at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw new Error(`Could not load unit history: ${error.message}`);
  const events = data ?? [];

  const actorIds = [...new Set(events.map((event) => event.actor).filter((id): id is string => Boolean(id)))];
  const names = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: profiles, error: profileError } = await supabase
      .from("staff_profiles")
      .select("user_id, display_name")
      .in("user_id", actorIds);
    if (profileError) throw new Error(`Could not load staff names: ${profileError.message}`);
    for (const profile of profiles ?? []) names.set(profile.user_id, profile.display_name);
  }

  return events.map((event) => ({
    id: event.id,
    kind: event.kind,
    actorName: event.actor ? (names.get(event.actor) ?? null) : null,
    fromState: event.from_state,
    toState: event.to_state,
    at: event.at,
  }));
}
