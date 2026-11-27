import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, DB_SETUP_TIMEOUT_MS, type TestDb, type Tx } from "./harness";
import {
  asAnon,
  COST_PENCE,
  eventKinds,
  getUnit,
  insertUnit,
  outcome,
  seedStaff,
  type Sites,
  type Staff,
  type StaffRole,
} from "./fixtures";

// The role matrix: what each staff role can see and do, at their own site and at another one.
// "own" is Millbrook (the sales user's store) and "other" is Eastgate; manager and warehouse cover
// every site, so for them the two columns match.

let t: TestDb;
let sites: Sites;
let staff: Staff;

beforeAll(async () => {
  t = await createTestDb();
  ({ sites, staff } = await seedStaff(t));
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t?.close();
});

const PERMISSION_DENIED = "42501";
const NOT_FOUND = "US001";
const NOT_PERMITTED = "US003";
const NOT_STAFF = "US004";

type Action = "receive" | "move" | "reprice" | "reserve" | "release" | "sell" | "write_off";
type Expected = { own: string; other: string };

const matrix: Record<StaffRole, Record<Action, Expected>> = {
  manager: {
    receive: { own: "ok", other: "ok" },
    move: { own: "ok", other: "ok" },
    reprice: { own: "ok", other: "ok" },
    reserve: { own: "ok", other: "ok" },
    release: { own: "ok", other: "ok" },
    sell: { own: "ok", other: "ok" },
    write_off: { own: "ok", other: "ok" },
  },
  sales: {
    receive: { own: NOT_PERMITTED, other: NOT_PERMITTED },
    move: { own: NOT_PERMITTED, other: NOT_FOUND },
    reprice: { own: NOT_PERMITTED, other: NOT_FOUND },
    reserve: { own: "ok", other: NOT_FOUND },
    release: { own: "ok", other: NOT_FOUND },
    sell: { own: "ok", other: NOT_FOUND },
    write_off: { own: NOT_PERMITTED, other: NOT_FOUND },
  },
  warehouse: {
    receive: { own: "ok", other: "ok" },
    move: { own: "ok", other: "ok" },
    reprice: { own: NOT_PERMITTED, other: NOT_PERMITTED },
    reserve: { own: NOT_PERMITTED, other: NOT_PERMITTED },
    release: { own: NOT_PERMITTED, other: NOT_PERMITTED },
    sell: { own: NOT_PERMITTED, other: NOT_PERMITTED },
    write_off: { own: NOT_PERMITTED, other: NOT_PERMITTED },
  },
  stranger: {
    receive: { own: NOT_STAFF, other: NOT_STAFF },
    move: { own: NOT_FOUND, other: NOT_FOUND },
    reprice: { own: NOT_FOUND, other: NOT_FOUND },
    reserve: { own: NOT_FOUND, other: NOT_FOUND },
    release: { own: NOT_FOUND, other: NOT_FOUND },
    sell: { own: NOT_FOUND, other: NOT_FOUND },
    write_off: { own: NOT_FOUND, other: NOT_FOUND },
  },
};

// What a successful action leaves behind: the unit's status, site and price, and its last event.
const effects: Record<Exclude<Action, "receive">, { from: string; status: string; kind: string }> = {
  move: { from: "in_stock", status: "in_stock", kind: "moved" },
  reprice: { from: "in_stock", status: "in_stock", kind: "repriced" },
  reserve: { from: "in_stock", status: "reserved", kind: "reserved" },
  release: { from: "reserved", status: "in_stock", kind: "released" },
  sell: { from: "in_stock", status: "sold", kind: "sold" },
  write_off: { from: "in_stock", status: "written_off", kind: "written_off" },
};

const NEW_PRICE = 19900;

function callAction(tx: Tx, action: Exclude<Action, "receive">, unitId: number) {
  switch (action) {
    case "move":
      return tx.query("select public.move_unit($1, $2)", [unitId, sites.riverside]);
    case "reprice":
      return tx.query("select public.reprice_unit($1, $2)", [unitId, NEW_PRICE]);
    default:
      return tx.query(`select public.${action}_unit($1)`, [unitId]);
  }
}

