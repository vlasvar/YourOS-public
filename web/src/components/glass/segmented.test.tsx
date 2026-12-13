import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Segmented } from "@/components/glass/segmented";

const OPTIONS = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
] as const;

function Harness({ onChange }: { onChange: (v: string) => void }) {
  const [value, setValue] = useState<(typeof OPTIONS)[number]["value"]>("month");
  return (
    <Segmented
      label="Period"
      options={OPTIONS}
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange(v);
      }}
    />
  );
}

describe("Segmented", () => {
  it("is a named group of toggle buttons with one pressed", () => {
    render(<Harness onChange={() => {}} />);
    expect(screen.getByRole("group", { name: "Period" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Month" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Year" })).toHaveAttribute("aria-pressed", "false");
  });

  it("changes on click and with arrow keys", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Year" }));
    expect(onChange).toHaveBeenLastCalledWith("year");
    await user.keyboard("{ArrowLeft}");
    expect(onChange).toHaveBeenLastCalledWith("month");
    expect(screen.getByRole("button", { name: "Month" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(onChange).toHaveBeenLastCalledWith("week");
  });

  it("does not fire for the already-selected segment", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Month" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
