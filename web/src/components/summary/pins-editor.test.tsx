import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_PINS, PIN_IDS, PinsEditor, parsePins, serializePins, usePinsConfig } from "./pins-editor";

function Probe() {
  const config = usePinsConfig();
  return <p data-testid="probe">{serializePins(config)}</p>;
}

describe("pins cookie", () => {
  beforeEach(() => {
    document.cookie = "pins=; path=/; max-age=0";
  });

  it("parses order and hidden pins, drops unknown ids and appends missing ones", () => {
    expect(parsePins(null)).toEqual(DEFAULT_PINS);
    const c = parsePins("max,-spent,bogus,max,available");
    expect(c.order.slice(0, 3)).toEqual(["max", "spent", "available"]);
    expect(c.order).toHaveLength(PIN_IDS.length);
    expect(c.hidden).toEqual(["spent"]);
    expect(parsePins(serializePins(c))).toEqual(c);
  });

  it("the editor reorders and hides pins and stores them in the pins cookie", async () => {
    render(
      <>
        <Probe />
        <PinsEditor open onClose={() => {}} fallbackFocus={() => null} />
      </>,
    );
    const dialog = screen.getByRole("dialog", { name: "Pinned" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Move down: Available" }));
    await userEvent.click(within(dialog).getByRole("switch", { name: "Spending" }));
    expect(screen.getByTestId("probe")).toHaveTextContent("perday,available,-spent,count");
    expect(document.cookie).toContain("pins=perday%2Cavailable%2C-spent");
    await act(async () => {
      await userEvent.click(within(dialog).getByRole("button", { name: "Reset" }));
    });
    expect(screen.getByTestId("probe")).toHaveTextContent(serializePins(DEFAULT_PINS));
  });
});
