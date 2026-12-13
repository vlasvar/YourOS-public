"use client";

import { useRouter } from "next/navigation";

import { ErrorState } from "@/components/glass";

/** Names the Sheet read(s) that failed and offers a server re-read. */
export function ObligationsError({ sources }: { sources: string[] }) {
  const router = useRouter();
  const names = sources.map((s) => `“${s}”`).join(", ");
  return (
    <ErrorState
      detail={`Reading the sheets ${names} failed. No obligations are shown rather than show wrong amounts.`}
      onRetry={() => router.refresh()}
    />
  );
}
