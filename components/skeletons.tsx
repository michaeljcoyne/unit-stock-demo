import type { ReactNode } from "react";

/**
 * Loading placeholders in the shape of the real screens, so nothing moves when the content lands.
 * Each copies the markup and classes of what it stands in for, and a `Bone` is sample text set in
 * the real type but drawn as a grey bar (transparent text on `--line`), so every line keeps its real
 * height and roughly its width. The parts only some roles see follow `<html data-role>`
 * (lib/role-hint.ts): `as-manager:` for cost lines, `as-sales:` for what sales never get. All of it is
 * `aria-hidden`; the page region around it is `aria-busy` with one line for screen readers.
 */

const pulse = "motion-safe:animate-pulse";

/**
 * The sample text is CSS-generated (`content: attr(data-bone)`), not a text node: it sizes the bar
 * but is not in the page's text, so a test's `getByText("In stock")` never finds a skeleton.
 */
const boneText =
  "text-transparent select-none before:content-[attr(data-bone)]";

function Bone({
  children,
  className = "",
}: {
  children: string;
  className?: string;
}) {
  return (
    <span
      data-bone={children}
      className={`rounded-sm bg-line ${boneText} ${pulse} ${className}`}
    />
  );
}

/** The status pill's box, with a pill's text in it for the same baseline. */
function PillBone() {
  return (
    <span
      data-bone="In stock"
      className={`inline-flex h-6 items-center rounded-full bg-line px-2.5 text-meta font-medium whitespace-nowrap ${boneText} ${pulse}`}
    />
  );
}

/**
 * `skeleton-delay` (app/globals.css) keeps the placeholder invisible for its first 300ms: most page
 * loads finish sooner, so the old page gives way straight to the new one instead of flashing grey
 * (owner, 2026-11-30: navigation looked glitchy on phones). It still takes its space, so nothing moves.
 */
function Busy({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <div aria-busy="true" className={`skeleton-delay ${className}`}>
      <p className="sr-only">{label}</p>
      {children}
    </div>
  );
}

const SAMPLE_ROWS = [
  {
    sku: "MB-000000",
    title: "Harlow 3-seater sofa, natural",
    condition: "Ex-display",
    site: "Millbrook",
    price: "£649.99",
  },
  {
    sku: "MB-000000",
    title: "Fenwick office chair, sage",
    condition: "Graded B",
    site: "Riverside Warehouse",
    price: "£249",
  },
  {
    sku: "MB-000000",
    title: "Lowick coffee table, walnut",
    condition: "New (boxed)",
    site: "Eastgate",
    price: "£899.99",
  },
  {
    sku: "MB-000000",
    title: "Vesey sideboard, charcoal",
    condition: "Graded C",
    site: "Millbrook",
    price: "£1,199",
  },
];
const ROW_COUNT = 8;
const rows = Array.from(
  { length: ROW_COUNT },
  (_, index) => SAMPLE_ROWS[index % SAMPLE_ROWS.length]!,
);

const controlClass =
  "flex h-11 min-w-0 items-center rounded-md border border-line2 bg-surface px-3";

