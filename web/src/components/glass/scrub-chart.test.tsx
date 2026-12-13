import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ScrubChart, type ScrubBar } from "@/components/glass/scrub-chart";
import { bandLayout, chartMarks, niceMax, ticks, yDomainMax } from "@/components/glass/scrub-geometry";

function days(values: (number | null)[], start = 1): ScrubBar[] {
  return values.map((value, i) => {
    const date = `2026-11-${String(start + i).padStart(2, "0")}`;
    return { key: date, date, value, label: `Ημέρα ${start + i}`, detail: value == null ? undefined : `${i + 1} transactions` };
  });
}

function mockPlotRect(element: HTMLElement, width = 300) {
  element.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: 250, width, height: 250, toJSON: () => ({}) });
}

describe("ScrubChart", () => {
  it("is a labelled slider whose value text names the selected bar", () => {
    render(<ScrubChart label="Spending per day" bars={days([10, 20, 30])} selectedIndex={1} />);
    const slider = screen.getByRole("slider", { name: "Spending per day" });
    expect(slider).toHaveAttribute("tabindex", "0");
    expect(slider).toHaveAttribute("aria-valuenow", "1");
    expect(slider.getAttribute("aria-valuetext")).toMatch(/^Ημέρα 2, €20,00, 2 transactions$/);
  });

  it("server-renders one bar per known value and none for unknown days", () => {
    const { container } = render(<ScrubChart label="c" bars={days([10, null, 0, 5, null])} />);
    // three live bars (0 is a real zero) inside the clipped group
    expect(container.querySelectorAll("g[clip-path] rect")).toHaveLength(3);
  });

  it("steps with ←/→/Home/End over known bars only and reports scrub + select", async () => {
    const user = userEvent.setup();
    const onScrub = vi.fn();
    const onSelect = vi.fn();
    render(<ScrubChart label="c" bars={days([1, null, 3, 4, null])} selectedIndex={3} onScrub={onScrub} onSelect={onSelect} />);
    const slider = screen.getByRole("slider");
    slider.focus();

    await user.keyboard("{ArrowLeft}");
    expect(onSelect).toHaveBeenLastCalledWith(2);
    expect(onScrub).toHaveBeenLastCalledWith(2);
    await user.keyboard("{ArrowLeft}");
    expect(onSelect).toHaveBeenLastCalledWith(0); // skips the unknown day 1
    await user.keyboard("{End}");
    expect(onSelect).toHaveBeenLastCalledWith(3);
    expect(slider).toHaveAttribute("aria-valuenow", "3");
    await user.keyboard("{Home}");
    expect(onSelect).toHaveBeenLastCalledWith(0);
    await user.keyboard("{Escape}");
    expect(onScrub).toHaveBeenLastCalledWith(null);
  });

  it("scrubs with a pointer, snapping to the nearest known bar, and commits on release", () => {
    const onScrub = vi.fn();
    const onSelect = vi.fn();
    render(<ScrubChart label="c" bars={days([5, 6, 7, null, null, null])} onScrub={onScrub} onSelect={onSelect} />);
    const slider = screen.getByRole("slider");
    mockPlotRect(slider);

    fireEvent.pointerDown(slider, { clientX: 10, pointerId: 1, pointerType: "touch", buttons: 1 });
    expect(onScrub).toHaveBeenLastCalledWith(0);
    fireEvent.pointerMove(slider, { clientX: 290, pointerId: 1, pointerType: "touch", buttons: 1 });
    expect(onScrub).toHaveBeenLastCalledWith(2); // last third is unknown → snaps to index 2
    fireEvent.pointerUp(slider, { clientX: 290, pointerId: 1, pointerType: "touch" });
    expect(onSelect).toHaveBeenCalledWith(2);
    expect(onScrub).toHaveBeenLastCalledWith(null);
  });

  it("releases a mouse hover scrub when the pointer leaves", () => {
    const onScrub = vi.fn();
    render(<ScrubChart label="c" bars={days([5, 6])} onScrub={onScrub} />);
    const slider = screen.getByRole("slider");
    mockPlotRect(slider);
    fireEvent.pointerMove(slider, { clientX: 250, pointerType: "mouse" });
    expect(onScrub).toHaveBeenLastCalledWith(1);
    fireEvent.pointerLeave(slider, { pointerType: "mouse" });
    expect(onScrub).toHaveBeenLastCalledWith(null);
  });

  it("renders an empty chart as a labelled image with no focus stop", () => {
    render(<ScrubChart label="Spending" bars={[]} />);
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: /No recorded purchases in this period/ })).not.toHaveAttribute("tabindex");
  });

  it("handles a single bar, all zeros and 365 bars", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ScrubChart label="c" bars={days([12])} />);
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuemax", "0");

    rerender(<ScrubChart label="c" bars={days([0, 0, 0])} average={0} />);
    expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toMatch(/0,00/);

    const many: ScrubBar[] = Array.from({ length: 365 }, (_, i) => {
      const d = new Date(Date.UTC(2025, 10, 15 + i)).toISOString().slice(0, 10);
      return { key: d, date: d, value: (i * 7) % 90, label: d };
    });
    rerender(<ScrubChart label="c" bars={many} />);
    const slider = screen.getByRole("slider");
    slider.focus();
    await user.keyboard("{Home}");
    expect(slider).toHaveAttribute("aria-valuenow", "0");
    await user.keyboard("{End}");
    expect(slider).toHaveAttribute("aria-valuenow", "364");
  });
});

describe("scrub geometry", () => {
  it("matches d3's nice domain and three ticks", () => {
    expect(niceMax(50.82)).toBe(55);
    expect(ticks(55, 3)).toEqual([0, 20, 40]);
    expect(yDomainMax([0, 0])).toBe(10);
    expect(ticks(10, 3)).toEqual([0, 5, 10]);
    expect(yDomainMax([null])).toBe(10);
  });

  it("lays out bands like scaleBand with .32/.15 padding", () => {
    const band = bandLayout(3);
    expect(band.x(0)).toBeCloseTo(band.step * 0.15);
    expect(band.bandwidth).toBeCloseTo(band.step * 0.68);
    expect(band.indexAt(0)).toBe(0);
    expect(band.indexAt(1)).toBe(2);
  });

  it("places x labels at Mondays and the first bar", () => {
    const marks = chartMarks(days([1, 1, 1, 1, 1, 1, 1, 1, 1, 1]));
    // 1 Nov 2026 is a Sunday; Mondays are the 2nd and 9th
    expect(marks.map((m) => m.text)).toEqual(["1", "2", "9"]);
    expect(chartMarks(days([1, 1, 1], 9), "week").map((m) => m.text)).toHaveLength(3);
  });
});
