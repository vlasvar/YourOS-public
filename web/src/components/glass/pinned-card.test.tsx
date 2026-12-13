import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PinGrid, PinnedCard } from "@/components/glass/pinned-card";

describe("PinnedCard", () => {
  it("is a labelled region showing an em dash for an unknown value, never 0", () => {
    render(<PinnedCard label="Available" color="cash" value={null} when="until 24/11" />);
    const card = screen.getByRole("region", { name: "Available" });
    expect(card).toHaveTextContent("—");
    expect(card).not.toHaveTextContent(/\b0\b/);
  });

  it("becomes one link whose name carries label, value and unit", () => {
    render(<PinnedCard label="Transactions" color="count" value="4" unit="purchases" href="/spending" when="14 Nov" />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/spending");
    expect(link).toHaveAccessibleName(/Transactions.*4.*purchases/);
  });

  it("becomes a button when given onClick", async () => {
    const onClick = vi.fn();
    render(<PinnedCard label="Spending" color="spend" value="€12,00" onClick={onClick} />);
    await userEvent.click(screen.getByRole("button", { name: /Spending/ }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("groups cards in a named grid", () => {
    render(
      <PinGrid label="Pinned">
        <PinnedCard label="Α" color="day" value="1" />
      </PinGrid>,
    );
    expect(screen.getByRole("region", { name: "Pinned" })).toContainElement(screen.getByRole("region", { name: "Α" }));
  });
});
