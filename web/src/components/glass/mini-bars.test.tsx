import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MiniBars } from "@/components/glass/mini-bars";

describe("MiniBars", () => {
  it("is a labelled image with at most seven bars", () => {
    const values = Array.from({ length: 10 }, (_, i) => ({ key: String(i), value: i }));
    const { container } = render(<MiniBars label="Spending over the last days" values={values} />);
    expect(screen.getByRole("img", { name: "Spending over the last days" })).toBeInTheDocument();
    expect(container.querySelectorAll("rect")).toHaveLength(7);
  });

  it("keeps a visible stub for zero and unknown values", () => {
    const { container } = render(<MiniBars label="m" values={[{ key: "a", value: 0 }, { key: "b", value: null }]} />);
    for (const rect of container.querySelectorAll("rect")) expect(Number(rect.getAttribute("height"))).toBeGreaterThanOrEqual(3);
  });
});
