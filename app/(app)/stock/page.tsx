import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";

async function StockSummary() {
  const staff = await requireStaff();
  return <p className="text-ink2">Signed in as {staff.displayName}. The stock list is being built.</p>;
}

/** Placeholder until the stock list screen replaces it. */
export default function StockPage() {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-1 px-5 pt-7 pb-16">
      <h1 className="text-title font-semibold">Stock</h1>
      <Suspense fallback={null}>
        <StockSummary />
      </Suspense>
    </main>
  );
}
