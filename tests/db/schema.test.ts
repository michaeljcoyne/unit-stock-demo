import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { createTestDb, DB_SETUP_TIMEOUT_MS, migrationFiles, type TestDb } from "./harness";

let t: TestDb;
let siteId: number;
let otherSiteId: number;

type Unit = { id: number; sku: string; status: string };
type UnitEvent = {
  unit_id: number;
  actor: string | null;
  kind: string;
  from_state: Record<string, unknown> | null;
  to_state: Record<string, unknown>;
};

const unitDefaults = {
  title: "Oak dining table",
  category: "Tables",
  condition: "ex_display",
  cost_pence: 12000,
  price_pence: 24900,
};

async function insertUnit(overrides: Record<string, unknown> = {}): Promise<Unit> {
  const row: Record<string, unknown> = { ...unitDefaults, site_id: siteId, ...overrides };
  const cols = Object.keys(row);
  const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
  const res = await t.db.query<Unit>(
    `insert into public.units (${cols.join(", ")}) values (${placeholders}) returning id, sku, status`,
    Object.values(row),
  );
  return res.rows[0]!;
}

async function eventsFor(unitId: number): Promise<UnitEvent[]> {
  const res = await t.db.query<UnitEvent>(
    "select unit_id, actor, kind, from_state, to_state from public.unit_events where unit_id = $1 order by id",
    [unitId],
  );
  return res.rows;
}

beforeAll(async () => {
  t = await createTestDb();
  const sites = await t.db.query<{ id: number }>(
    `insert into public.sites (code, name, kind) values
       ('MIL', 'Millbrook', 'store'), ('RIV', 'Riverside Warehouse', 'warehouse')
     returning id`,
  );
  siteId = sites.rows[0]!.id;
  otherSiteId = sites.rows[1]!.id;
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t?.close();
});

