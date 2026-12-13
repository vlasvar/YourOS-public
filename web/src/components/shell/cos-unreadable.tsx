/**
 * Shown instead of the whole app when a cos_* name on Today cannot be read
 * (workbook contract). No numbers, no navigation, no buttons that write.
 */
export function CosUnreadable({ names }: { names: readonly string[] }) {
  return (
    <main
      role="alert"
      style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, background: "var(--bg)", color: "var(--fg)" }}
    >
      <section style={{ maxWidth: 520, textAlign: "center" }}>
        <h1 style={{ fontSize: 22, fontWeight: 600, margin: "0 0 12px" }}>
          Today&apos;s figures can&apos;t be read — tell your assistant
        </h1>
        <p style={{ margin: "0 0 12px", opacity: 0.8 }}>No numbers are shown and nothing is written until this is fixed.</p>
        <p style={{ margin: "0 0 6px", opacity: 0.8 }}>Could not be read:</p>
        <ul aria-label="Names that could not be read" style={{ listStyle: "none", padding: 0, margin: 0, fontFamily: "monospace" }}>
          {names.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