const roles = Object.keys(matrix) as StaffRole[];
const cases = roles.flatMap((role) =>
  (Object.keys(matrix[role]) as Action[]).flatMap((action) =>
    (["own", "other"] as const).map((where) => ({ role, action, where, expected: matrix[role][action][where] })),
  ),
);

describe("role matrix", () => {
  it.each(cases)("$role $action at $where site → $expected", async ({ role, action, where, expected }) => {
    const siteId = where === "own" ? sites.millbrook : sites.eastgate;
    const userId = staff[role];

    if (action === "receive") {
      const before = await t.db.query<{ n: number }>("select count(*)::int as n from public.units");
      const result = await outcome(
        t.asUser(userId, (tx) =>
          tx.query("select public.receive_unit('Pine bookcase', 'Storage', 'graded_c', 5000, 9900, $1)", [siteId]),
        ),
      );
      expect(result).toBe(expected);
      const after = await t.db.query<{ n: number }>("select count(*)::int as n from public.units");
      expect(after.rows[0]!.n).toBe(before.rows[0]!.n + (expected === "ok" ? 1 : 0));
      if (expected === "ok") {
        const latest = await t.db.query<{ site_id: number; status: string; actor: string }>(
          `select u.site_id, u.status, e.actor from public.units u
           join public.unit_events e on e.unit_id = u.id
           order by u.id desc limit 1`,
        );
        expect(latest.rows[0]).toEqual({ site_id: siteId, status: "in_stock", actor: userId });
      }
      return;
    }

    const effect = effects[action];
    const unit = await insertUnit(t, siteId, effect.from);
    const kindsBefore = await eventKinds(t, unit.id);

    expect(await outcome(t.asUser(userId, (tx) => callAction(tx, action, unit.id)))).toBe(expected);

    const after = await getUnit(t, unit.id);
    const kinds = await eventKinds(t, unit.id);
    if (expected !== "ok") {
      expect(after).toEqual(unit);
      expect(kinds).toEqual(kindsBefore);
      return;
    }
    expect(after.status).toBe(effect.status);
    expect(after.site_id).toBe(action === "move" ? sites.riverside : siteId);
    expect(after.price_pence).toBe(action === "reprice" ? NEW_PRICE : unit.price_pence);
    expect(kinds).toEqual([...kindsBefore, effect.kind]);
    const actor = await t.db.query<{ actor: string }>(
      "select actor from public.unit_events where unit_id = $1 order by id desc limit 1",
      [unit.id],
    );
    expect(actor.rows[0]!.actor).toBe(userId);
  });
});

