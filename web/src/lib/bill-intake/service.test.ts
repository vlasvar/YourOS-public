import { describe, expect, it } from "vitest";

import { BillIntakeService } from "@/lib/bill-intake/service";
import { SheetsBillIntakeRepository } from "@/lib/bill-intake/repository";
import { FakeSheetsRepository } from "@/lib/sheets/fake-repository";
import { CommandCenterService } from "@/lib/sheets/service";

function candidate(overrides: Record<string, unknown> = {}) {
  return {
    "Candidate ID": "candidate-1", "Gmail Message ID": "gmail-1", "Thread ID": "thread-1",
    "Received At": "2026-08-14T06:00:00Z", Provider: "Example Power", Bill: "Electricity bill",
    "Due Date": "2026-08-20", Amount: 80, Currency: "EUR",
    "Evidence Status": "Confirmed candidate", "Scan Status": "Pending review",
    "Source Evidence": "Trusted Example Power email", Notes: null, "Created At": "2026-08-14T06:00:00Z",
    "Updated At": "2026-08-14T06:00:00Z", "Reviewed At": null,
    "Linked Bill Record ID": null, Fingerprint: "fingerprint", ...overrides,
  };
}

describe("BillIntakeService", () => {
  it("approves an evidence-complete candidate into one verified Bill and links it", async () => {
    const sheets = new FakeSheetsRepository({ "Bill Intake": [candidate()], Bills: [] });
    const service = new BillIntakeService(
      new SheetsBillIntakeRepository(sheets), new CommandCenterService(sheets), sheets,
      () => new Date("2026-08-14T07:00:00Z"),
    );
    const result = await service.approve("candidate-1");
    expect(result.scanStatus).toBe("Approved");
    expect(result.linkedBillRecordId).toBeTruthy();
    expect(await sheets.readTable("Bills")).toHaveLength(1);
    await service.approve("candidate-1");
    expect(await sheets.readTable("Bills")).toHaveLength(1);
  });

  it("refuses incomplete candidates", async () => {
    const sheets = new FakeSheetsRepository({ "Bill Intake": [candidate({ Amount: null })], Bills: [] });
    const service = new BillIntakeService(
      new SheetsBillIntakeRepository(sheets), new CommandCenterService(sheets), sheets,
    );
    await expect(service.approve("candidate-1")).rejects.toThrow("complete amount and due date");
    expect(await sheets.readTable("Bills")).toHaveLength(0);
  });

  it("links an existing live Bill when its Google Sheet due date is a serial number", async () => {
    const sheets = new FakeSheetsRepository({
      "Bill Intake": [candidate()],
      Bills: [{
        "Record ID": "existing-bill", Bill: "Electricity bill", Provider: "Example Power",
        "Due Date": 46254, Amount: 80, Currency: "EUR", Status: "Upcoming",
      }],
    });
    const service = new BillIntakeService(
      new SheetsBillIntakeRepository(sheets), new CommandCenterService(sheets), sheets,
      () => new Date("2026-08-14T07:00:00Z"),
    );
    const result = await service.approve("candidate-1");
    expect(result.linkedBillRecordId).toBe("existing-bill");
    expect(await sheets.readTable("Bills")).toHaveLength(1);
  });

  it("rejects a candidate without creating a Bill", async () => {
    const sheets = new FakeSheetsRepository({ "Bill Intake": [candidate()], Bills: [] });
    const service = new BillIntakeService(
      new SheetsBillIntakeRepository(sheets), new CommandCenterService(sheets), sheets,
    );
    expect((await service.reject("candidate-1")).scanStatus).toBe("Rejected");
    expect(await sheets.readTable("Bills")).toHaveLength(0);
  });
});