/** The stock list while it loads: heading row, the filter toolbar, then table rows (cards on a phone). */
export function StockListSkeleton() {
  return (
    <Busy label="Loading stock…" className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-title font-semibold">Stock</h1>
          <p aria-hidden className="mt-1">
            <Bone>11 units across 3 sites</Bone>
          </p>
        </div>
        <span
          aria-hidden
          className={`h-11 w-[132px] rounded-md bg-line as-sales:hidden ${pulse}`}
        />
      </div>

      <div
        aria-hidden
        className="grid grid-cols-2 gap-3 wide:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]"
      >
        <span className={`${controlClass} col-span-2 wide:col-span-1`}>
          <Bone>Search by SKU, item</Bone>
        </span>
        {["All sites", "Any status", "All categories", "Any condition"].map(
          (label) => (
            <span key={label} className={controlClass}>
              <Bone className="truncate">{label}</Bone>
            </span>
          ),
        )}
      </div>

      <div
        aria-hidden
        className="hidden overflow-hidden rounded-lg border border-line bg-surface wide:block"
      >
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line text-meta font-medium">
              <th className="px-5 py-3.5 font-medium">
                <Bone>SKU</Bone>
              </th>
              <th className="px-3 py-3.5 font-medium">
                <Bone>Item</Bone>
              </th>
              <th className="px-3 py-3.5 font-medium">
                <Bone>Condition</Bone>
              </th>
              <th className="px-3 py-3.5 font-medium">
                <Bone>Site</Bone>
              </th>
              <th className="px-3 py-3.5 text-right font-medium">
                <Bone>Price</Bone>
              </th>
              <th className="hidden px-3 py-3.5 text-right font-medium as-manager:table-cell">
                <Bone>Cost</Bone>
              </th>
              <th className="hidden px-3 py-3.5 text-right font-medium as-manager:table-cell">
                <Bone>Margin</Bone>
              </th>
              <th className="px-5 py-3.5 font-medium">
                <Bone>Status</Bone>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-b border-line last:border-b-0">
                <td className="px-5 py-4 font-mono text-label">
                  <Bone>{row.sku}</Bone>
                </td>
                <td className="px-3 py-4 font-medium">
                  <Bone>{row.title}</Bone>
                </td>
                <td className="px-3 py-4">
                  <Bone>{row.condition}</Bone>
                </td>
                <td className="px-3 py-4">
                  <Bone>{row.site}</Bone>
                </td>
                <td className="px-3 py-4 text-right font-semibold">
                  <Bone>{row.price}</Bone>
                </td>
                <td className="hidden px-3 py-4 text-right as-manager:table-cell">
                  <Bone>£310</Bone>
                </td>
                <td className="hidden px-3 py-4 text-right whitespace-nowrap as-manager:table-cell">
                  <Bone>£339 · 52%</Bone>
                </td>
                <td className="px-5 py-4">
                  <PillBone />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-hidden className="flex flex-col gap-3 wide:hidden">
        {rows.map((row, index) => (
          <li
            key={index}
            className="rounded-lg border border-line bg-surface p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="block font-semibold">
                  <Bone>{row.title}</Bone>
                </span>
                <span className="font-mono text-meta">
                  <Bone>{row.sku}</Bone>
                </span>
              </div>
              <PillBone />
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-3">
              <span>
                <Bone>{`${row.condition} · ${row.site}`}</Bone>
              </span>
              <span className="text-heading font-bold">
                <Bone>{row.price}</Bone>
              </span>
            </div>
            <div className="mt-3 hidden items-baseline justify-between gap-3 border-t border-line pt-3 text-label as-manager:flex">
              <Bone>Cost £310</Bone>
              <Bone>Margin £339 · 52%</Bone>
            </div>
          </li>
        ))}
      </ul>
    </Busy>
  );
}

const SAMPLE_FACTS = [
  { label: "Category", value: "Sofas" },
  { label: "Condition", value: "Ex-display" },
  { label: "Site", value: "Millbrook" },
  { label: "Received", value: "18 Nov 2026" },
];
const SAMPLE_HISTORY = [
  { what: "Repriced £699 → £649", who: "Dana Okafor · 18 Nov 2026, 16:25" },
  { what: "Priced at £699", who: "Tom Reid · 12 Nov 2026, 09:10" },
  { what: "Received at Millbrook", who: "Tom Reid · 12 Nov 2026, 09:10" },
];

