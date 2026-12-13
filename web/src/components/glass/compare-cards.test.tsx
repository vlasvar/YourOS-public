import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HighlightCard, NO_COMPARISON, TREND_SENTENCES, TrendCard } from "@/components/glass/compare-cards";

const weeks = Array.from({ length: 8 }, (_, i) => ({ key: `w${i}`, value: 40 + i }));

describe("TrendCard", () => {
  it("shows the sentence for the direction and a labelled chart with both averages", () => {
    render(<TrendCard label="Spending" direction="lower" weeks={weeks} recent={42} base={50} />);
    expect(screen.getByRole("region", { name: "Spending" })).toBeInTheDocument();
    expect(screen.getByText(TREND_SENTENCES.lower)).toBeInTheDocument();
    const chart = screen.getByRole("img", { name: /Average daily spending per week/ });
    expect(chart).toHaveTextContent(/€50,00/);
    expect(chart).toHaveTextContent(/€42,00/);
  });

  it("says there is not enough data when the comparison is unknown", () => {
    render(<TrendCard label="Spending" direction={null} weeks={[]} recent={null} base={null} />);
    expect(screen.getByText(NO_COMPARISON)).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});

describe("HighlightCard", () => {
  const sentences = { lower: "λιγότερα", higher: "περισσότερα", similar: "ίδια" };

  it("pairs each value with its label in a description list; unknown is —", () => {
    render(
      <HighlightCard
        label="Month"
        direction="higher"
        sentences={sentences}
        current={{ label: "This month", value: 60 }}
        previous={{ label: "Previous month", value: null }}
      />,
    );
    expect(screen.getByText("περισσότερα")).toBeInTheDocument();
    const terms = screen.getAllByRole("term");
    expect(terms.map((t) => t.textContent)).toEqual(["This month", "Previous month"]);
    const values = screen.getAllByRole("definition").filter((d) => !d.hasAttribute("aria-hidden"));
    expect(values[0]).toHaveTextContent(/€60,00per day/);
    expect(values[1]).toHaveTextContent("—per day");
  });
});
