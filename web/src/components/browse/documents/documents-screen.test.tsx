import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { buildDocuments, type DocumentsListing } from "@/lib/documents";
import { businessDaysInRange } from "@/lib/insights/statement-freshness";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }), usePathname: () => "/browse/documents" }));
vi.mock("next/image", () => ({ default: (props: { alt: string }) => <span role="img" aria-label={props.alt} /> }));
const recheckStatementsAction = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions/statements", () => ({ recheckStatementsAction }));

import { DocumentsScreen } from "./documents-screen";

const TODAY = "2026-11-16"; // Monday: Friday 13/11 is expected
const URL = "https://drive.google.com/drive/folders/test-folder";

const file = (day: string) => ({
  id: `f-${day}`,
  name: `STMT_${day}_synthetic.csv`,
  modifiedTime: `${day}T22:00:00.000Z`,
  createdTime: `${day}T22:00:00.000Z`,
});
const listing = (to: string): DocumentsListing => ({ status: "ok", files: businessDaysInRange("2026-10-01", to).map(file) });
const renderWith = (l: DocumentsListing) => render(<DocumentsScreen data={buildDocuments(l, TODAY, 100)} driveFolderUrl={URL} />);

describe("DocumentsScreen", () => {
  beforeEach(() => {
    refresh.mockClear();
    recheckStatementsAction.mockReset();
  });

  it("one h1, both pins, newest file first with Athens received time, no file links", () => {
    renderWith(listing("2026-11-13"));
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Documents & statements"]);
    const latest = document.getElementById("pin-latest") as HTMLElement;
    expect(latest).toHaveTextContent("13/11");
    expect(latest).toHaveTextContent("Up to date");
    expect(latest.querySelector("[data-status=paid] svg")).not.toBeNull(); // text + icon
    expect(document.getElementById("pin-days")).toHaveTextContent("0working days");
    const list = screen.getByRole("list", { name: /Statements/ });
    const rows = within(list).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("STMT_2026-11-13_synthetic.csv");
    expect(rows[0]).toHaveTextContent("Statement 13/11/2026");
    expect(rows[0]).toHaveTextContent("14/11/2026, 00:00"); // 22:00 UTC = 00:00 Athens
    // Metadata only: the only link out is the documents folder.
    const links = screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("http"));
    expect(links.map((a) => a.getAttribute("href"))).toEqual([URL]);
    expect(document.body.textContent).not.toMatch(/κωδικ|password/i);
  });

  it("the dots have a text alternative and a legend", () => {
    renderWith(listing("2026-11-09"));
    const dots = screen.getByRole("list", { name: "Statement per working day" });
    expect(within(dots).getAllByRole("listitem")).toHaveLength(21);
    expect(dots).toHaveTextContent("Friday 13 November: missing");
    expect(dots).toHaveTextContent("Monday 16 November: expected");
    expect(dots).toHaveTextContent("Monday 9 November: received");
    expect(screen.getByText(/missing 4/)).toBeInTheDocument();
    const legend = screen.getByRole("list", { name: "Legend" });
    expect(legend).toHaveTextContent("Received");
    expect(legend).toHaveTextContent("Missing");
    expect(legend).toHaveTextContent("Expected");
    expect(document.getElementById("pin-latest")).toHaveTextContent("Late");
    expect(document.getElementById("pin-days")).toHaveTextContent("4working days");
  });

  it("'expected' state shows Expected", () => {
    renderWith(listing("2026-11-12"));
    expect(document.getElementById("pin-latest")).toHaveTextContent("Expected");
    expect(document.getElementById("pin-days")).toHaveTextContent("1working day");
  });

  it("Check now calls the existing action, shows its message (the action revalidates this page; no client refresh)", async () => {
    recheckStatementsAction.mockResolvedValue({ ok: true, message: "The latest statement is from 13/11/2026." });
    renderWith(listing("2026-11-13"));
    const button = screen.getByRole("button", { name: "Check now" });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(recheckStatementsAction).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent("The latest statement is from 13/11/2026.");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows the 30 s cooldown message from the action", async () => {
    recheckStatementsAction.mockResolvedValue({ ok: false, message: "A check was just made. Try again in 30 seconds." });
    renderWith(listing("2026-11-13"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Check now" }));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Try again in 30 seconds");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("no access is a calm empty state, not an error", () => {
    renderWith({ status: "no-access" });
    expect(screen.getByText("There is no access to the folder")).toBeInTheDocument();
    expect(screen.getByText(/service account/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Check now" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open documents folder/ })).toHaveAttribute("href", URL);
  });

  it("other failures are an error state", () => {
    renderWith({ status: "error" });
    expect(screen.getByRole("alert")).toHaveTextContent("The folder could not be read");
    expect(screen.queryByText("There is no access to the folder")).toBeNull();
  });
});
