import type { Metadata } from "next";
import { Suspense } from "react";
import { ReceiveForm } from "@/components/receive-form";
import { requireStaff } from "@/lib/auth";
import { listSites } from "@/lib/queries/units";
import { createClient } from "@/lib/supabase/server";
import { SALES_REFUSED } from "@/lib/validation/receive";

export const metadata: Metadata = { title: "Receive stock · Unit Stock" };

async function ReceiveContent() {
  const staff = await requireStaff();
  if (staff.role === "sales") {
    return (
      <p className="rounded-lg border border-line bg-surface p-5 text-ink2">
        {SALES_REFUSED}
      </p>
    );
  }
  const sites = await listSites(await createClient());
  return <ReceiveForm sites={sites} defaultSiteId={staff.site?.id ?? null} />;
}

export default function ReceivePage() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-5 pt-7 pb-16">
        <div>
          <h1 className="text-title font-semibold">Receive stock</h1>
          <p className="mt-1 text-ink2">
            Book in one unit. It gets its own SKU when saved.
          </p>
        </div>
        <Suspense fallback={null}>
          <ReceiveContent />
        </Suspense>
      </main>
    </>
  );
}
