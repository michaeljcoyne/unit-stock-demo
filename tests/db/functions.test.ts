import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, DB_SETUP_TIMEOUT_MS, type TestDb } from "./harness";
import { eventKinds, getUnit, insertUnit, outcome, PRICE_PENCE, seedStaff, type Sites, type Staff } from "./fixtures";

// The stock functions' state machine and input checks, run as a manager (who may take every
// action) so that only the unit's status decides the outcome.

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

const INVALID_STATUS = "US002";
const INVALID_INPUT = "US005";

type Action = "move" | "reprice" | "reserve" | "release" | "sell" | "write_off";
const statuses = ["in_stock", "reserved", "sold", "written_off"] as const;

// The status each action leaves a unit in, by its status before; missing means refused.
const transitions: Record<Action, Partial<Record<(typeof statuses)[number], string>>> = {
  move: { in_stock: "in_stock", reserved: "reserved" },
  reprice: { in_stock: "in_stock" },
  reserve: { in_stock: "reserved" },
  release: { reserved: "in_stock" },
  sell: { in_stock: "sold", reserved: "sold" },
  write_off: { in_stock: "written_off" },
};

function sqlFor(action: Action, unitId: number): [string, unknown[]] {
  if (action === "move") return ["select public.move_unit($1, $2)", [unitId, sites.eastgate]];
  if (action === "reprice") return ["select public.reprice_unit($1, $2)", [unitId, 9900]];
  return [`select public.${action}_unit($1)`, [unitId]];
}

const asManager = <T,>(sql: string, params: unknown[] = []) =>
  t.asUser(staff.manager, (tx) => tx.query<T>(sql, params));

const cases = (Object.keys(transitions) as Action[]).flatMap((action) =>
  statuses.map((from) => ({ action, from, to: transitions[action][from] ?? INVALID_STATUS })),
);

describe("state machine", () => {
  it.each(cases)("$action from $from → $to", async ({ action, from, to }) => {
    const unit = await insertUnit(t, sites.millbrook, from);
    const kindsBefore = await eventKinds(t, unit.id);
    const [sql, params] = sqlFor(action, unit.id);

    const result = await outcome(asManager(sql, params));

    if (to === INVALID_STATUS) {
      expect(result).toBe(INVALID_STATUS);
      expect(await getUnit(t, unit.id)).toEqual(unit);
      expect(await eventKinds(t, unit.id)).toEqual(kindsBefore);
    } else {
      expect(result).toBe("ok");
      expect((await getUnit(t, unit.id)).status).toBe(to);
      expect(await eventKinds(t, unit.id)).toHaveLength(kindsBefore.length + 1);
    }
  });

  it("explains a refusal in the message", async () => {
    const unit = await insertUnit(t, sites.millbrook, "sold");
    await expect(asManager("select public.write_off_unit($1)", [unit.id])).rejects.toThrow(
      "invalid_status: cannot write off a unit that is sold",
    );
  });

  it("walks a unit through reserve, release, reserve and sell", async () => {
    const sku = (
      await asManager<{ sku: string }>(
        "select public.receive_unit('Walnut sideboard', 'Storage', 'graded_b', 30000, 59900, $1) as sku",
        [sites.riverside],
      )
    ).rows[0]!.sku;
    const id = (await t.db.query<{ id: number }>("select id from public.units where sku = $1", [sku])).rows[0]!.id;

    await asManager("select public.move_unit($1, $2)", [id, sites.millbrook]);
    await asManager("select public.reprice_unit($1, $2)", [id, 54900]);
    for (const action of ["reserve", "release", "reserve", "sell"]) {
      await asManager(`select public.${action}_unit($1)`, [id]);
    }

    expect(await eventKinds(t, id)).toEqual([
      "received",
      "moved",
      "repriced",
      "reserved",
      "released",
      "reserved",
      "sold",
    ]);
    expect(await getUnit(t, id)).toMatchObject({ status: "sold", site_id: sites.millbrook, price_pence: 54900 });
    await expect(asManager("select public.release_unit($1)", [id])).rejects.toMatchObject({ code: INVALID_STATUS });
  });

  it.each([
    ["sold", "in_stock"],
    ["written_off", "in_stock"],
    ["sold", "reserved"],
    ["reserved", "written_off"],
  ])("holds for the table owner too: %s → %s", async (from, to) => {
    const unit = await insertUnit(t, sites.millbrook, from);
    expect(await outcome(t.db.query("update public.units set status = $2 where id = $1", [unit.id, to]))).toBe(
      INVALID_STATUS,
    );
  });

  it("stops the table owner repricing or moving a sold unit", async () => {
    const unit = await insertUnit(t, sites.millbrook, "sold");
    expect(await outcome(t.db.query("update public.units set price_pence = 1 where id = $1", [unit.id]))).toBe(
      INVALID_STATUS,
    );
    expect(
      await outcome(t.db.query("update public.units set site_id = $2 where id = $1", [unit.id, sites.eastgate])),
    ).toBe(INVALID_STATUS);
  });
});

