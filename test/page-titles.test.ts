import { describe, expect, it, vi } from "vitest";
import { metadata as receiveMetadata } from "@/app/(app)/stock/receive/page";
import { generateMetadata as unitMetadata } from "@/app/(app)/stock/[sku]/page";
import { metadata as stockMetadata } from "@/app/(app)/stock/page";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

function unitTitle(sku: string) {
  return unitMetadata({ params: Promise.resolve({ sku }), searchParams: Promise.resolve({}) });
}

describe("page titles", () => {
  it("names the stock list and the receive page", () => {
    expect(stockMetadata.title).toBe("Stock · Unit Stock");
    expect(receiveMetadata.title).toBe("Receive stock · Unit Stock");
  });

  it("names a unit's page by its SKU without reading the database", async () => {
    expect(await unitTitle("MB-000001")).toEqual({ title: "MB-000001 · Unit Stock" });
    expect(createClient).not.toHaveBeenCalled();
  });

  it("keeps the site's default title for an address that is not a SKU", async () => {
    expect(await unitTitle("not-a-sku")).toEqual({});
  });
});
