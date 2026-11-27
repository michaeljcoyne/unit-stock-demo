import { BackToStock } from "@/components/back-to-stock";

/** A SKU that does not exist, or a unit at another site for sales: row-level security makes them the same. */
export default function UnitNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-5 pt-5 pb-16">
      <BackToStock />
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line2 px-5 py-16 text-center">
        <span aria-hidden className="mb-2 size-10 rounded-full border border-line2" />
        <h1 className="text-heading font-semibold">Unit not found</h1>
        <p className="max-w-[420px] text-ink2">No unit has that SKU, or it is not one you can see. Check the SKU, or find the unit in the stock list.</p>
      </div>
    </main>
  );
}