describe("harness", () => {
  it("applies the shim and migrations", async () => {
    const res = await t.db.query<{ name: string }>(
      `select table_name as name from information_schema.tables
       where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`,
    );
    expect(res.rows.map((r) => r.name)).toEqual(["sites", "staff_profiles", "unit_events", "units"]);
  });

  it("asUser runs as authenticated with the user's id", async () => {
    const userId = "6b3c2f8e-1d4a-4c5b-9e7f-0a1b2c3d4e5f";
    const res = await t.asUser(userId, (tx) =>
      tx.query<{ role: string; uid: string }>("select current_user as role, auth.uid() as uid"),
    );
    expect(res.rows[0]).toEqual({ role: "authenticated", uid: userId });
    const after = await t.db.query<{ role: string; uid: string | null }>(
      "select current_user as role, auth.uid() as uid",
    );
    expect(after.rows[0]).toEqual({ role: "postgres", uid: null });
  });

  it("turns RLS on for every public table", async () => {
    const res = await t.db.query<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class
       where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1`,
    );
    expect(res.rows.every((r) => r.relrowsecurity)).toBe(true);
  });
});

describe("units constraints", () => {
  it("rejects negative cost and price", async () => {
    await expect(insertUnit({ cost_pence: -1 })).rejects.toThrow(/units_cost_pence_non_negative/);
    await expect(insertUnit({ price_pence: -1 })).rejects.toThrow(/units_price_pence_non_negative/);
    const unit = await insertUnit();
    await expect(
      t.db.query("update public.units set price_pence = -500 where id = $1", [unit.id]),
    ).rejects.toThrow(/units_price_pence_non_negative/);
  });

  it("accepts zero pence", async () => {
    await expect(insertUnit({ cost_pence: 0, price_pence: 0 })).resolves.toMatchObject({
      status: "in_stock",
    });
  });

  it("rejects non-integer pence", async () => {
    await expect(insertUnit({ price_pence: "249.99" })).rejects.toThrow(/integer/);
  });

  it("rejects an unknown status or condition", async () => {
    await expect(insertUnit({ status: "lost" })).rejects.toThrow(/units_status_valid/);
    await expect(insertUnit({ condition: "broken" })).rejects.toThrow(/units_condition_valid/);
    const unit = await insertUnit();
    await expect(
      t.db.query("update public.units set status = 'archived' where id = $1", [unit.id]),
    ).rejects.toThrow(/units_status_valid/);
  });

  it.each(["new", "ex_display", "graded_b", "graded_c"])("accepts the condition %s", async (condition) => {
    await expect(insertUnit({ condition })).resolves.toMatchObject({ status: "in_stock" });
  });

  it.each(["graded", "Graded B", "graded_a", ""])("rejects the condition %j", async (condition) => {
    await expect(insertUnit({ condition })).rejects.toThrow(/units_condition_valid/);
  });

  it("converts existing graded units to graded_b when the conditions migration runs", async () => {
    const migration = (await migrationFiles()).find((path) => path.endsWith("_unit_conditions.sql"))!;
    const rollback = new Error("rollback");
    const seen: Record<string, unknown>[] = [];
    // Put the table back in its pre-migration shape inside a transaction, run the migration file
    // again, and roll everything back so other tests see the real schema. The old constraint is
    // "not valid" because earlier tests left graded_b rows behind.
    await expect(
      t.db.transaction(async (tx) => {
        await tx.exec(`
          alter table public.units drop constraint units_condition_valid;
          alter table public.units add constraint units_condition_valid
            check (condition in ('new', 'ex_display', 'graded')) not valid;
        `);
        await tx.query(
          "insert into public.units (title, category, condition, cost_pence, price_pence, site_id) values ('Old graded', 'Tables', 'graded', 1, 2, $1)",
          [siteId],
        );
        await tx.exec(await readFile(migration, "utf8"));
        seen.push(...(await tx.query("select condition from public.units where title = 'Old graded'")).rows);
        throw rollback;
      }),
    ).rejects.toBe(rollback);
    expect(seen).toEqual([{ condition: "graded_b" }]);
  });

  it("rejects an unknown site", async () => {
    await expect(insertUnit({ site_id: 999 })).rejects.toThrow(/foreign key/);
  });
});

describe("SKU", () => {
  it("is generated from a sequence in order", async () => {
    const a = await insertUnit();
    const b = await insertUnit();
    expect(a.sku).toMatch(/^MB-\d{6}$/);
    expect(Number(b.sku.slice(3))).toBe(Number(a.sku.slice(3)) + 1);
  });

  it("widens past six digits instead of truncating", async () => {
    await t.db.query("select setval('public.unit_sku_seq', 999999)");
    expect((await insertUnit()).sku).toBe("MB-1000000");
  });

  it("is unique and well-formed", async () => {
    const a = await insertUnit();
    await expect(insertUnit({ sku: a.sku })).rejects.toThrow(/units_sku_key/);
    await expect(insertUnit({ sku: "XX-1" })).rejects.toThrow(/units_sku_format/);
  });
});

describe("staff profiles", () => {
  it("requires a site for sales staff only", async () => {
    const users = await t.db.query<{ id: string }>(
      "insert into auth.users (email) values ('sam@staff.millbrook.invalid'), ('morgan@staff.millbrook.invalid') returning id",
    );
    const [sam, morgan] = users.rows.map((r) => r.id);
    await expect(
      t.db.query(
        "insert into public.staff_profiles (user_id, username, display_name, role) values ($1, 'sam', 'Sam', 'sales')",
        [sam],
      ),
    ).rejects.toThrow(/staff_profiles_sales_has_site/);
    await t.db.query(
      "insert into public.staff_profiles (user_id, username, display_name, role) values ($1, 'morgan', 'Morgan', 'manager')",
      [morgan],
    );
    await expect(
      t.db.query(
        "insert into public.staff_profiles (user_id, username, display_name, role, site_id) values ($1, 'sam', 'Sam', 'cashier', $2)",
        [sam, siteId],
      ),
    ).rejects.toThrow(/staff_profiles_role_valid/);
  });
});

describe("unit events", () => {
  let unit: Unit;

  beforeEach(async () => {
    unit = await insertUnit();
  });

  it("records one 'received' event with the full row on insert", async () => {
    const events = await eventsFor(unit.id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      kind: "received",
      from_state: null,
      to_state: { sku: unit.sku, price_pence: 24900, cost_pence: 12000, status: "in_stock", site_id: siteId },
    });
  });

  // A site value of null stands for "the other site", whose id is only known once beforeAll ran.
  it.each([
    ["repriced", "price_pence", 24900, 19900],
    ["moved", "site_id", null, null],
    ["reserved", "status", "in_stock", "reserved"],
    ["sold", "status", "in_stock", "sold"],
    ["written_off", "status", "in_stock", "written_off"],
    ["edited", "title", "Oak dining table", "Oak table"],
  ])("records exactly one '%s' event with only the changed columns", async (kind, column, from, to) => {
    const before = from ?? siteId;
    const after = to ?? otherSiteId;
    await t.db.query(`update public.units set ${column} = $2 where id = $1`, [unit.id, after]);
    const events = await eventsFor(unit.id);
    expect(events).toHaveLength(2);
    expect(events[1]).toMatchObject({ kind, from_state: { [column]: before }, to_state: { [column]: after } });
  });

  it("records 'released' when a reservation goes back to stock", async () => {
    await t.db.query("update public.units set status = 'reserved' where id = $1", [unit.id]);
    await t.db.query("update public.units set status = 'in_stock' where id = $1", [unit.id]);
    expect((await eventsFor(unit.id)).map((e) => e.kind)).toEqual(["received", "reserved", "released"]);
  });

  it("records one event for an update that changes several columns", async () => {
    await t.db.query(
      "update public.units set price_pence = 9900, site_id = $2, status = 'reserved' where id = $1",
      [unit.id, otherSiteId],
    );
    const events = await eventsFor(unit.id);
    expect(events).toHaveLength(2);
    expect(events[1]).toMatchObject({
      kind: "reserved",
      to_state: { price_pence: 9900, site_id: otherSiteId, status: "reserved" },
    });
  });

  it("records one event per row in a multi-row update", async () => {
    const other = await insertUnit();
    await t.db.query("update public.units set price_pence = price_pence + 100 where id in ($1, $2)", [
      unit.id,
      other.id,
    ]);
    expect(await eventsFor(unit.id)).toHaveLength(2);
    expect(await eventsFor(other.id)).toHaveLength(2);
  });

  it("records nothing for an update that changes nothing", async () => {
    await t.db.query("update public.units set price_pence = price_pence where id = $1", [unit.id]);
    expect(await eventsFor(unit.id)).toHaveLength(1);
  });

  it("does not record an event for a change that is rolled back", async () => {
    await expect(
      t.db.transaction(async (tx) => {
        await tx.query("update public.units set price_pence = 1 where id = $1", [unit.id]);
        throw new Error("abort");
      }),
    ).rejects.toThrow("abort");
    expect(await eventsFor(unit.id)).toHaveLength(1);
  });

  it("records the acting user from the JWT claims", async () => {
    const actor = "0f1e2d3c-4b5a-4968-8776-a5b4c3d2e1f0";
    await t.db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: actor })]);
      await tx.query("update public.units set price_pence = 100 where id = $1", [unit.id]);
    });
    const events = await eventsFor(unit.id);
    expect(events[0]!.actor).toBeNull();
    expect(events[1]!.actor).toBe(actor);
  });

  it("keeps a unit with history from being deleted", async () => {
    await expect(t.db.query("delete from public.units where id = $1", [unit.id])).rejects.toThrow(
      /unit_events_unit_id_fkey/,
    );
  });
});

describe("unit events are append-only", () => {
  it("refuses update, delete and truncate even for the table owner", async () => {
    await insertUnit();
    await expect(t.db.query("update public.unit_events set kind = 'sold'")).rejects.toThrow(
      /append-only: update/,
    );
    await expect(t.db.query("delete from public.unit_events")).rejects.toThrow(/append-only: delete/);
    await expect(t.db.query("truncate public.unit_events cascade")).rejects.toThrow(/append-only: truncate/);
  });

  it.each(["anon", "authenticated", "service_role"])(
    "grants %s no insert, update, delete or truncate",
    async (role) => {
      const res = await t.db.query<{ privilege: string; granted: boolean }>(
        `select p as privilege, has_table_privilege($1, 'public.unit_events', p) as granted
         from unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) as p`,
        [role],
      );
      expect(res.rows.filter((r) => r.granted)).toEqual([]);
    },
  );

  it("refuses a signed-in user writing events directly", async () => {
    const userId = "6b3c2f8e-1d4a-4c5b-9e7f-0a1b2c3d4e5f";
    for (const sql of [
      "insert into public.unit_events (unit_id, kind, to_state) values (1, 'sold', '{}')",
      "update public.unit_events set kind = 'sold'",
      "delete from public.unit_events",
    ]) {
      await expect(t.asUser(userId, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
    }
  });
});
