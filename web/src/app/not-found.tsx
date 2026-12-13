import Link from "next/link";

/** Global 404 (unmatched URLs). Renders inside the root layout, outside the app shell. */
export default function NotFound() {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, textAlign: "center", background: "var(--bg)", color: "var(--fg)" }}>
      <div style={{ display: "grid", gap: 12, maxWidth: 420 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>Page not found</h1>
        <p style={{ color: "var(--fg-2)", margin: 0 }}>This link doesn&apos;t lead anywhere in YourOS.</p>
        <Link href="/" prefetch={false} style={{ color: "var(--fg)", fontWeight: 600 }}>
          Back to Summary
        </Link>
      </div>
    </main>
  );
}
