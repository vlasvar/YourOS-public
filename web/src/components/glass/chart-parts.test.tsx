import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ChartLegend, ChartReadout, PeriodNav } from "@/components/glass/chart-parts";

describe("ChartReadout", () => {
  it("is a polite live region with eyebrow, value and detail; unknown is —", () => {
    const { rerender } = render(<ChartReadout eyebrow="Average" value={53.6} unit="per day" detail="November 2026" />);
    const region = screen.getByText("Average").parentElement as HTMLElement;
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveTextContent(/€53,60/);
    rerender(<ChartReadout eyebrow="Average" value={null} />);
    expect(region).toHaveTextContent("—");
  });
});

describe("PeriodNav", () => {
  it("has named previous/next buttons and an optional jump-to-current", async () => {
    const user = userEvent.setup();
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    const onCurrent = vi.fn();
    render(<PeriodNav onPrevious={onPrevious} onNext={onNext} nextDisabled currentLabel="Current month" onCurrent={onCurrent} />);
    await user.click(screen.getByRole("button", { name: "Previous period" }));
    expect(onPrevious).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Next period" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Current month" }));
    expect(onCurrent).toHaveBeenCalledOnce();
  });

  it("hides the current button when already on the current period", () => {
    render(<PeriodNav onPrevious={() => {}} onNext={() => {}} onCurrent={() => {}} showCurrent={false} currentLabel="Current month" />);
    expect(screen.queryByRole("button", { name: "Current month" })).not.toBeInTheDocument();
  });
});

describe("ChartLegend", () => {
  it("lists each series by text", () => {
    render(<ChartLegend items={[{ label: "Τάση", color: "day" }, { label: "Period average", color: "count", dashed: true }]} />);
    expect(screen.getByText("Τάση")).toBeInTheDocument();
    expect(screen.getByText("Period average")).toBeInTheDocument();
  });
});
