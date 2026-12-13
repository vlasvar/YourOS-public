import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusChip, type ChipStatus } from "@/components/glass/status-chip";

describe("StatusChip", () => {
  it.each<[ChipStatus, string]>([
    ["paid", "Paid"],
    ["open", "Open"],
    ["overdue", "Overdue"],
    ["estimate", "Estimate"],
    ["stale", "Stale"],
    ["unknown", "Unknown"],
  ])("%s carries a text label and a decorative icon", (status, text) => {
    const { container } = render(<StatusChip status={status} />);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("accepts a custom label", () => {
    render(<StatusChip status="paid" label="Up to date" />);
    expect(screen.getByText("Up to date")).toBeInTheDocument();
  });
});
