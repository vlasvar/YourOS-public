import { EmptyState } from "@/components/glass";

export default function NotFound() {
  return (
    <div style={{ maxWidth: 560, margin: "0 auto", padding: "32px 0" }}>
      <h1 className="sr-only-glass">Page not found</h1>
      <EmptyState title="Page not found" detail="This link doesn't lead anywhere in YourOS." action={{ label: "Back to Summary", href: "/" }} />
    </div>
  );
}
