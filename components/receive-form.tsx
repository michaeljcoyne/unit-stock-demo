"use client";

import { useActionState, useState, startTransition } from "react";
import Link from "next/link";
import { receiveUnit, type ReceiveState } from "@/app/(app)/stock/receive/actions";
import { formatPenceShort, marginSummary, parsePounds } from "@/lib/money";
import {
  CONDITION_LABELS,
  UNIT_CATEGORIES,
  UNIT_CONDITIONS,
  type SiteOption,
} from "@/lib/queries/units";
import { MAX_TITLE_LENGTH } from "@/lib/validation/receive";

const controlClass =
  "h-11 w-full min-w-0 rounded-md border border-line2 bg-surface px-3 text-ink outline-none placeholder:text-ink3 focus:border-accent focus:ring-3 focus:ring-accent-soft";
const labelClass = "mb-1.5 block text-label font-medium";

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
      {children}
    </div>
  );
}

function MoneyInput({ id, name, value, onChange }: { id: string; name: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink3">
        £
      </span>
      <input
        id={id}
        name={name}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${controlClass} pl-7`}
      />
    </div>
  );
}

/** Live margin from what is typed so far. Shows a dash until both amounts are valid. */
function MarginReadout({ cost, price }: { cost: string; price: string }) {
  const costPence = parsePounds(cost);
  const pricePence = parsePounds(price);
  const summary = costPence === null || pricePence === null ? null : marginSummary(pricePence, costPence);
  const negative = summary !== null && summary.marginPence < 0;
  const percent = summary?.percentOfPrice;
  const barWidth = percent == null ? 0 : Math.min(100, Math.max(0, Number(percent)));
  const detail = [
    percent == null ? null : `${percent}% of price`,
    summary?.multipleOfCost == null ? null : `${summary.multipleOfCost}× cost`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <aside aria-live="polite" className="rounded-lg bg-sunken p-5">
      <p className="text-label font-medium text-ink2">Margin</p>
      <p className={`mt-3 text-display font-semibold ${negative ? "text-neg" : ""}`}>
        {summary ? formatPenceShort(summary.marginPence) : "—"}
      </p>
      <p className="mt-2 text-ink2">{summary ? detail : "Enter cost and price to see margin"}</p>
      {negative ? <p className="mt-1 font-medium text-neg">Price is below cost.</p> : null}
      <div aria-hidden className="mt-4 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-accent" style={{ width: `${barWidth}%` }} />
      </div>
      <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-2 border-t border-line pt-3 text-label text-ink2">
        <dt>Price</dt>
        <dd className="text-right">{pricePence === null ? "—" : formatPenceShort(pricePence)}</dd>
        <dt>Cost</dt>
        <dd className="text-right">{costPence === null ? "—" : formatPenceShort(costPence)}</dd>
        <dt className="font-semibold text-ink">Margin</dt>
        <dd className="text-right font-semibold text-ink">{summary ? formatPenceShort(summary.marginPence) : "—"}</dd>
      </dl>
    </aside>
  );
}

/** The book-in form with its live margin readout. Validation and the write happen in the server action. */
export function ReceiveForm({ sites, defaultSiteId }: { sites: SiteOption[]; defaultSiteId: number | null }) {
  const [state, action, pending] = useActionState<ReceiveState, FormData>(receiveUnit, null);
  const [cost, setCost] = useState("");
  const [price, setPrice] = useState("");

  // A function `action` on <form> makes React reset the uncontrolled fields once it returns, even when it
  // returns an error. Submitting by hand keeps what was typed, so a refusal can be fixed and sent again.
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  return (
    <div className="grid items-start gap-5 wide:grid-cols-[1.38fr_1fr]">
      <form onSubmit={submit} className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-5 wide:p-6">
        <Field label="Title" htmlFor="title">
          <input
            id="title"
            name="title"
            type="text"
            maxLength={MAX_TITLE_LENGTH}
            autoComplete="off"
            placeholder="e.g. Walnut sideboard, 4-door"
            className={controlClass}
          />
        </Field>
        <div className="grid gap-5 wide:grid-cols-2">
          <Field label="Category" htmlFor="category">
            <select id="category" name="category" defaultValue={UNIT_CATEGORIES[0]} className={controlClass}>
              {UNIT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Condition" htmlFor="condition">
            <select id="condition" name="condition" defaultValue={UNIT_CONDITIONS[0]} className={controlClass}>
              {UNIT_CONDITIONS.map((condition) => (
                <option key={condition} value={condition}>
                  {CONDITION_LABELS[condition]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-5 wide:grid-cols-2">
          <Field label="Cost" htmlFor="cost">
            <MoneyInput id="cost" name="cost" value={cost} onChange={setCost} />
          </Field>
          <Field label="Price" htmlFor="price">
            <MoneyInput id="price" name="price" value={price} onChange={setPrice} />
          </Field>
        </div>
        <Field label="Site" htmlFor="site">
          <select id="site" name="site" defaultValue={defaultSiteId ?? sites[0]?.id} className={controlClass}>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </Field>
        {state?.error ? (
          <p role="alert" className="font-medium text-neg">
            {state.error}
          </p>
        ) : null}
        <div className="flex gap-3">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-11 cursor-pointer items-center rounded-md bg-accent px-5 font-semibold text-accent-ink hover:brightness-108 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "Booking in…" : "Book in unit"}
          </button>
          <Link
            href="/stock"
            className="inline-flex h-11 items-center rounded-md border border-line2 bg-surface px-5 font-medium hover:bg-sunken"
          >
            Cancel
          </Link>
        </div>
      </form>
      <MarginReadout cost={cost} price={price} />
    </div>
  );
}
