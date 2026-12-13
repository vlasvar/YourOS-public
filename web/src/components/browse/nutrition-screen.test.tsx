import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => "/browse/nutrition" }));
vi.mock("@/app/actions/finance", () => ({
  saveGoal: vi.fn(), saveInsurance: vi.fn(), saveAccount: vi.fn(), saveObligation: vi.fn(), saveBill: vi.fn(), saveTransaction: vi.fn(), markBillPaid: vi.fn(), getQuickAddOptions: vi.fn(),
}));
vi.mock("@/app/actions/calendar", () => ({ addPayableToCalendarAction: vi.fn() }));

import { parseNutritionRows } from "@/lib/nutrition-model";

import { NutritionScreen } from "./nutrition-screen";

const TODAY = "2026-11-21";
const HEADER = ["Date"];
const meals = parseNutritionRows([
  HEADER,
  ["21/11/2026", "1", "Ομελέτα 3 αυγών", "220", "350", "18", "21", "1", "3", "120", "estimate", "Chat", "Weight όπως το δήλωσε"],
  ["21/11/2026", "2", "Τσιπούρα με σαλάτες", "450", "750", "32", "42", "15", "25", "", "estimate", "Chat"],
  ["21/11/2026", "3", "Ομελέτα 2 αυγών, γιαούρτι", "300", "450", "25", "32", "8", "12", "", "estimate", "Chat"],
  ["14/11/2026", "1", "Κοτόπουλο", "1900", "2000", "130", "150", "20", "40", "121.4"],
]);

describe("NutritionScreen", () => {
  it("one h1 and the latest day's min–max totals against the targets, in words", () => {
    render(<NutritionScreen meals={meals} today={TODAY} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Nutrition");
    const kcal = screen.getByRole("region", { name: "Calories" });
    expect(kcal).toHaveTextContent("970–1.550");
    expect(kcal).toHaveTextContent("Today");
    expect(kcal).toHaveTextContent("Below target");
    expect(screen.getByRole("region", { name: "Protein" })).toHaveTextContent("75–95");
    const carbs = screen.getByRole("region", { name: "Carbohydrates" });
    expect(carbs).toHaveTextContent("24–40");
    expect(carbs).toHaveTextContent("Within target");
  });

  it("weight card shows the latest reading, the 7-day trend and the change", () => {
    render(<NutritionScreen meals={meals} today={TODAY} />);
    const weight = screen.getByRole("region", { name: "Weight" });
    expect(weight).toHaveTextContent("120,0");
    expect(weight).toHaveTextContent("▼ −1,4 kg over 7 days");
    expect(within(weight).getByRole("img", { name: /2 measurements/ })).toBeInTheDocument();
  });

  it("the metric switch changes the chart readout to grams", async () => {
    render(<NutritionScreen meals={meals} today={TODAY} />);
    const chart = screen.getByRole("region", { name: "Nutrition per day" });
    const readout = () => chart.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(readout()).toHaveTextContent("Calories of the day");
    expect(readout()).toHaveTextContent("970–1.550kcal");
    await userEvent.click(within(chart).getByRole("button", { name: "Protein" }));
    expect(readout()).toHaveTextContent("Protein of the day");
    expect(readout()).toHaveTextContent("75–95g");
  });

  it("a day opens its sheet with every meal", async () => {
    render(<NutritionScreen meals={meals} today={TODAY} />);
    await userEvent.click(screen.getByRole("button", { name: /^Today/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("table")).toHaveTextContent("Τσιπούρα με σαλάτες");
    expect(within(dialog).getAllByRole("row")).toHaveLength(4);
  });

  it("empty tab and failed read never invent zeros", () => {
    const { unmount } = render(<NutritionScreen meals={[]} today={TODAY} />);
    expect(screen.getByText("There are no records yet")).toBeInTheDocument();
    expect(screen.queryByText(/\b0 kcal/)).toBeNull();
    unmount();
    render(<NutritionScreen meals={[]} today={TODAY} error="Nutrition" />);
    expect(screen.getByText(/“Nutrition” failed/)).toBeInTheDocument();
  });
});
