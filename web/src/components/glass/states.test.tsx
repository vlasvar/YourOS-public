import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { EmptyState, ErrorState, Skeleton } from "@/components/glass/states";

describe("EmptyState", () => {
  it("shows title, detail and an action", async () => {
    const onClick = vi.fn();
    render(<EmptyState title="Nothing open" detail="None υποχρέωση." action={{ label: "Add", onClick }} />);
    expect(screen.getByText("Nothing open")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("ErrorState", () => {
  it("is an alert naming the failed sheet read, with retry", async () => {
    const onRetry = vi.fn();
    render(<ErrorState source="Transactions" onRetry={onRetry} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Didn't load");
    expect(alert).toHaveTextContent("“Transactions”");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("Skeleton", () => {
  it.each(["pin", "chart", "row", "text"] as const)("%s is a busy status announcing loading", (variant) => {
    render(<Skeleton variant={variant} />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent("Loading…");
  });
});
