import { STATUS_LABELS, type UnitStatus } from "@/lib/queries/units";

const STYLES: Record<UnitStatus, string> = {
  in_stock: "bg-ok-bg text-ok-fg",
  reserved: "bg-reserved-bg text-reserved-fg",
  sold: "bg-sold-bg text-sold-fg",
  written_off: "bg-off-bg text-off-fg",
};

/** A unit's status: coloured pill with a dot. An unknown status shows as plain text. */
export function StatusPill({ status }: { status: string }) {
  const known = status in STATUS_LABELS;
  const label = known ? STATUS_LABELS[status as UnitStatus] : status;
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-meta font-medium whitespace-nowrap ${
        known ? STYLES[status as UnitStatus] : "bg-sold-bg text-sold-fg"
      }`}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
