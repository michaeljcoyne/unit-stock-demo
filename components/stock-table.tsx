import Link from "next/link";
import { StatusPill } from "@/components/status-pill";
import { formatPenceShort, marginPence, marginPercent } from "@/lib/money";
import { CONDITION_LABELS, type UnitCondition, type UnitRow } from "@/lib/queries/units";

function conditionLabel(condition: string): string {
  return condition in CONDITION_LABELS ? CONDITION_LABELS[condition as UnitCondition] : condition;
}

function marginText(row: UnitRow): string | null {
  if (row.costPence === null) return null;
  const percent = marginPercent(row.pricePence, row.costPence);
  const amount = formatPenceShort(marginPence(row.pricePence, row.costPence));
  return percent === null ? amount : `${amount} · ${percent}%`;
}

const linkClass = "after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-accent";

/**
 * The stock list: a table from 720px up, one card per unit below. Both are in the HTML and CSS
 * picks one. Cost and margin show only when the rows carry a cost, which the query returns for
 * managers alone.
 */
export function StockTable({ rows, showCost }: { rows: UnitRow[]; showCost: boolean }) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-lg border border-line bg-surface wide:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line text-meta font-medium text-ink3">
              <th scope="col" className="px-5 py-3.5 font-medium">SKU</th>
              <th scope="col" className="px-3 py-3.5 font-medium">Item</th>
              <th scope="col" className="px-3 py-3.5 font-medium">Condition</th>
              <th scope="col" className="px-3 py-3.5 font-medium">Site</th>
              <th scope="col" className="px-3 py-3.5 text-right font-medium">Price</th>
              {showCost ? (
                <>
                  <th scope="col" className="px-3 py-3.5 text-right font-medium">Cost</th>
                  <th scope="col" className="px-3 py-3.5 text-right font-medium">Margin</th>
                </>
              ) : null}
              <th scope="col" className="px-5 py-3.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const percent = row.costPence === null ? null : marginPercent(row.pricePence, row.costPence);
              return (
                <tr key={row.id} className="relative border-b border-line last:border-b-0 hover:bg-sunken">
                  <td className="px-5 py-4 font-mono text-label text-ink2">
                    <Link href={`/stock/${row.sku}`} className={linkClass}>
                      {row.sku}
                    </Link>
                  </td>
                  <td className="px-3 py-4 font-medium">{row.title}</td>
                  <td className="px-3 py-4 text-ink2">{conditionLabel(row.condition)}</td>
                  <td className="px-3 py-4 text-ink2">{row.siteName}</td>
                  <td className="px-3 py-4 text-right font-semibold">{formatPenceShort(row.pricePence)}</td>
                  {showCost ? (
                    <>
                      <td className="px-3 py-4 text-right text-ink2">
                        {row.costPence === null ? "–" : formatPenceShort(row.costPence)}
                      </td>
                      <td className="px-3 py-4 text-right whitespace-nowrap">
                        {row.costPence === null ? (
                          "–"
                        ) : (
                          <>
                            <span className={marginPence(row.pricePence, row.costPence) < 0 ? "text-neg" : undefined}>
                              {formatPenceShort(marginPence(row.pricePence, row.costPence))}
                            </span>
                            {percent === null ? null : <span className="ml-3 text-ink2">{percent}%</span>}
                          </>
                        )}
                      </td>
                    </>
                  ) : null}
                  <td className="px-5 py-4">
                    <StatusPill status={row.status} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-3 wide:hidden">
        {rows.map((row) => (
          <li key={row.id} className="relative rounded-lg border border-line bg-surface p-4 hover:bg-sunken">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/stock/${row.sku}`} className={`block font-semibold ${linkClass}`}>
                  {row.title}
                </Link>
                <span className="font-mono text-meta text-ink3">{row.sku}</span>
              </div>
              <StatusPill status={row.status} />
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-3">
              <span className="text-ink2">
                {conditionLabel(row.condition)} · {row.siteName}
              </span>
              <span className="text-heading font-bold">{formatPenceShort(row.pricePence)}</span>
            </div>
            {showCost && row.costPence !== null ? (
              <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3 text-label text-ink2">
                <span>Cost {formatPenceShort(row.costPence)}</span>
                <span>Margin {marginText(row)}</span>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}
