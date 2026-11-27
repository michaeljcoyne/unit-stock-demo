import { formatPenceShort } from "@/lib/money";
import { conditionLabel } from "@/lib/queries/units";
import type { UnitEvent, UnitState } from "@/lib/queries/unit-detail";

/** One line of the history timeline. */
export type TimelineEntry = {
  key: string;
  what: string;
  note: string | null;
  who: string;
  at: string;
};

/** Shown as "who" for changes made with nobody signed in: the demo seed, a migration. */
export const SYSTEM_ACTOR = "System";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONDON_PARTS = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Europe/London",
});

/**
 * The date and time in UK time, whatever the server's zone. The month names are ours, not ICU's,
 * which writes September as "Sept" in en-GB.
 */
function londonParts(iso: string) {
  const parts = Object.fromEntries(
    LONDON_PARTS.formatToParts(new Date(iso)).map((part) => [part.type, part.value]),
  );
  return {
    date: `${Number(parts.day)} ${MONTHS[Number(parts.month) - 1]} ${parts.year}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** "2026-11-18T16:25:00Z" → "18 Nov 2026, 16:25", in UK time. */
export function formatDateTime(iso: string): string {
  const { date, time } = londonParts(iso);
  return `${date}, ${time}`;
}

/** "2026-11-12T09:14:00Z" → "12 Nov 2026", in UK time. */
export function formatDate(iso: string): string {
  return londonParts(iso).date;
}

type Context = {
  siteName: (siteId: number) => string;
  /** Managers see cost on the received and written-off entries; nobody else does. */
  showCost: boolean;
};

function money(pence: number | undefined): string {
  return pence === undefined ? "?" : formatPenceShort(pence);
}

function site(context: Context, siteId: number | undefined): string {
  return siteId === undefined ? "?" : context.siteName(siteId);
}

/** What an "edited" event changed, for its note: the fields that are not stock actions. */
function editedNote(from: UnitState, to: UnitState, showCost: boolean): string | null {
  const parts: string[] = [];
  if (to.title !== undefined) parts.push(`Title “${to.title}”`);
  if (to.category !== undefined) parts.push(`Category ${to.category}`);
  if (to.condition !== undefined) {
    parts.push(
      from.condition === undefined
        ? `Condition ${conditionLabel(to.condition)}`
        : `Condition ${conditionLabel(from.condition)} → ${conditionLabel(to.condition)}`,
    );
  }
  if (showCost && to.cost_pence !== undefined) parts.push(`Cost ${money(to.cost_pence)}`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * The history timeline, newest first. The events come oldest first, so the unit's state can be
 * followed along them: a sale only records the status, and the entry reads "Sold for" the price
 * at that moment. A "received" event becomes two entries, "Priced at" above "Received at", as
 * the design draws them.
 */
export function describeHistory(events: readonly UnitEvent[], context: Context): TimelineEntry[] {
  const state: UnitState = {};
  const entries: TimelineEntry[] = [];

  for (const event of events) {
    const from = event.fromState ?? {};
    const to = event.toState;
    Object.assign(state, to);
    const base = { who: event.actorName ?? SYSTEM_ACTOR, at: event.at };
    const add = (suffix: string, what: string, note: string | null = null) =>
      entries.push({ key: `${event.id}-${suffix}`, what, note, ...base });

    switch (event.kind) {
      case "received": {
        const booked = `Booked in as ${conditionLabel(to.condition ?? "")}`;
        const cost = context.showCost && to.cost_pence !== undefined ? ` · cost ${money(to.cost_pence)}` : "";
        add("received", `Received at ${site(context, to.site_id)}`, booked + cost);
        add("priced", `Priced at ${money(to.price_pence)}`);
        break;
      }
      case "moved":
        add("moved", `Moved ${site(context, from.site_id)} → ${site(context, to.site_id)}`);
        break;
      case "repriced":
        add("repriced", `Repriced ${money(from.price_pence)} → ${money(to.price_pence)}`);
        break;
      case "reserved":
        add("reserved", "Reserved");
        break;
      case "released":
        add("released", "Reservation released");
        break;
      case "sold":
        add("sold", `Sold for ${money(state.price_pence)}`);
        break;
      case "written_off":
        add(
          "written-off",
          "Written off",
          context.showCost && state.cost_pence !== undefined ? `Loss ${money(state.cost_pence)} at cost` : null,
        );
        break;
      default:
        add("edited", "Details edited", editedNote(from, to, context.showCost));
    }
  }

  return entries.reverse();
}
