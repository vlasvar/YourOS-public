import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ReadoutPills } from "@/components/glass/readout-pills";

describe("ReadoutPills", () => {
  it("is a named list with one item per value; missing values show —", () => {
    render(
      <ReadoutPills
        label="Στοιχεία of the day"
        items={[
          { label: "Spending", value: "€17,26", color: "spend" },
          { label: "Transactions", value: null, color: "count" },
        ]}
      />,
    );
    const list = screen.getByRole("list", { name: "Στοιχεία of the day" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Spending€17,26");
    expect(items[1]).toHaveTextContent("Transactions—");
  });
});
