"use client";

import { useState, useTransition } from "react";
import {
  moveUnit,
  releaseUnit,
  repriceUnit,
  reserveUnit,
  sellUnit,
  writeOffUnit,
} from "@/app/(app)/stock/[sku]/actions";
import { formatPenceShort, marginPence, marginPercent, parsePounds } from "@/lib/money";
import type { StockAction, StockActionResult } from "@/lib/unit-actions";

type Panel = "sell" | "move" | "reprice" | "write_off";

type Props = {
  /** `costPence` only for managers: for anyone else the key is left out of the page payload. */
  unit: { id: number; sku: string; pricePence: number; siteName: string; costPence?: number };
  /** The buttons to show, already decided for the user's role, site and the unit's status. */
  actions: StockAction[];
  /** The sites a unit can move to (every site but its own). */
  moveTargets: { id: number; name: string }[];
  /** The line under the buttons for restricted roles. */
  note: string | null;
  /** Shown instead of buttons when the unit is sold or written off. */
  finalNote: string | null;
};

const buttonBase = "h-11 flex-[1_1_auto] cursor-pointer rounded-md px-[18px] disabled:cursor-wait disabled:opacity-70";
const primaryButton = `${buttonBase} bg-accent font-semibold text-accent-ink hover:brightness-108`;
const secondaryButton = `${buttonBase} border border-line2 bg-surface font-medium text-ink hover:bg-sunken aria-expanded:border-accent`;
const dangerButton = `${buttonBase} border border-line2 font-medium text-neg hover:bg-off-bg aria-expanded:border-neg`;
const confirmBase = "h-10 cursor-pointer rounded-md px-4 font-semibold disabled:cursor-wait disabled:opacity-70";
const cancelButton = "h-10 cursor-pointer rounded-md px-3.5 font-medium text-ink2 hover:bg-sunken";
const panelClass = "flex flex-col gap-3 rounded-lg border border-line2 bg-surface p-4";
const fieldLabel = "text-label font-medium";
const controlClass =
  "h-11 w-full rounded-md border border-line2 bg-surface px-2.5 text-ink outline-none focus:border-accent focus:ring-3 focus:ring-accent-soft";

const PANEL_LABELS: Record<Panel, string> = { sell: "Sell", move: "Move", reprice: "Reprice", write_off: "Write off" };

function marginLine(pricePence: number, costPence: number): string {
  const percent = marginPercent(pricePence, costPence);
  const amount = formatPenceShort(marginPence(pricePence, costPence));
  return percent === null ? amount : `${amount} (${percent}%)`;
}

/** The reprice panel's hint: what the typed price would make, or the current figures while untouched. */
function repriceHint(text: string, pricePence: number, costPence: number | undefined): string {
  const current = `Current price ${formatPenceShort(pricePence)}`;
  if (text.trim() === "") return costPence === undefined ? current : `${current}, cost ${formatPenceShort(costPence)}`;
  const typed = parsePounds(text);
  if (typed === null) return "Enter a price in pounds, like 649 or 649.99.";
  if (costPence === undefined) return `New price ${formatPenceShort(typed)}`;
  return `Margin at ${formatPenceShort(typed)}: ${marginLine(typed, costPence)}`;
}

/**
 * The actions card: one button per allowed action, and an inline panel to confirm the ones that
 * need it. Reserve and release run at once. Every form posts the unit's id and SKU to a server
 * action, which the database may still refuse; the refusal shows under the card.
 */
