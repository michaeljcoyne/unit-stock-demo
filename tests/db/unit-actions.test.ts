import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { availableActions, STOCK_ACTIONS, type StockAction } from "@/lib/unit-actions";
import { createTestDb, DB_SETUP_TIMEOUT_MS, type TestDb } from "./harness";
import { insertUnit, outcome, seedStaff, type Sites, type Staff, type StaffRole } from "./fixtures";

// The unit page draws a button only where lib/unit-actions says the action is allowed. That list
// is presentation, but it must not drift from the database's rulebook: for every role, status and
// action, the button is drawn exactly when the stock function, run as that user, succeeds.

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

const STATUSES = ["in_stock", "reserved", "sold", "written_off"] as const;
const ROLES = ["manager", "sales", "warehouse"] as const satisfies readonly StaffRole[];

function sqlFor(action: StockAction, unitId: number): [string, unknown[]] {
  if (action === "move") return ["select public.move_unit($1, $2)", [unitId, sites.eastgate]];
  if (action === "reprice") return ["select public.reprice_unit($1, $2)", [unitId, 9900]];
  return [`select public.${action}_unit($1)`, [unitId]];
}

// The sales user works at Millbrook; units start there, so only the role and status decide.
const staffSite = (role: StaffRole) => (role === "sales" ? sites.millbrook : role === "warehouse" ? sites.riverside : null);

const cases = ROLES.flatMap((role) => STATUSES.map((status) => ({ role, status })));

describe("the buttons match what the database allows", () => {
  it.each(cases)("$role, unit $status", async ({ role, status }) => {
    const offered = availableActions({ role, siteId: staffSite(role) }, { status, siteId: sites.millbrook });
    const allowed: StockAction[] = [];
    for (const action of STOCK_ACTIONS) {
      const unit = await insertUnit(t, sites.millbrook, status);
      const [sql, params] = sqlFor(action, unit.id);
      if ((await outcome(t.asUser(staff[role], (tx) => tx.query(sql, params)))) === "ok") allowed.push(action);
    }
    expect(offered).toEqual(allowed);
  });

  it("offers sales nothing at another site, where the database cannot even find the unit", async () => {
    const unit = await insertUnit(t, sites.eastgate);
    expect(availableActions({ role: "sales", siteId: sites.millbrook }, { status: "in_stock", siteId: sites.eastgate })).toEqual([]);
    expect(await outcome(t.asUser(staff.sales, (tx) => tx.query("select public.sell_unit($1)", [unit.id])))).toBe("US001");
  });
});
