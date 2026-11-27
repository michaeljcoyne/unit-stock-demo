import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const requireStaff = vi.fn();

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));
vi.mock("@/lib/auth", () => ({ requireStaff }));
// next/navigation's redirect throws to stop rendering; mirror that so the action stops too.
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

const { receiveUnit } = await import("@/app/(app)/stock/receive/actions");
const { SALES_REFUSED } = await import("@/lib/validation/receive");

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  const fields = { title: "Oak table", category: "Tables", condition: "new", cost: "100", price: "249.99", site: "2", ...overrides };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  rpc.mockReset();
  requireStaff.mockReset();
  requireStaff.mockResolvedValue({ role: "warehouse" });
});

describe("receiveUnit", () => {
  it("calls receive_unit with pence and goes to the new unit", async () => {
    rpc.mockResolvedValue({ data: "MB-000042", error: null });
    await expect(receiveUnit(null, form())).rejects.toThrow("REDIRECT /stock/MB-000042");
    expect(rpc).toHaveBeenCalledWith("receive_unit", {
      title: "Oak table",
      category: "Tables",
      condition: "new",
      cost_pence: 10000,
      price_pence: 24999,
      site_id: 2,
    });
  });

  it("returns the form error and never calls the database for bad input", async () => {
    expect(await receiveUnit(null, form({ title: "" }))).toEqual({ error: "Add a title." });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses sales without a database call", async () => {
    requireStaff.mockResolvedValue({ role: "sales" });
    expect(await receiveUnit(null, form())).toEqual({ error: SALES_REFUSED });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("shows the same refusal when the database says not_permitted", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "US003", message: "not_permitted" } });
    expect(await receiveUnit(null, form())).toEqual({ error: SALES_REFUSED });
  });

  it("explains a refused detail and an unreachable database differently", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "US005", message: "invalid_input" } });
    expect(await receiveUnit(null, form())).toEqual({ error: expect.stringContaining("refused those details") });
    rpc.mockResolvedValue({ data: null, error: { code: "08006", message: "down" } });
    expect(await receiveUnit(null, form())).toEqual({ error: expect.stringContaining("Try again shortly") });
  });
});