describe("raw writes meet the same rules as the functions", () => {
  // :unit is a fresh in-stock Millbrook unit; :eastgate and :millbrook are site ids.
  it.each([
    ["sales reprices their own site's unit", "sales", "update public.units set price_pence = 1 where id = :unit", NOT_PERMITTED],
    ["sales moves a unit out of their site", "sales", "update public.units set site_id = :eastgate where id = :unit", NOT_PERMITTED],
    ["sales writes a unit off", "sales", "update public.units set status = 'written_off' where id = :unit", NOT_PERMITTED],
    ["sales receives a unit", "sales", "insert into public.units (title, category, condition, cost_pence, price_pence, site_id) values ('Stool', 'Seating', 'new', 1, 2, :millbrook)", NOT_PERMITTED],
    ["warehouse sells a unit", "warehouse", "update public.units set status = 'sold' where id = :unit", NOT_PERMITTED],
    ["warehouse reprices a unit", "warehouse", "update public.units set price_pence = 1 where id = :unit", NOT_PERMITTED],
    ["warehouse receives a unit already sold", "warehouse", "insert into public.units (title, category, condition, cost_pence, price_pence, site_id, status) values ('Stool', 'Seating', 'new', 1, 2, :millbrook, 'sold')", PERMISSION_DENIED],
    ["a manager changes cost", "manager", "update public.units set cost_pence = 1 where id = :unit", PERMISSION_DENIED],
    ["a manager renames a unit", "manager", "update public.units set title = 'Renamed' where id = :unit", PERMISSION_DENIED],
    ["a manager changes a SKU", "manager", "update public.units set sku = 'MB-999999' where id = :unit", PERMISSION_DENIED],
    ["a manager deletes a unit", "manager", "delete from public.units where id = :unit", PERMISSION_DENIED],
    ["a manager truncates units", "manager", "truncate public.units cascade", PERMISSION_DENIED],
  ] as const)("refuses: %s", async (_label, role, template, code) => {
    const unit = await insertUnit(t, sites.millbrook);
    const sql = template
      .replace(":unit", String(unit.id))
      .replace(":eastgate", String(sites.eastgate))
      .replace(":millbrook", String(sites.millbrook));
    const count = await t.db.query<{ n: number }>("select count(*)::int as n from public.units");
    expect(await outcome(t.asUser(staff[role], (tx) => tx.query(sql)))).toBe(code);
    expect(await getUnit(t, unit.id)).toEqual(unit);
    expect((await t.db.query<{ n: number }>("select count(*)::int as n from public.units")).rows).toEqual(count.rows);
  });

  it("lets sales change nothing at another site (the rows are invisible)", async () => {
    const unit = await insertUnit(t, sites.eastgate);
    const res = await t.asUser(staff.sales, (tx) =>
      tx.query<{ id: number }>("update public.units set status = 'reserved' where id = $1 returning id", [unit.id]),
    );
    expect(res.rows).toEqual([]);
    expect(await getUnit(t, unit.id)).toEqual(unit);
  });

  it("lets sales reserve with a raw update, as reserve_unit would", async () => {
    const unit = await insertUnit(t, sites.millbrook);
    await t.asUser(staff.sales, (tx) =>
      tx.query("update public.units set status = 'reserved' where id = $1", [unit.id]),
    );
    expect((await getUnit(t, unit.id)).status).toBe("reserved");
  });
});

describe("reading units", () => {
  let own: number;
  let other: number;

  beforeAll(async () => {
    own = (await insertUnit(t, sites.millbrook)).id;
    other = (await insertUnit(t, sites.eastgate)).id;
  });

  const visibleIds = (role: StaffRole) =>
    t.asUser(staff[role], async (tx) => {
      const res = await tx.query<{ id: number }>("select id from public.units where id = any ($1)", [[own, other]]);
      return res.rows.map((r) => r.id).sort((a, b) => a - b);
    });

  it.each([
    ["manager", "both sites"],
    ["warehouse", "both sites"],
    ["sales", "own site"],
    ["stranger", "no"],
  ] as const)("%s sees %s units", async (role, scope) => {
    const expected = { "both sites": [own, other], "own site": [own], no: [] }[scope];
    expect(await visibleIds(role)).toEqual(expected);
  });

  it.each(["manager", "sales", "warehouse", "stranger"] as const)(
    "%s cannot select cost_pence from units, or select *",
    async (role) => {
      for (const sql of ["select cost_pence from public.units", "select * from public.units"]) {
        expect(await outcome(t.asUser(staff[role], (tx) => tx.query(sql)))).toBe(PERMISSION_DENIED);
      }
    },
  );

  it.each([
    ["manager", true],
    ["warehouse", true],
    ["sales", false],
    ["stranger", false],
  ] as const)("%s reads cost through unit_costs: %s", async (role, seesCost) => {
    const res = await t.asUser(staff[role], (tx) =>
      tx.query<{ unit_id: number; cost_pence: number }>(
        "select unit_id, cost_pence from public.unit_costs where unit_id = any ($1) order by unit_id",
        [[own, other]],
      ),
    );
    expect(res.rows).toEqual(
      seesCost
        ? [
            { unit_id: own, cost_pence: COST_PENCE },
            { unit_id: other, cost_pence: COST_PENCE },
          ]
        : [],
    );
  });

  it("sales cannot read cost through the history of a received unit", async () => {
    const history = (role: StaffRole) =>
      t.asUser(staff[role], (tx) =>
        tx.query<{ unit_id: number; kind: string; to_state: Record<string, unknown> }>(
          "select unit_id, kind, to_state from public.unit_history where unit_id = any ($1) order by id",
          [[own, other]],
        ),
      );

    const sales = (await history("sales")).rows;
    expect(sales.map((r) => [r.unit_id, r.kind])).toEqual([[own, "received"]]);
    expect(sales[0]!.to_state).not.toHaveProperty("cost_pence");
    expect(sales[0]!.to_state).toMatchObject({ status: "in_stock", site_id: sites.millbrook });
    expect(JSON.stringify(sales)).not.toContain(String(COST_PENCE));

    for (const role of ["manager", "warehouse"] as const) {
      const rows = (await history(role)).rows;
      expect(rows.map((r) => r.unit_id)).toEqual([own, other]);
      expect(rows[0]!.to_state).toMatchObject({ cost_pence: COST_PENCE });
    }
    expect((await history("stranger")).rows).toEqual([]);
  });

  it.each(["manager", "sales", "warehouse", "stranger"] as const)(
    "%s cannot read unit_events directly",
    async (role) => {
      expect(
        await outcome(t.asUser(staff[role], (tx) => tx.query("select id from public.unit_events"))),
      ).toBe(PERMISSION_DENIED);
    },
  );

  it.each([
    ["manager", 3],
    ["sales", 3],
    ["warehouse", 3],
    ["stranger", 0],
  ] as const)("%s sees %i sites and as many staff profiles", async (role, count) => {
    const res = await t.asUser(staff[role], async (tx) => ({
      sites: (await tx.query("select id from public.sites")).rows.length,
      profiles: (await tx.query("select user_id from public.staff_profiles")).rows.length,
    }));
    expect(res).toEqual({ sites: count, profiles: count });
  });
});

