import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Ring } from "@/components/glass/ring";

describe("Ring", () => {
  it("is an image with the given description", () => {
    render(<Ring progress={0.5} label="Ημέρα 16 of 31" />);
    expect(screen.getByRole("img", { name: "Ημέρα 16 of 31" })).toBeInTheDocument();
  });

  it("draws the remaining arc only while time is left and only the track when unknown", () => {
    const { container, rerender } = render(<Ring progress={0.25} label="r" />);
    expect(container.querySelectorAll("circle")).toHaveLength(2);
    rerender(<Ring progress={1} label="r" />);
    expect(container.querySelectorAll("circle")).toHaveLength(1);
    rerender(<Ring progress={null} label="r" />);
    expect(container.querySelectorAll("circle")).toHaveLength(1);
    rerender(<Ring progress={0} label="r" />);
    expect(container.querySelectorAll("circle")).toHaveLength(2);
  });
});
