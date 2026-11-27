import type { TestDb, Tx } from "./harness";

// Shared data for the RLS and stock function tests: the three Millbrook sites, one staff member
// per role, a signed-in user with no staff profile, and units inserted as the superuser.

export type Sites = { millbrook: number; eastgate: number; riverside: number };
export type Staff = { manager: string; sales: string; warehouse: string; stranger: string };
export type StaffRole = keyof Staff;

export type UnitRow = {
  id: number;
  sku: string;
  status: string;
  site_id: number;
  price_pence: number;
  cost_pence: number;
};

export const COST_PENCE = 12000;
export const PRICE_PENCE = 24900;

export async function seedStaff(t: TestDb): Promise<{ sites: Sites; staff: Staff }> {
  const siteRows = await t.db.query<{ id: number }>(
    `insert into public.sites (code, name, kind) values
       ('MIL', 'Millbrook', 'store'), ('EAS', 'Eastgate', 'store'), ('RIV', 'Riverside Warehouse', 'warehouse')
     returning id`,
  );
  const [millbrook, eastgate, riverside] = siteRows.rows.map((r) => r.id) as [number, number, number];

  const userRows = await t.db.query<{ id: string }>(
    `insert into auth.users (email) values
       ('morgan@staff.millbrook.invalid'), ('sam@staff.millbrook.invalid'),
       ('wren@staff.millbrook.invalid'), ('casey@example.invalid')
     returning id`,
  );
  const [manager, sales, warehouse, stranger] = userRows.rows.map((r) => r.id) as [string, string, string, string];

  await t.db.query(
    `insert into public.staff_profiles (user_id, username, display_name, role, site_id) values
       ($1, 'morgan', 'Morgan Hale', 'manager', null),
       ($2, 'sam', 'Sam Ortiz', 'sales', $4),
       ($3, 'wren', 'Wren Doyle', 'warehouse', $5)`,
    [manager, sales, warehouse, millbrook, riverside],
  );

  return { sites: { millbrook, eastgate, riverside }, staff: { manager, sales, warehouse, stranger } };
}

/** Inserts a unit as the superuser, which bypasses RLS and role checks (not the state machine). */
export async function insertUnit(t: TestDb, siteId: number, status = "in_stock"): Promise<UnitRow> {
  const res = await t.db.query<UnitRow>(
    `insert into public.units (title, category, condition, cost_pence, price_pence, site_id, status)
     values ('Oak dining table', 'Tables', 'ex_display', $1, $2, $3, $4)
     returning id, sku, status, site_id, price_pence, cost_pence`,
    [COST_PENCE, PRICE_PENCE, siteId, status],
  );
  return res.rows[0]!;
}

export async function getUnit(t: TestDb, id: number): Promise<UnitRow> {
  const res = await t.db.query<UnitRow>(
    "select id, sku, status, site_id, price_pence, cost_pence from public.units where id = $1",
    [id],
  );
  return res.rows[0]!;
}

export async function eventKinds(t: TestDb, unitId: number): Promise<string[]> {
  const res = await t.db.query<{ kind: string }>(
    "select kind from public.unit_events where unit_id = $1 order by id",
    [unitId],
  );
  return res.rows.map((r) => r.kind);
}

/** "ok" if the promise resolves, else the error's SQLSTATE (US001, 42501, ...). */
export async function outcome(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "ok";
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (!code) throw error;
    return code;
  }
}

/** Runs fn in a transaction as the anon role, as a request with no session would. */
export function asAnon<T>(t: TestDb, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return t.db.transaction(async (tx) => {
    await tx.exec("set local role anon");
    return fn(tx);
  });
}