describe("nobody writes the audit trail, the views, sites or profiles directly", () => {
  const writes = [
    "insert into public.unit_events (unit_id, kind, to_state) values (1, 'sold', '{}')",
    "update public.unit_events set kind = 'sold'",
    "delete from public.unit_events",
    "update public.unit_costs set cost_pence = 0",
    "delete from public.unit_costs",
    "insert into public.sites (code, name, kind) values ('NEW', 'New', 'store')",
    "update public.sites set name = 'Renamed'",
    "update public.staff_profiles set role = 'manager'",
    "insert into public.staff_profiles (user_id, username, display_name, role) values (gen_random_uuid(), 'x_user', 'X', 'manager')",
    "delete from public.staff_profiles",
  ];

  it.each(["manager", "sales", "warehouse", "stranger"] as const)("%s is refused every direct write", async (role) => {
    await insertUnit(t, sites.millbrook);
    for (const sql of writes) {
      expect([sql, await outcome(t.asUser(staff[role], (tx) => tx.query(sql)))]).toEqual([sql, PERMISSION_DENIED]);
    }
  });

  // unit_history joins two tables, so Postgres refuses writes to it before checking privileges;
  // the grants themselves are what keep unit_costs (an updatable view) read-only.
  it.each([
    ["authenticated", ["SELECT"]],
    ["anon", []],
  ] as const)("%s holds only %j on the views", async (role, expected) => {
    for (const view of ["public.unit_costs", "public.unit_history"]) {
      const res = await t.db.query<{ privilege: string }>(
        `select p as privilege from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) as p
         where has_table_privilege($1, $2, p)`,
        [role, view],
      );
      expect([view, res.rows.map((r) => r.privilege)]).toEqual([view, expected]);
    }
  });

  it("anon can read nothing and call no stock function", async () => {
    const unit = await insertUnit(t, sites.millbrook);
    for (const sql of [
      "select id from public.units",
      "select id from public.sites",
      "select user_id from public.staff_profiles",
      "select unit_id from public.unit_costs",
      "select id from public.unit_history",
      "select id from public.unit_events",
      `select public.sell_unit(${unit.id})`,
      `select public.receive_unit('Stool', 'Seating', 'new', 1, 2, ${sites.millbrook})`,
      "select private.staff_role()",
    ]) {
      expect([sql, await outcome(asAnon(t, (tx) => tx.query(sql)))]).toEqual([sql, PERMISSION_DENIED]);
    }
    expect(await getUnit(t, unit.id)).toEqual(unit);
  });
});
