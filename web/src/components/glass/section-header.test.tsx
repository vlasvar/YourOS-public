import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SectionHeader } from "@/components/glass/section-header";

describe("SectionHeader", () => {
  it("renders an h2 with detail text", () => {
    render(<SectionHeader title="Spending" detail="per day" id="trends" />);
    expect(screen.getByRole("heading", { level: 2, name: "Spending" })).toBeInTheDocument();
    expect(screen.getByText("per day")).toBeInTheDocument();
  });

  it("renders a link or a button action", async () => {
    const onClick = vi.fn();
    const { rerender } = render(<SectionHeader title="Obligations" action={{ label: "All", href: "/obligations" }} />);
    expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("href", "/obligations");
    rerender(<SectionHeader title="Obligations" action={{ label: "Edit", onClick }} headingLevel={3} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole("heading", { level: 3 })).toBeInTheDocument();
  });

  it("has no heading in the quiet variant", () => {
    render(<SectionHeader detail="Σύρε πάνω in γράφημα" onGlow />);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(screen.getByText("Σύρε πάνω in γράφημα")).toBeInTheDocument();
  });
});
