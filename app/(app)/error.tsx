"use client";

import { RecoveryScreen } from "@/components/recovery-screen";

/** A failed data load under the signed-in layout: the header stays, the page body becomes the recovery screen. `retry` re-fetches the server components; `reset` would not. */
export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return <RecoveryScreen retry={retry} />;
}
