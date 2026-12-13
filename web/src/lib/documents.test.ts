import { describe, expect, it } from "vitest";

import { addDays, toDate } from "@/lib/insights/dates";
import { businessDaysInRange } from "@/lib/insights/statement-freshness";

import { buildDocuments, dotsSummary, formatReceived, type DocumentsData } from "./documents";

const file = (day: string, received = `${addDays(day, 1)}T07:30:00.000Z`) => ({
  id: `f-${day}`,
  name: `STMT_${day}_synthetic.csv`,
  modifiedTime: received,
  createdTime: received,
});
/** Files for every working day in [from, to]. */
const filesFor = (from: string, to: string) => businessDaysInRange(from, to).map((d) => file(d));
const ok = (d: DocumentsData) => {
  if (d.status !== "ok") throw new Error("expected ok");
  return d;
};
const stateOf = (d: DocumentsData, day: string) => ok(d).dots.find((x) => x.date === day)?.state;

describe("statement dots: every weekday (week of Mon 2026-11-16), folder up to date", () => {
  it.each([
    ["2026-11-16", "Mon", "2026-11-13", ["2026-11-16"]],
    ["2026-11-17", "Tue", "2026-11-16", ["2026-11-17"]],
    ["2026-11-18", "Wed", "2026-11-17", ["2026-11-18"]],
    ["2026-11-19", "Thu", "2026-11-18", ["2026-11-19"]],
    ["2026-11-20", "Fri", "2026-11-19", ["2026-11-20"]],
    ["2026-11-21", "Sat", "2026-11-19", ["2026-11-20"]],
    ["2026-11-22", "Sun", "2026-11-19", ["2026-11-20"]],
  ])("%s (%s): expected %s, pending %j", (today, _d, expected, pending) => {
    const data = ok(buildDocuments({ status: "ok", files: filesFor("2026-10-01", expected) }, today, 100));
    expect(data.freshness.expected).toBe(expected);
    expect(data.freshness.state).toBe("ok");
    expect(data.daysWithout).toBe(0);
    // One dot per working day in the last 30 calendar days, never a weekend.
    expect(data.dots.every((x) => ![0, 6].includes(toDate(x.date).getUTCDay()))).toBe(true);
    expect(data.dots.map((x) => x.date)).toEqual(businessDaysInRange(addDays(today, -29), today));
    expect(data.dots.filter((x) => x.state === "pending").map((x) => x.date)).toEqual(pending);
    expect(data.dots.filter((x) => x.state !== "pending").every((x) => x.state === "received")).toBe(true);
  });
});

describe("buildDocuments", () => {
  it("late: due days without a file are missing, and counted as days without a statement", () => {
    const data = ok(buildDocuments({ status: "ok", files: filesFor("2026-10-01", "2026-11-09") }, "2026-11-16", 100));
    expect(data.freshness.state).toBe("late");
    expect(data.latest).toBe("2026-11-09");
    for (const d of ["2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13"]) expect(stateOf(data, d)).toBe("missing");
    expect(stateOf(data, "2026-11-16")).toBe("pending");
    expect(data.daysWithout).toBe(4);
    expect(dotsSummary(data)).toContain("missing 4");
  });

  it("expected: the expected day still in transit is pending, not missing", () => {
    const data = ok(buildDocuments({ status: "ok", files: filesFor("2026-10-20", "2026-11-12") }, "2026-11-16", 100));
    expect(data.freshness.state).toBe("expected");
    expect(stateOf(data, "2026-11-13")).toBe("pending");
    expect(data.daysWithout).toBe(1);
  });

  it("a listing cut at its page size marks older days unknown instead of missing", () => {
    const files = filesFor("2026-10-26", "2026-11-13"); // 15 working days
    expect(files).toHaveLength(15);
    const data = ok(buildDocuments({ status: "ok", files }, "2026-11-16", 15));
    expect(data.truncated).toBe(true);
    expect(stateOf(data, "2026-10-23")).toBe("unknown");
    expect(stateOf(data, "2026-10-26")).toBe("received");
    expect(data.counts.missing).toBe(0);
    // The same files with a bigger page size: the listing is complete, so the gap is real.
    expect(stateOf(buildDocuments({ status: "ok", files }, "2026-11-16", 100), "2026-10-23")).toBe("missing");
  });

  it("lists files newest first; names without a date are kept but do not count", () => {
    const data = ok(
      buildDocuments(
        { status: "ok", files: [file("2026-11-10"), { id: "x", name: "readme.txt", modifiedTime: null, createdTime: null }, file("2026-11-13")] },
        "2026-11-16",
        100,
      ),
    );
    expect(data.files.map((f) => f.id)).toEqual(["f-2026-11-13", "f-2026-11-10", "x"]);
    expect(data.files[2].date).toBeNull();
    expect(data.latest).toBe("2026-11-13");
  });

  it("an empty folder is late with no latest", () => {
    const data = ok(buildDocuments({ status: "ok", files: [] }, "2026-11-16", 15));
    expect(data.latest).toBeNull();
    expect(data.daysWithout).toBeNull();
    expect(data.freshness.state).toBe("late");
  });

  it("passes no-access and error through", () => {
    expect(buildDocuments({ status: "no-access" }, "2026-11-16", 15)).toEqual({ status: "no-access", today: "2026-11-16" });
    expect(buildDocuments({ status: "error" }, "2026-11-16", 15)).toEqual({ status: "error", today: "2026-11-16" });
  });
});

describe("formatReceived", () => {
  it("shows the Athens date and time", () => {
    const text = formatReceived("2026-11-14T07:30:00.000Z");
    expect(text).toContain("14/11/2026");
    expect(text).toContain("09:30");
    expect(formatReceived(null)).toBe("—");
    expect(formatReceived("nope")).toBe("—");
  });
});