/** A unit's page while it loads, under the "← Stock" link: title, photo and facts, price, actions, history. */
export function UnitDetailSkeleton() {
  return (
    <Busy label="Loading unit…" className="flex flex-col gap-6">
      <div aria-hidden className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-label">
            <Bone>MB-000000</Bone>
          </span>
          <PillBone />
        </div>
        {/* As long as a typical unit's title: two lines on a phone, one from 720px up. */}
        <span className="text-title font-semibold">
          <Bone>Cobham recliner armchair, charcoal</Bone>
        </span>
      </div>

      <div aria-hidden className="flex flex-wrap items-start gap-10">
        <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-6">
          <div
            className={`aspect-[4/3] rounded-lg border border-line bg-sunken ${pulse}`}
          />
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-6 gap-y-5">
            {SAMPLE_FACTS.map((fact) => (
              <div key={fact.label} className="flex flex-col gap-0.5">
                <span className="text-meta">
                  <Bone>{fact.label}</Bone>
                </span>
                <span className="font-medium">
                  <Bone>{fact.value}</Bone>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-7">
          <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5">
            <div className="flex flex-col gap-0.5">
              <span className="text-meta">
                <Bone>Price</Bone>
              </span>
              <span className="text-display font-semibold">
                <Bone>£649</Bone>
              </span>
            </div>
            <div className="hidden gap-8 border-t border-line pt-4 as-manager:flex">
              {[
                { label: "Cost", value: "£310" },
                { label: "Margin", value: "£339 52%" },
              ].map(({ label, value }) => (
                <div key={label} className="flex flex-col gap-0.5">
                  <span className="text-meta">
                    <Bone>{label}</Bone>
                  </span>
                  <span className="text-heading font-medium">
                    <Bone>{value}</Bone>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <span className="text-label font-semibold">
              <Bone>Actions</Bone>
            </span>
            <div className="flex flex-wrap gap-2">
              {["Reserve", "Sell", "Move"].map((label) => (
                <span
                  key={label}
                  className={`h-11 flex-[1_1_auto] rounded-md bg-line px-[18px] ${pulse}`}
                />
              ))}
            </div>
            <span className="text-label as-manager:hidden">
              <Bone>Pricing and write-offs are handled by a manager.</Bone>
            </span>
          </div>

          <div className="flex flex-col gap-4">
            <span className="text-label font-semibold">
              <Bone>History</Bone>
            </span>
            <ol className="flex flex-col">
              {SAMPLE_HISTORY.map((entry, index) => (
                <li key={index} className="flex gap-3.5">
                  <div className="flex w-2.5 flex-col items-center pt-1.5">
                    <span className="size-[9px] shrink-0 rounded-full border-2 border-line2 bg-surface" />
                    {index < SAMPLE_HISTORY.length - 1 ? (
                      <span className="mt-1 w-px flex-1 bg-line2" />
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-col gap-0.5 pb-5">
                    <span className="font-medium">
                      <Bone>{entry.what}</Bone>
                    </span>
                    <span className="text-meta">
                      <Bone>{entry.who}</Bone>
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </Busy>
  );
}

/** The header's nav, theme button and user while the session loads (the brand is already there). */
export function HeaderSessionSkeleton() {
  return (
    <>
      <div
        aria-hidden
        className="order-3 -ml-3 flex basis-full gap-0.5 wide:order-none wide:ml-0 wide:min-w-0 wide:flex-1 wide:basis-auto"
      >
        <span className="flex h-9 items-center px-3 font-medium">
          <Bone>Stock</Bone>
        </span>
        <span className="flex h-9 items-center px-3 font-medium as-sales:hidden">
          <Bone>Receive</Bone>
        </span>
      </div>
      <div aria-hidden className="flex shrink-0 items-center gap-3">
        <span className="flex h-8 shrink-0 items-center rounded-full border border-line px-2.5 text-meta font-medium">
          <span className={`size-3 rounded-full bg-line ${pulse}`} />
          <Bone className="ml-1.5 hidden wide:inline">Dark</Bone>
        </span>
        <span className="flex items-center gap-2.5">
          <span className="hidden flex-col items-end gap-1.5 wide:flex">
            <span className={`h-3 w-[76px] rounded-sm bg-line ${pulse}`} />
            <span className={`h-2.5 w-[100px] rounded-sm bg-line ${pulse}`} />
          </span>
          <Bone className="text-meta wide:hidden">Manager</Bone>
          <span className={`size-8 rounded-full bg-sunken ${pulse}`} />
        </span>
      </div>
    </>
  );
}
