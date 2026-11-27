import type { SupabaseClient } from "@supabase/supabase-js";

export const UNIT_STATUSES = ["in_stock", "reserved", "sold", "written_off"] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const UNIT_CONDITIONS = ["new", "ex_display", "graded_b", "graded_c"] as const;
export type UnitCondition = (typeof UNIT_CONDITIONS)[number];

/** The prototype's category list (docs/design/README.md); the database stores free text. */
export const UNIT_CATEGORIES = ["Sofas", "Chairs", "Tables", "Dining", "Storage", "Beds", "Outdoor"] as const;

export const STATUS_LABELS: Readonly<Record<UnitStatus, string>> = {
  in_stock: "In stock",
  reserved: "Reserved",
  sold: "Sold",
  written_off: "Written off",
};

export const CONDITION_LABELS: Readonly<Record<UnitCondition, string>> = {
  new: "New (boxed)",
  ex_display: "Ex-display",
  graded_b: "Graded B",
  graded_c: "Graded C",
};

/** The label for a condition; an unknown value shows as stored. */
export function conditionLabel(condition: string): string {
  return condition in CONDITION_LABELS ? CONDITION_LABELS[condition as UnitCondition] : condition;
}

export const PAGE_SIZE = 25;
const MAX_SEARCH_LENGTH = 60;

export type UnitFilters = {
  site: number | null;
  status: UnitStatus | null;
  category: string | null;
  condition: UnitCondition | null;
  search: string;
  page: number;
};

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function oneOf<T extends string>(allowed: readonly T[], value: string): T | null {
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/**
 * Reads the stock list's URL search params. Anything unrecognised is dropped rather than
 * rejected, so a stale or hand-edited link still shows a list.
 */
export function parseUnitFilters(params: RawParams): UnitFilters {
  const site = /^[1-9]\d{0,4}$/.test(first(params.site)) ? Number(first(params.site)) : null;
  const category = first(params.category).trim();
  const page = /^[1-9]\d{0,5}$/.test(first(params.page)) ? Number(first(params.page)) : 1;
  return {
    site,
    status: oneOf(UNIT_STATUSES, first(params.status)),
    category: category === "" ? null : category,
    condition: oneOf(UNIT_CONDITIONS, first(params.condition)),
    search: first(params.q).replace(/\s+/g, " ").trim().slice(0, MAX_SEARCH_LENGTH),
    page,
  };
}

/** True when any filter or search text narrows the list (the page number does not count). */
export function hasActiveFilters(filters: UnitFilters): boolean {
  return Boolean(
    filters.site || filters.status || filters.category || filters.condition || filters.search,
  );
}

/**
 * The search text as a PostgREST `or` filter over SKU, title and category. The characters that
 * mean something in that syntax or in LIKE are replaced with spaces, so the text always matches
 * literally; the cost is that a search cannot contain them.
 */
export function searchFilter(search: string): string | null {
  const term = search.replace(/[,()"\\%_*]/g, " ").replace(/\s+/g, " ").trim();
  if (term === "") return null;
  return ["sku", "title", "category"].map((column) => `${column}.ilike.*${term}*`).join(",");
}

export type UnitRow = {
  id: number;
  sku: string;
  title: string;
  category: string;
  condition: string;
  status: string;
  pricePence: number;
  siteId: number;
  siteName: string;
  /** Set only when the caller asked for cost; null otherwise. */
  costPence: number | null;
};

export type UnitPage = {
  rows: UnitRow[];
  /** Units matching the filters (and visible to the user). */
  total: number;
  page: number;
  pageCount: number;
};

const UNIT_COLUMNS = "id, sku, title, category, condition, price_pence, status, site_id, site:sites(name)";

/**
 * One page of units matching the filters, newest first. Which units the user may see is decided by
 * row-level security, so there is no role check here. `cost_pence` is not selectable from `units`;
 * with `withCost` it is read from the `unit_costs` view (the database answers for the caller's
 * role). Only ask for it where the screen shows it: managers.
 */
export async function listUnits(
  supabase: SupabaseClient,
  filters: UnitFilters,
  options: { withCost: boolean },
): Promise<UnitPage> {
  const build = (page: number) => {
    let query = supabase.from("units").select(UNIT_COLUMNS, { count: "exact" });
    if (filters.site) query = query.eq("site_id", filters.site);
    if (filters.status) query = query.eq("status", filters.status);
    if (filters.category) query = query.eq("category", filters.category);
    if (filters.condition) query = query.eq("condition", filters.condition);
    const search = searchFilter(filters.search);
    if (search) query = query.or(search);
    const from = (page - 1) * PAGE_SIZE;
    return query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
  };

  let page = filters.page;
  let result = await build(page);
  // A page past the end (a stale link) is a PostgREST range error: fall back to page 1.
  if (result.error && page > 1) {
    page = 1;
    result = await build(page);
  }
  if (result.error) throw new Error(`Could not load units: ${result.error.message}`);

  const total = result.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (page > pageCount) {
    page = pageCount;
    result = await build(page);
    if (result.error) throw new Error(`Could not load units: ${result.error.message}`);
  }

  const data = result.data ?? [];
  const costs = new Map<number, number>();
  if (options.withCost && data.length > 0) {
    const { data: costRows, error } = await supabase
      .from("unit_costs")
      .select("unit_id, cost_pence")
      .in("unit_id", data.map((unit) => unit.id));
    if (error) throw new Error(`Could not load unit costs: ${error.message}`);
    for (const row of costRows ?? []) costs.set(row.unit_id, row.cost_pence);
  }

  const rows = data.map((unit): UnitRow => {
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
      costPence: costs.get(unit.id) ?? null,
    };
  });

  return { rows, total, page, pageCount };
}

export type SiteOption = { id: number; name: string };

/** The sites the user can see (every signed-in staff member can read `sites`). */
export async function listSites(supabase: SupabaseClient): Promise<SiteOption[]> {
  const { data, error } = await supabase.from("sites").select("id, name").order("id");
  if (error) throw new Error(`Could not load sites: ${error.message}`);
  return data ?? [];
}

/** Every unit the user can see, ignoring filters: the "of N units" in the page heading. */
export async function countVisibleUnits(supabase: SupabaseClient): Promise<number> {
  const { count, error } = await supabase.from("units").select("id", { count: "exact", head: true });
  if (error) throw new Error(`Could not count units: ${error.message}`);
  return count ?? 0;
}
