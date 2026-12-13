"use client";

import { ErrorState } from "@/components/glass";

/** Route-group error boundary. Never shows invented values; offers a retry. */
export default function Error({
  reset,
}: {
  error: globalThis.Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div style={{ maxWidth: 560, margin: "0 auto", padding: "32px 0" }}>
      <ErrorState
        title="The data isn't available"
        detail="No made-up values are shown. The connection to the source may be temporarily unavailable; try again."
        onRetry={reset}
      />
    </div>
  );
}
