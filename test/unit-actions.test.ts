import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StaffProfile } from "@/lib/auth";

const rpc = vi.fn();
const statusLookup = vi.fn();
const revalidatePath = vi.fn();
let staff: StaffProfile;

vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  requireStaff: async () => staff,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc,
    from: (table: string) => ({
      select: () => ({ eq: (_column: string, id: number) => ({ maybeSingle: () => statusLookup(table, id) }) }),
    }),
  }),
}));

vi.mock("next/cache", () => ({ revalidatePath }));

const actions = await import("@/app/(app)/stock/[sku]/actions");
const { actionNote, availableActions, finalStatusNote, stockErrorMessage } = await import("@/lib/unit-actions");

const MANAGER: StaffProfile = { userId: "u1", username: "dana", displayName: "Dana Okafor", role: "manager", site: null };
const SALES: StaffProfile = { userId: "u2", username: "tom", displayName: "Tom Reid", role: "sales", site: { id: 1, name: "Millbrook" } };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const unitForm = (extra: Record<string, string> = {}) => form({ unitId: "12", sku: "MB-000012", ...extra });

beforeEach(() => {
  staff = MANAGER;
  rpc.mockReset().mockResolvedValue({ error: null });
  statusLookup.mockReset().mockResolvedValue({ data: null, error: null });
  revalidatePath.mockReset();
});

describe("availableActions", () => {
  const at = (role: StaffProfile["role"], siteId: number | null) => ({ role, siteId });

  it("offers a manager everything an in-stock unit allows", () => {
    expect(availableActions(at("manager", null), { status: "in_stock", siteId: 2 })).toEqual([
      "reserve",
      "sell",
      "move",
      "reprice",
      "write_off",
    ]);
  });

  it("offers a manager release, sell and move on a reserved unit (the database reprices and writes off in stock only)", () => {
    expect(availableActions(at("manager", null), { status: "reserved", siteId: 2 })).toEqual(["release", "sell", "move"]);
  });

  it("offers sales reserve, release and sell at their own site only", () => {
    expect(availableActions(at("sales", 1), { status: "in_stock", siteId: 1 })).toEqual(["reserve", "sell"]);
    expect(availableActions(at("sales", 1), { status: "reserved", siteId: 1 })).toEqual(["release", "sell"]);
    expect(availableActions(at("sales", 1), { status: "in_stock", siteId: 2 })).toEqual([]);
  });

  it("offers warehouse move only", () => {
    expect(availableActions(at("warehouse", 3), { status: "in_stock", siteId: 1 })).toEqual(["move"]);
    expect(availableActions(at("warehouse", 3), { status: "reserved", siteId: 3 })).toEqual(["move"]);
  });

  it("offers nothing on a sold or written-off unit", () => {
    for (const status of ["sold", "written_off"]) {
      for (const role of ["manager", "sales", "warehouse"] as const) {
        expect(availableActions(at(role, 1), { status, siteId: 1 })).toEqual([]);
      }
    }
    expect(finalStatusNote("sold")).toBe("No further actions. This unit is sold.");
    expect(finalStatusNote("written_off")).toBe("No further actions. This unit is written off.");
    expect(finalStatusNote("reserved")).toBeNull();
  });

  it("has the design's note for the restricted roles", () => {
    expect(actionNote("manager")).toBeNull();
    expect(actionNote("sales")).toBe("Pricing and write-offs are handled by a manager.");
    expect(actionNote("warehouse")).toBe("Warehouse can move units between sites. Selling and pricing happen in store.");
  });
});

describe("stockErrorMessage", () => {
  it.each([
    ["US001", null, "This unit was not found, or it is not at your site."],
    ["US003", null, "Sales staff can't write off units."],
    ["42501", null, "Sales staff can't write off units."],
    ["US004", null, "Your account has no staff profile, so it can't change stock."],
    ["US005", "site_id", "Choose another site: the unit is already there, or that site doesn't exist."],
    ["US005", "price_pence", "Enter a different price: that is already the unit's price."],
    ["US005", "something_else", "That change isn't valid. Check it and try again."],
    ["PGRST202", null, "Something went wrong and nothing was changed. Try again."],
    [undefined, null, "Something went wrong and nothing was changed. Try again."],
  ])("maps %s (%s)", (code, details, message) => {
    expect(stockErrorMessage("write_off", { code, details }, { role: "sales" })).toBe(message);
  });

  it("names the unit's current status for invalid_status when it is known", () => {
    expect(stockErrorMessage("sell", { code: "US002" }, { role: "manager", currentStatus: "sold" })).toBe(
      "Can't sell a unit that is sold.",
    );
    expect(stockErrorMessage("reprice", { code: "US002" }, { role: "manager", currentStatus: "reserved" })).toBe(
      "Can't reprice a unit that is reserved.",
    );
    expect(stockErrorMessage("release", { code: "US002" }, { role: "manager", currentStatus: null })).toBe(
      "Can't release this unit: its status has changed. The page now shows the latest.",
    );
  });
});

describe("stock actions", () => {
  it.each([
    ["reserveUnit", "reserve_unit", {}, { unit_id: 12 }],
    ["releaseUnit", "release_unit", {}, { unit_id: 12 }],
    ["sellUnit", "sell_unit", {}, { unit_id: 12 }],
    ["writeOffUnit", "write_off_unit", {}, { unit_id: 12 }],
    ["moveUnit", "move_unit", { siteId: "3" }, { unit_id: 12, site_id: 3 }],
    ["repriceUnit", "reprice_unit", { price: "599" }, { unit_id: 12, price_pence: 59900 }],
  ] as const)("%s calls %s and refreshes the unit and the list", async (name, fn, extra, args) => {
    expect(await actions[name](unitForm(extra))).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith(fn, args);
    expect(revalidatePath.mock.calls).toEqual([["/stock/MB-000012"], ["/stock"]]);
  });

  it("refuses bad input without calling the database", async () => {
    expect(await actions.repriceUnit(unitForm({ price: "lots" }))).toEqual({
      ok: false,
      error: "Enter a price in pounds, like 649 or 649.99.",
    });
    expect(await actions.sellUnit(form({ unitId: "12 or 1=1", sku: "MB-000012" }))).toEqual({
      ok: false,
      error: "This form is out of date. Reload the page and try again.",
    });
    expect(rpc).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("passes a hand-posted action to the database and reports its refusal", async () => {
    staff = SALES;
    rpc.mockResolvedValue({ error: { code: "US003", message: "not_permitted: sales staff cannot reprice units" } });
    expect(await actions.repriceUnit(unitForm({ price: "1" }))).toEqual({
      ok: false,
      error: "Sales staff can't reprice units.",
    });
    expect(rpc).toHaveBeenCalledWith("reprice_unit", { unit_id: 12, price_pence: 100 });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("reads the unit's status after invalid_status and refreshes its page", async () => {
    rpc.mockResolvedValue({ error: { code: "US002", message: "invalid_status: cannot sell a unit that is sold" } });
    statusLookup.mockResolvedValue({ data: { status: "sold" }, error: null });
    expect(await actions.sellUnit(unitForm())).toEqual({ ok: false, error: "Can't sell a unit that is sold." });
    expect(statusLookup).toHaveBeenCalledWith("units", 12);
    expect(revalidatePath.mock.calls).toEqual([["/stock/MB-000012"]]);
  });

  it("logs an unexpected failure and says nothing changed", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    rpc.mockResolvedValue({ error: { code: "", message: "fetch failed" } });
    expect(await actions.releaseUnit(unitForm())).toEqual({
      ok: false,
      error: "Something went wrong and nothing was changed. Try again.",
    });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
