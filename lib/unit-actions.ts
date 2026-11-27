import { ROLE_LABELS, type StaffRole } from "@/lib/auth";
import { STATUS_LABELS, type UnitStatus } from "@/lib/queries/units";

/**
 * The stock actions a unit's page offers, and the words for what happens when the database
 * refuses one. The rules here only decide which buttons to draw: they mirror
 * `private.check_unit_action` (supabase/migrations, stock functions), which is the real guard.
 */
export const STOCK_ACTIONS = ["reserve", "release", "sell", "move", "reprice", "write_off"] as const;
export type StockAction = (typeof STOCK_ACTIONS)[number];

const RULES: Readonly<Record<StockAction, { roles: readonly StaffRole[]; statuses: readonly UnitStatus[] }>> = {
  reserve: { roles: ["manager", "sales"], statuses: ["in_stock"] },
  release: { roles: ["manager", "sales"], statuses: ["reserved"] },
  sell: { roles: ["manager", "sales"], statuses: ["in_stock", "reserved"] },
  move: { roles: ["manager", "warehouse"], statuses: ["in_stock", "reserved"] },
  reprice: { roles: ["manager"], statuses: ["in_stock"] },
  write_off: { roles: ["manager"], statuses: ["in_stock"] },
};

const VERBS: Readonly<Record<StockAction, string>> = {
  reserve: "reserve",
  release: "release",
  sell: "sell",
  move: "move",
  reprice: "reprice",
  write_off: "write off",
};

/** The actions to offer, in the order the design draws them. Sales only act at their own site. */
export function availableActions(
  staff: { role: StaffRole; siteId: number | null },
  unit: { status: string; siteId: number },
): StockAction[] {
  if (staff.role === "sales" && staff.siteId !== unit.siteId) return [];
  return STOCK_ACTIONS.filter(
    (action) =>
      RULES[action].roles.includes(staff.role) &&
      (RULES[action].statuses as readonly string[]).includes(unit.status),
  );
}

/** The line under the buttons for the roles that cannot do everything. */
export function actionNote(role: StaffRole): string | null {
  if (role === "warehouse") return "Warehouse can move units between sites. Selling and pricing happen in store.";
  if (role === "sales") return "Pricing and write-offs are handled by a manager.";
  return null;
}

/** "No further actions. This unit is sold." for a unit in a final status, else null. */
export function finalStatusNote(status: string): string | null {
  if (status === "sold") return "No further actions. This unit is sold.";
  if (status === "written_off") return "No further actions. This unit is written off.";
  return null;
}

/** What a stock action returns to the page: done, or one sentence saying why not. */
export type StockActionResult = { ok: true } | { ok: false; error: string };

/** The parts of a PostgREST error the messages depend on. */
export type DbError = { code?: string | null; details?: string | null };

/**
 * A refused action as one sentence for the page. Keyed on the stable SQLSTATE codes the stock
 * functions raise (US001-US005, docs/decisions/0003), never on message text. `currentStatus` is
 * the unit's status read after an `invalid_status` refusal, when it could be read.
 */
export function stockErrorMessage(
  action: StockAction,
  error: DbError,
  context: { role: StaffRole; currentStatus?: string | null },
): string {
  const verb = VERBS[action];
  switch (error.code) {
    case "US001":
      return "This unit was not found, or it is not at your site.";
    case "US002": {
      const status = context.currentStatus;
      return status && status in STATUS_LABELS
        ? `Can't ${verb} a unit that is ${STATUS_LABELS[status as UnitStatus].toLowerCase()}.`
        : `Can't ${verb} this unit: its status has changed. The page now shows the latest.`;
    }
    case "US003":
    case "42501": // insufficient_privilege: RLS or a column grant said no
      return `${ROLE_LABELS[context.role]} staff can't ${verb} units.`;
    case "US004":
      return "Your account has no staff profile, so it can't change stock.";
    case "US005":
      if (error.details === "site_id") return "Choose another site: the unit is already there, or that site doesn't exist.";
      if (error.details === "price_pence") return "Enter a different price: that is already the unit's price.";
      return "That change isn't valid. Check it and try again.";
    default:
      return "Something went wrong and nothing was changed. Try again.";
  }
}