export function UnitActions({ unit, actions, moveTargets, note, finalNote }: Props) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [price, setPrice] = useState("");
  const [pending, startTransition] = useTransition();

  // A refusal can refresh the page with fewer actions (the unit was sold meanwhile): a panel for an
  // action no longer offered must not stay open with a live confirm button, nor come back later.
  if (panel !== null && !actions.includes(panel)) setPanel(null);

  function open(next: Panel) {
    setError(null);
    setPrice("");
    setPanel((current) => (current === next ? null : next));
  }

  function close() {
    setPanel(null);
    setError(null);
  }

  // A function `action` on <form> makes React reset the uncontrolled fields once it returns, even when it
  // returns an error, so a refused Move would snap back to the first site. Submitting by hand keeps the choice.
  function submit(action: (formData: FormData) => Promise<StockActionResult>) {
    return (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      startTransition(async () => {
        const result = await action(formData);
        if (result.ok) {
          close();
        } else {
          setError(result.error);
        }
      });
    };
  }

  const unitFields = (
    <>
      <input type="hidden" name="unitId" value={unit.id} />
      <input type="hidden" name="sku" value={unit.sku} />
    </>
  );

  const panelButton = (action: Panel) => (
    <button
      key={action}
      type="button"
      onClick={() => open(action)}
      aria-expanded={panel === action}
      aria-controls="unit-action-panel"
      disabled={pending}
      className={action === "write_off" ? dangerButton : secondaryButton}
    >
      {PANEL_LABELS[action]}
    </button>
  );

  const panelActions = (confirm: string, confirmClass: string) => (
    <div className="flex flex-wrap gap-2">
      <button type="submit" disabled={pending} className={`${confirmBase} ${confirmClass}`}>
        {confirm}
      </button>
      <button type="button" onClick={close} className={cancelButton}>
        Cancel
      </button>
    </div>
  );

  return (
    <section aria-labelledby="actions-heading" className="flex flex-col gap-3">
      <h2 id="actions-heading" className="text-label font-semibold text-ink2">
        Actions
      </h2>

      {finalNote ? <p className="text-ink2">{finalNote}</p> : null}

      {actions.length > 0 ? (
        <div className="flex flex-wrap gap-2" aria-busy={pending}>
          {actions.map((action) => {
            if (action === "reserve" || action === "release") {
              return (
                <form key={action} onSubmit={submit(action === "reserve" ? reserveUnit : releaseUnit)} className="contents">
                  {unitFields}
                  <button
                    type="submit"
                    disabled={pending}
                    className={action === "reserve" ? primaryButton : secondaryButton}
                  >
                    {action === "reserve" ? "Reserve" : "Release reservation"}
                  </button>
                </form>
              );
            }
            return panelButton(action);
          })}
        </div>
      ) : null}

      {note && !finalNote ? <p className="text-label text-ink2">{note}</p> : null}

      {panel === "sell" ? (
        <form id="unit-action-panel" onSubmit={submit(sellUnit)} className={panelClass}>
          {unitFields}
          <span className="font-semibold">Sell this unit for {formatPenceShort(unit.pricePence)}?</span>
          <span className="text-label text-ink2">It will be marked Sold and removed from available stock.</span>
          {panelActions("Confirm sale", "bg-accent text-accent-ink hover:brightness-108")}
        </form>
      ) : null}

      {panel === "move" ? (
        <form id="unit-action-panel" onSubmit={submit(moveUnit)} className={panelClass}>
          {unitFields}
          <label className="flex flex-col gap-1.5">
            <span className={fieldLabel}>Move from {unit.siteName} to</span>
            <select name="siteId" required autoFocus defaultValue={moveTargets[0]?.id} className={controlClass}>
              {moveTargets.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
          {panelActions("Confirm move", "bg-accent text-accent-ink hover:brightness-108")}
        </form>
      ) : null}

      {panel === "reprice" ? (
        <form id="unit-action-panel" onSubmit={submit(repriceUnit)} className={panelClass}>
          {unitFields}
          <label className="flex flex-col gap-1.5">
            <span className={fieldLabel}>New price</span>
            <span className="flex h-11 items-center rounded-md border border-line2 bg-surface pl-3 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent-soft">
              <span aria-hidden className="text-ink3">
                £
              </span>
              <input
                name="price"
                inputMode="decimal"
                autoComplete="off"
                required
                autoFocus
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                aria-describedby="reprice-hint"
                className="h-full min-w-0 flex-1 bg-transparent pr-3 pl-1.5 text-ink outline-none"
              />
            </span>
          </label>
          <span id="reprice-hint" aria-live="polite" className="text-label text-ink2">
            {repriceHint(price, unit.pricePence, unit.costPence)}
          </span>
          {panelActions("Save price", "bg-accent text-accent-ink hover:brightness-108")}
        </form>
      ) : null}

      {panel === "write_off" ? (
        <form id="unit-action-panel" onSubmit={submit(writeOffUnit)} className={panelClass}>
          {unitFields}
          <span className="font-semibold">Write off this unit?</span>
          <span className="text-label text-ink2">
            {"It will be marked Written off and can't be sold."}
            {unit.costPence === undefined ? null : ` Records a loss of ${formatPenceShort(unit.costPence)} at cost.`}
          </span>
          {panelActions("Write off unit", "bg-neg text-neg-ink hover:brightness-108")}
        </form>
      ) : null}

      {error ? (
        <p role="alert" className="text-label text-neg">
          {error}
        </p>
      ) : null}
    </section>
  );
}
