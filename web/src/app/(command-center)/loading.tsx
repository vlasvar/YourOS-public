import { PinGrid, Skeleton } from "@/components/glass";

/** Route-group loading state: glass skeletons with the footprint of the real screens (pins, chart, rows). */
export default function Loading() {
  return (
    <div style={{ display: "grid", gap: 22 }}>
      <PinGrid>
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} variant="pin" label="Loading data…" />
        ))}
      </PinGrid>
      <Skeleton variant="chart" label="Loading chart…" />
      <Skeleton variant="row" count={5} label="Loading transactions…" />
    </div>
  );
}
