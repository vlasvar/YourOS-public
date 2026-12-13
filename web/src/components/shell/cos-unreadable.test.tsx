import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CosUnreadable } from "@/components/shell/cos-unreadable";

describe("CosUnreadable", () => {
  it("says what is wrong, lists the names, and offers nothing to click", () => {
    render(<CosUnreadable names={["cos_free", "cos_to_pay"]} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Today's figures can't be read — tell your assistant");
    expect(screen.getByText("cos_free")).toBeInTheDocument();
    expect(screen.getByText("cos_to_pay")).toBeInTheDocument();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryByText(/€/)).not.toBeInTheDocument();
  });
});
