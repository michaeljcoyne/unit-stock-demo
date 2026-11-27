// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StockAction } from "@/lib/unit-actions";

const actions = vi.hoisted(() => ({
  reserveUnit: vi.fn(),
  releaseUnit: vi.fn(),
  sellUnit: vi.fn(),
  moveUnit: vi.fn(),
  repriceUnit: vi.fn(),
  writeOffUnit: vi.fn(),
}));
vi.mock("@/app/(app)/stock/[sku]/actions", () => actions);

const { UnitActions } = await import("@/components/unit-actions");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const unit = { id: 12, sku: "MB-000012", pricePence: 64999, siteName: "Millbrook", costPence: 28700 };
const moveTargets = [
  { id: 2, name: "Eastgate" },
  { id: 3, name: "Riverside Warehouse" },
];

let container: HTMLDivElement;
let root: Root;

function render(offered: StockAction[], finalNote: string | null = null) {
  act(() =>
    root.render(
      <UnitActions unit={unit} actions={offered} moveTargets={moveTargets} note={null} finalNote={finalNote} />,
    ),
  );
}

const button = (label: string) =>
  [...container.querySelectorAll("button")].find((element) => element.textContent === label);
const panel = () => container.querySelector<HTMLFormElement>("#unit-action-panel");

beforeEach(() => {
  Object.values(actions).forEach((action) => action.mockReset());
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("UnitActions after a refused move", () => {
  it("keeps the chosen site, so a second confirm sends the same one", async () => {
    actions.moveUnit.mockResolvedValue({ ok: false, error: "Warehouse staff can't move units." });
    render(["move"]);
    act(() => button("Move")!.click());

    const select = panel()!.querySelector("select")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "3");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await act(async () => panel()!.requestSubmit());

    expect(Object.fromEntries(actions.moveUnit.mock.calls[0]![0] as FormData)).toMatchObject({
      unitId: "12",
      sku: "MB-000012",
      siteId: "3",
    });
    expect(container.querySelector('[role="alert"]')?.textContent).toBe("Warehouse staff can't move units.");
    expect(panel()!.querySelector("select")!.value).toBe("3");

    await act(async () => panel()!.requestSubmit());
    expect((actions.moveUnit.mock.calls[1]![0] as FormData).get("siteId")).toBe("3");
  });
});

describe("UnitActions panels", () => {
  it("closes a panel whose action is no longer offered, and keeps the refusal", async () => {
    actions.sellUnit.mockResolvedValue({ ok: false, error: "Can't sell a unit that is sold." });
    render(["reserve", "sell", "move", "reprice", "write_off"]);
    act(() => button("Sell")!.click());
    await act(async () => panel()!.requestSubmit());

    // The refusal refreshed the page: the unit is sold, so nothing is offered any more.
    render([], "No further actions. This unit is sold.");

    expect(panel()).toBeNull();
    expect(button("Confirm sale")).toBeUndefined();
    expect(container.querySelector('[role="alert"]')?.textContent).toBe("Can't sell a unit that is sold.");
  });

  it("does not reopen the panel when its action is offered again", () => {
    render(["reserve", "sell", "move", "reprice", "write_off"]);
    act(() => button("Reprice")!.click());
    expect(panel()).not.toBeNull();

    render(["release", "sell", "move"]);
    expect(panel()).toBeNull();

    render(["reserve", "sell", "move", "reprice", "write_off"]);
    expect(panel()).toBeNull();
    expect(button("Reprice")!.getAttribute("aria-expanded")).toBe("false");
  });

  it("closes the panel after a successful action", async () => {
    actions.sellUnit.mockResolvedValue({ ok: true });
    render(["sell"]);
    act(() => button("Sell")!.click());
    await act(async () => panel()!.requestSubmit());

    expect(actions.sellUnit).toHaveBeenCalledTimes(1);
    expect(panel()).toBeNull();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});
