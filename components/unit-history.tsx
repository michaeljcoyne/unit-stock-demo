import { formatDateTime, type TimelineEntry } from "@/lib/unit-history";

/** The unit's history as a vertical timeline, newest first: what happened, a note, who and when. */
export function UnitHistory({ entries }: { entries: TimelineEntry[] }) {
  return (
    <section aria-labelledby="history-heading" className="flex flex-col gap-4">
      <h2 id="history-heading" className="text-label font-semibold text-ink2">
        History
      </h2>
      {entries.length === 0 ? (
        <p className="text-ink2">No changes recorded yet.</p>
      ) : (
        <ol className="flex flex-col">
          {entries.map((entry, index) => (
            <li key={entry.key} className="flex gap-3.5">
              <div aria-hidden className="flex w-2.5 flex-col items-center pt-1.5">
                <span className="size-[9px] shrink-0 rounded-full border-2 border-accent bg-surface" />
                {index < entries.length - 1 ? <span className="mt-1 w-px flex-1 bg-line2" /> : null}
              </div>
              <div className="flex min-w-0 flex-col gap-0.5 pb-5">
                <span className="font-medium">{entry.what}</span>
                {entry.note ? <span className="text-label text-ink2">{entry.note}</span> : null}
                <span className="text-meta text-ink3">
                  {entry.who} · <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
