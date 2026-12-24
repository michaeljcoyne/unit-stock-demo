import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BackToStock } from "@/components/back-to-stock";
import { UnitDetailSkeleton } from "@/components/skeletons";
import { StatusPill } from "@/components/status-pill";
import { UnitActions } from "@/components/unit-actions";
import { UnitHistory } from "@/components/unit-history";
import { requireStaff } from "@/lib/auth";
import { formatPenceShort, marginPence, marginPercent } from "@/lib/money";
import {
  getUnitBySku,
  listUnitHistory,
  type UnitDetail,
} from "@/lib/queries/unit-detail";
import { conditionLabel, listSites } from "@/lib/queries/units";
import { createClient } from "@/lib/supabase/server";
import {
  actionNote,
  availableActions,
  finalStatusNote,
} from "@/lib/unit-actions";
import { describeHistory, formatDate } from "@/lib/unit-history";
import { SKU_PATTERN } from "@/lib/validation/unit";

/** Titles the tab from the address alone, with no database read. */
export async function generateMetadata({ params }: PageProps<"/stock/[sku]">): Promise<Metadata> {
  const { sku } = await params;
  // An address that is not a SKU shows "Unit not found", so it keeps the site's default title.
  return SKU_PATTERN.test(sku) ? { title: `${sku} · Unit Stock` } : {};
}

function PriceCard({ unit }: { unit: UnitDetail }) {
  const cost = unit.costPence;
  const margin = cost === null ? null : marginPence(unit.pricePence, cost);
  const percent = cost === null ? null : marginPercent(unit.pricePence, cost);
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5">
      <div className="flex flex-col gap-0.5">
        <span className="text-meta text-ink3">Price</span>
        <span className="text-display font-semibold">
          {formatPenceShort(unit.pricePence)}
        </span>
      </div>
      {cost === null || margin === null ? null : (
        <div className="flex gap-8 border-t border-line pt-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-meta text-ink3">Cost</span>
            <span className="text-heading font-medium">
              {formatPenceShort(cost)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-meta text-ink3">Margin</span>
            <span className="text-heading font-medium">
              <span className={margin < 0 ? "text-neg" : undefined}>
                {formatPenceShort(margin)}
              </span>
              {percent === null ? null : (
                <span className="ml-1 font-normal text-ink3">{percent}%</span>
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

async function UnitContent({ params }: { params: Promise<{ sku: string }> }) {
  const { sku } = await params;
  const staff = await requireStaff();
  if (!SKU_PATTERN.test(sku)) notFound();

  const supabase = await createClient();
  // Cost and margin are for managers only (warehouse may read cost, but the screens never show it).
  const showCost = staff.role === "manager";
  const unit = await getUnitBySku(supabase, sku, { withCost: showCost });
  if (!unit) notFound();

  const [events, sites] = await Promise.all([
    listUnitHistory(supabase, unit.id),
    listSites(supabase),
  ]);
  const siteNames = new Map(sites.map((site) => [site.id, site.name]));
  const history = describeHistory(events, {
    siteName: (id) => siteNames.get(id) ?? `Site ${id}`,
    showCost,
  });
  const actions = availableActions(
    { role: staff.role, siteId: staff.site?.id ?? null },
    unit,
  );
  const facts = [
    { label: "Category", value: unit.category },
    { label: "Condition", value: conditionLabel(unit.condition) },
    { label: "Site", value: unit.siteName },
    { label: "Received", value: formatDate(unit.receivedAt) },
  ];

  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-label text-ink2">{unit.sku}</span>
          <StatusPill status={unit.status} />
        </div>
        <h1 className="text-title font-semibold text-pretty">{unit.title}</h1>
      </div>

      <div className="flex flex-wrap items-start gap-10">
        <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-6">
          <div className="flex aspect-[4/3] items-center justify-center rounded-lg border border-line bg-[repeating-linear-gradient(135deg,var(--sunken)_0_10px,var(--surface)_10px_20px)]">
            <span className="rounded-sm bg-surface px-2 py-1 font-mono text-meta text-ink3">
              unit photo
            </span>
          </div>
          <dl className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-6 gap-y-5">
            {facts.map((fact) => (
              <div key={fact.label} className="flex flex-col gap-0.5">
                <dt className="text-meta text-ink3">{fact.label}</dt>
                <dd className="font-medium">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-7">
          <PriceCard unit={unit} />
          <UnitActions
            unit={{
              id: unit.id,
              sku: unit.sku,
              pricePence: unit.pricePence,
              siteName: unit.siteName,
              ...(unit.costPence === null ? {} : { costPence: unit.costPence }),
            }}
            actions={actions}
            moveTargets={sites.filter((site) => site.id !== unit.siteId)}
            note={actionNote(staff.role)}
            finalNote={finalStatusNote(unit.status)}
          />
          <UnitHistory entries={history} />
        </div>
      </div>
    </>
  );
}

export default function UnitPage({ params }: PageProps<"/stock/[sku]">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-5 pt-5 pb-16">
        <BackToStock />
        <Suspense fallback={<UnitDetailSkeleton />}>
          <UnitContent params={params} />
        </Suspense>
      </main>
    </>
  );
}
