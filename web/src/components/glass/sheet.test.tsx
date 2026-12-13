import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it } from "vitest";

import { Sheet } from "@/components/glass/sheet";

function Harness() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} onClick={() => setOpen(true)}>
        Άνοιγμα
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Σήμανση" description="Rent" triggerRef={trigger}>
        <input aria-label="Date" />
        <button>Paid</button>
      </Sheet>
    </>
  );
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

describe("Sheet", () => {
  it("opens as a named modal dialog with its description and focuses the first field", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Άνοιγμα" }));
    const dialog = screen.getByRole("dialog", { name: "Σήμανση" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleDescription("Rent");
    expect(screen.getByRole("textbox", { name: "Date" })).toHaveFocus();
  });

  it("traps Tab inside and closes on Esc, returning focus to the trigger", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Άνοιγμα" });
    await user.click(trigger);
    await user.tab();
    expect(screen.getByRole("button", { name: "Paid" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Paid" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await frame();
    expect(trigger).toHaveFocus();
  });

  it("closes from the close button", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Άνοιγμα" }));
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
