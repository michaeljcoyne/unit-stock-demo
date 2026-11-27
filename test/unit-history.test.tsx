import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UnitHistory } from "@/components/unit-history";
import type { UnitEvent } from "@/lib/queries/unit-detail";
import { describeHistory, formatDate, formatDateTime } from "@/lib/unit-history";

const SITES: Record<number, string> = { 1: "Millbrook", 2: "Eastgate", 3: "Riverside Warehouse" };
const siteName = (id: number) => SITES[id] ?? `Site ${id}`;

let nextId = 1;
function event(kind: string, fromState: UnitEvent["fromState"], toState: UnitEvent["toState"], actorName: string | null = "Dana Okafor"): UnitEvent {
  const id = nextId++;
  return { id, kind, actorName, fromState, toState, at: `2026-11-${String(10 + id).padStart(2, "0")}T09:14:00Z` };
}

const received = event("received", null, {
  sku: "MB-000187",
  title: "Oak extending dining table",
  category: "Dining",
  condition: "ex_display",
  cost_pence: 31000,
  price_pence: 69900,
  status: "in_stock",
  site_id: 3,
}, "Sam Patel");
const moved = event("moved", { site_id: 3 }, { site_id: 1 }, "Sam Patel");
const repriced = event("repriced", { price_pence: 69900 }, { price_pence: 64900 });
const reserved = event("reserved", { status: "in_stock" }, { status: "reserved" }, "Tom Reid");
const released = event("released", { status: "reserved" }, { status: "in_stock" }, "Tom Reid");
const sold = event("sold", { status: "in_stock" }, { status: "sold" }, null);

describe("describeHistory", () => {
  it("reads newest first, following the price for the sale, with a received event as two entries", () => {
    const entries = describeHistory([received, moved, repriced, reserved, released, sold], { siteName, showCost: true });
    expect(entries.map((e) => [e.what, e.note, e.who])).toEqual([
      ["Sold for £649", null, "System"],
      ["Reservation released", null, "Tom Reid"],
      ["Reserved", null, "Tom Reid"],
      ["Repriced £699 → £649", null, "Dana Okafor"],
      ["Moved Riverside Warehouse → Millbrook", null, "Sam Patel"],
      ["Priced at £699", null, "Sam Patel"],
      ["Received at Riverside Warehouse", "Booked in as Ex-display · cost £310", "Sam Patel"],
    ]);
    expect(new Set(entries.map((e) => e.key)).size).toBe(entries.length);
    expect(entries.at(-1)?.at).toBe(received.at);
  });

  it("leaves cost out when it is not to be shown", () => {
    const writtenOff = event("written_off", { status: "in_stock" }, { status: "written_off" });
    const entries = describeHistory([received, writtenOff], { siteName, showCost: false });
    expect(entries.map((e) => e.note)).toEqual([null, null, "Booked in as Ex-display"]);
    expect(JSON.stringify(entries)).not.toContain("310");
  });

  it("shows managers the loss on a write-off", () => {
    const writtenOff = event("written_off", { status: "in_stock" }, { status: "written_off" });
    const [entry] = describeHistory([received, writtenOff], { siteName, showCost: true });
    expect(entry).toMatchObject({ what: "Written off", note: "Loss £310 at cost" });
  });

  it("copes with the cost already stripped from the states (sales)", () => {
    const withoutCost = { ...received.toState };
    delete withoutCost.cost_pence;
    const entries = describeHistory([{ ...received, toState: withoutCost }], { siteName, showCost: true });
    expect(entries.map((e) => e.note)).toEqual([null, "Booked in as Ex-display"]);
  });

  it("describes an edit by what changed", () => {
    const edited = event("edited", { condition: "graded" }, { condition: "graded_b" }, null);
    expect(describeHistory([edited], { siteName, showCost: false })).toMatchObject([
      { what: "Details edited", note: "Condition graded → Graded B", who: "System" },
    ]);
  });

  it("is empty with no events", () => {
    expect(describeHistory([], { siteName, showCost: true })).toEqual([]);
  });
});

describe("dates", () => {
  it("shows UK time, including summer time", () => {
    expect(formatDateTime("2026-11-18T16:25:00Z")).toBe("18 Nov 2026, 16:25");
    expect(formatDateTime("2026-07-01T08:05:00Z")).toBe("1 Jul 2026, 09:05");
    expect(formatDate("2026-11-12T23:30:00Z")).toBe("12 Nov 2026");
    expect(formatDate("2026-06-30T23:30:00Z")).toBe("1 Jul 2026");
    expect(formatDateTime("2026-09-16T18:59:00Z")).toBe("16 Sep 2026, 19:59");
    expect(formatDateTime("2026-01-05T00:00:00Z")).toBe("5 Jan 2026, 00:00");
  });
});

describe("UnitHistory", () => {
  it("renders each entry with who and when, and a line between entries only", () => {
    const html = renderToStaticMarkup(
      <UnitHistory entries={describeHistory([received, reserved], { siteName, showCost: false })} />,
    );
    expect(html).toContain("Reserved");
    expect(html).toContain("Tom Reid · <time");
    expect(html.match(/<li/g)).toHaveLength(3);
    expect(html.match(/w-px/g)).toHaveLength(2);
  });

  it("says so when there is no history", () => {
    expect(renderToStaticMarkup(<UnitHistory entries={[]} />)).toContain("No changes recorded yet.");
  });
});
