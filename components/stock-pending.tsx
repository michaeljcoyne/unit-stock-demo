"use client";

import { createContext, useContext, useTransition, type ReactNode, type TransitionStartFunction } from "react";

type Pending = { pending: boolean; startTransition: TransitionStartFunction };

const PendingContext = createContext<Pending | null>(null);

/**
 * Shares one transition between the filters and the results under them: the filters run their URL
 * update in it, and the results show it is pending until the new rows are in. Renders no element of
 * its own, so the page's layout is unchanged.
 */
export function StockPending({ children }: { children: ReactNode }) {
  const [pending, startTransition] = useTransition();
  return <PendingContext value={{ pending, startTransition }}>{children}</PendingContext>;
}

/** The shared transition, or a plain one outside `StockPending` (a filter form on its own still works). */
export function useStockPending(): Pending {
  const shared = useContext(PendingContext);
  const [pending, startTransition] = useTransition();
  return shared ?? { pending, startTransition };
}

/**
 * The table, cards or empty state, and the pager. While a filter or search is loading, the current
 * rows stay in place, dimmed and `aria-busy`, with a thin indeterminate bar along their top edge.
 */
export function StockResults({ children }: { children: ReactNode }) {
  const { pending } = useStockPending();
  return (
    <div aria-busy={pending} className="relative flex flex-col gap-5">
      {pending ? (
        <div aria-hidden data-testid="results-pending-bar" className="absolute inset-x-0 -top-3 h-[3px] overflow-hidden rounded-full bg-accent-soft">
          <span className="pending-bar block h-full w-2/5 rounded-full bg-accent" />
        </div>
      ) : null}
      <div className={`flex flex-col gap-5 transition-opacity duration-150 motion-reduce:transition-none ${pending ? "opacity-60" : ""}`}>
        {children}
      </div>
    </div>
  );
}