describe("receive_unit", () => {
  it("books a unit in stock, returns its SKU and records who received it", async () => {
    const res = await t.asUser(staff.warehouse, (tx) =>
      tx.query<{ sku: string }>(
        "select public.receive_unit('Pine bookcase', 'Storage', 'new', 5000, 9900, $1) as sku",
        [sites.riverside],
      ),
    );
    const sku = res.rows[0]!.sku;
    expect(sku).toMatch(/^MB-\d{6,}$/);
    const unit = await t.db.query<Record<string, unknown>>(
      `select u.title, u.category, u.condition, u.cost_pence, u.price_pence, u.site_id, u.status, e.kind, e.actor
       from public.units u join public.unit_events e on e.unit_id = u.id where u.sku = $1`,
      [sku],
    );
    expect(unit.rows).toEqual([
      {
        title: "Pine bookcase",
        category: "Storage",
        condition: "new",
        cost_pence: 5000,
        price_pence: 9900,
        site_id: sites.riverside,
        status: "in_stock",
        kind: "received",
        actor: staff.warehouse,
      },
    ]);
  });

  it.each([
    ["a negative cost", ["Stool", "Seating", "new", -1, 100], "units_cost_pence_non_negative"],
    ["a negative price", ["Stool", "Seating", "new", 100, -1], "units_price_pence_non_negative"],
    ["an unknown condition", ["Stool", "Seating", "broken", 100, 200], "units_condition_valid"],
    ["a blank title", ["  ", "Seating", "new", 100, 200], "units_title_not_blank"],
    ["a missing price", ["Stool", "Seating", "new", 100, null], "price_pence"],
  ])("refuses %s as invalid_input naming the field", async (_label, args, detail) => {
    const before = await t.db.query<{ n: number }>("select count(*)::int as n from public.units");
    await expect(
      asManager("select public.receive_unit($1, $2, $3, $4, $5, $6)", [...args, sites.millbrook]),
    ).rejects.toMatchObject({ code: INVALID_INPUT, detail });
    expect((await t.db.query<{ n: number }>("select count(*)::int as n from public.units")).rows).toEqual(before.rows);
  });

  it.each(["new", "ex_display", "graded_b", "graded_c"])("receives a unit in condition %s", async (condition) => {
    const res = await asManager<{ sku: string }>(
      "select public.receive_unit('Stool', 'Seating', $1, 100, 200, $2) as sku",
      [condition, sites.millbrook],
    );
    const row = await t.db.query<{ condition: string }>("select condition from public.units where sku = $1", [
      res.rows[0]!.sku,
    ]);
    expect(row.rows[0]!.condition).toBe(condition);
  });

  it("refuses the retired condition graded as invalid_input", async () => {
    await expect(
      asManager("select public.receive_unit('Stool', 'Seating', 'graded', 100, 200, $1)", [sites.millbrook]),
    ).rejects.toMatchObject({ code: INVALID_INPUT, detail: "units_condition_valid" });
  });

  it("refuses an unknown site", async () => {
    await expect(
      asManager("select public.receive_unit('Stool', 'Seating', 'new', 100, 200, 999)"),
    ).rejects.toMatchObject({ code: INVALID_INPUT, detail: "site_id" });
  });
});

describe("move_unit and reprice_unit inputs", () => {
  it("refuses a move to the unit's own site or an unknown site", async () => {
    const unit = await insertUnit(t, sites.millbrook);
    for (const site of [sites.millbrook, 999]) {
      await expect(asManager("select public.move_unit($1, $2)", [unit.id, site])).rejects.toMatchObject({
        code: INVALID_INPUT,
        detail: "site_id",
      });
    }
    expect(await eventKinds(t, unit.id)).toEqual(["received"]);
  });

  it.each([
    ["a negative price", -1],
    ["no price", null],
    ["the same price", PRICE_PENCE],
  ])("refuses a reprice to %s", async (_label, price) => {
    const unit = await insertUnit(t, sites.millbrook);
    await expect(asManager("select public.reprice_unit($1, $2)", [unit.id, price])).rejects.toMatchObject({
      code: INVALID_INPUT,
      detail: "price_pence",
    });
    expect(await getUnit(t, unit.id)).toEqual(unit);
  });

  it("accepts a reprice to zero pence", async () => {
    const unit = await insertUnit(t, sites.millbrook);
    await asManager("select public.reprice_unit($1, 0)", [unit.id]);
    expect((await getUnit(t, unit.id)).price_pence).toBe(0);
  });
});

describe("unknown units", () => {
  it.each(["move", "reprice", "reserve", "release", "sell", "write_off"] as const)(
    "%s raises unit_not_found",
    async (action) => {
      const [sql, params] = sqlFor(action, 999_999);
      await expect(asManager(sql, params)).rejects.toMatchObject({ code: "US001" });
    },
  );
});

describe("selling twice", () => {
  it("refuses the second sale, whoever makes it", async () => {
    const unit = await insertUnit(t, sites.millbrook);
    const results = [
      await outcome(t.asUser(staff.sales, (tx) => tx.query("select public.sell_unit($1)", [unit.id]))),
      await outcome(t.asUser(staff.manager, (tx) => tx.query("select public.sell_unit($1)", [unit.id]))),
    ];
    expect(results).toEqual(["ok", INVALID_STATUS]);
    expect(await eventKinds(t, unit.id)).toEqual(["received", "sold"]);
  });
});
