import { describe, expect, it } from "vitest";

import { CommandCenterService, DuplicateRecordError, VerificationError } from "@/lib/sheets/service";
import { FakeSheetsRepository } from "@/lib/sheets/fake-repository";
import { SheetContractError } from "@/lib/finance/normalizers";

describe("CommandCenterService mutations", () => {
  it("loads a typed snapshot from the repository tables", async () => {
    const repository = new FakeSheetsRepository({
      Accounts: [
        {
          "Record ID": "cash",
          Account: "Checking",
          Type: "Current",
          Status: "Active",
          "Reported Balance": 500,
          "Include in Liquidity": true,
          "Liquidity Missing": false,
        },
      ],
    }, { matrices: {
      "Annual Plan": [["Title"], [], ["Line Item", "Σεπ 2026", "Annual Total"], ["Total Known Inflows", 3115, 3115], ["Total Known Outflows", 3032, 3032], ["Base Surplus (includes groceries)", 83, 83]],
      Checks: [["Title"], [], ["Check", "Actual", "Expected", "Difference", "Tolerance", "Status", "Notes"], ["Pending pairs", 4, 0, 4, 0, "REVIEW", "Review settlements"]],
    } });
    const service = new CommandCenterService(repository);
    const snapshot = await service.loadSnapshot(new Date("2026-08-12T09:00:00+03:00"));

    expect(snapshot.accounts[0]?.name).toBe("Checking");
    expect(snapshot.kpis.confirmedLiquidity).toBe(500);
    expect(snapshot.annualPlan[0]).toMatchObject({ month: "Σεπ 2026", baseSurplus: 83 });
    expect(snapshot.checks[0]).toMatchObject({ name: "Pending pairs", status: "REVIEW" });
  });

  it("isolates a failed Sheet section without discarding healthy sections", async () => {
    class PartialFailureRepository extends FakeSheetsRepository {
      override async readTable(table: Parameters<FakeSheetsRepository["readTable"]>[0]) {
        if (table === "Accounts") throw new Error("offline");
        return super.readTable(table);
      }
    }
    const repository = new PartialFailureRepository({ Bills: [{ "Record ID": "bill", Bill: "Water", "Due Date": "2026-08-20", Status: "Upcoming", Amount: 25 }] });
    const snapshot = await new CommandCenterService(repository).loadSnapshot(new Date("2026-08-12T09:00:00+03:00"));
    expect(snapshot.bills).toHaveLength(1);
    expect(snapshot.accounts).toEqual([]);
    expect(snapshot.sectionErrors.accounts).toContain("could not be refreshed");
  });

  it("identifies the section and missing headers when a Sheet contract drifts", async () => {
    class ContractFailureRepository extends FakeSheetsRepository {
      override async readTable(table: Parameters<FakeSheetsRepository["readTable"]>[0]) {
        if (table === "Bills") throw new SheetContractError("Missing required headers: Record ID, Due Date");
        return super.readTable(table);
      }
    }
    const snapshot = await new CommandCenterService(new ContractFailureRepository()).loadSnapshot();

    expect(snapshot.sectionErrors.bills).toBe("bills: Missing required headers: Record ID, Due Date");
  });

  it("blocks a duplicate transaction using material fields", async () => {
    const repository = new FakeSheetsRepository({
      Transactions: [
        {
          "Record ID": "existing",
          "Effective Date": "2026-08-12",
          Transaction: "Groceries",
          Type: "Expense",
          Status: "Confirmed",
          Amount: 50,
          Currency: "EUR",
          Account: "Checking Account",
        },
      ],
    });
    const service = new CommandCenterService(repository);

    await expect(
      service.createTransaction({
        "Effective Date": "2026-08-12",
        Transaction: " Groceries ",
        Type: "Expense",
        Status: "Confirmed",
        Amount: 50,
        Currency: "EUR",
        Account: "Checking Account",
      }),
    ).rejects.toThrow(DuplicateRecordError);
  });

  it("blocks duplicate transactions and Bills when existing Sheet dates are serial numbers", async () => {
    const repository = new FakeSheetsRepository({
      Transactions: [{
        "Record ID": "existing-tx", "Effective Date": 46246, Transaction: "Groceries",
        Type: "Expense", Status: "Confirmed", Amount: 50, Currency: "EUR", Account: "Checking",
      }],
      Bills: [{
        "Record ID": "existing-bill", Bill: "Electricity", Provider: "Example Power",
        "Due Date": 46254, Amount: 80, Currency: "EUR", Status: "Upcoming",
      }],
    });
    const service = new CommandCenterService(repository);

    await expect(service.createTransaction({
      "Effective Date": "2026-08-12", Transaction: "Groceries", Type: "Expense",
      Status: "Confirmed", Amount: 50, Currency: "EUR", Account: "Checking",
    })).rejects.toThrow(DuplicateRecordError);
    await expect(service.createBill({
      Bill: "Electricity", Provider: "Example Power", "Due Date": "2026-08-20",
      Amount: 80, Currency: "EUR", Status: "Upcoming",
    })).rejects.toThrow(DuplicateRecordError);
  });

  it("re-reads and returns the verified created row", async () => {
    const repository = new FakeSheetsRepository();
    const service = new CommandCenterService(repository);
    const created = await service.createBill({
      Bill: "Water",
      Provider: "Example Water",
      "Due Date": "2026-09-01",
      Amount: 25,
      Currency: "EUR",
      Status: "Upcoming",
    });

    expect(created).toMatchObject({ Bill: "Water", Provider: "Example Water", Amount: 25 });
    expect(created["Record ID"]).toEqual(expect.any(String));
  });

  it("accepts Google serial dates during post-write verification", async () => {
    class SerialDateRepository extends FakeSheetsRepository {
      override async findByRecordId(table: Parameters<FakeSheetsRepository["findByRecordId"]>[0], recordId: string) {
        const record = await super.findByRecordId(table, recordId);
        return record ? { ...record, "Due Date": 46266 } : null;
      }
    }
    const service = new CommandCenterService(new SerialDateRepository());

    await expect(service.createBill({
      Bill: "Water", "Due Date": "2026-09-01", Status: "Upcoming",
    })).resolves.toMatchObject({ Bill: "Water" });
  });

  it("requires payment account and transaction details before marking a bill paid", async () => {
    const repository = new FakeSheetsRepository({
      Bills: [{ "Record ID": "bill", Bill: "Power", Status: "Upcoming", Amount: 50 }],
    });
    const service = new CommandCenterService(repository);

    await expect(
      service.markBillPaid("bill", {
        paymentAccount: "",
        effectiveDate: "2026-08-12",
        transactionName: "Power payment",
        amount: 50,
      }),
    ).rejects.toThrow("payment account");
  });

  it("records a reported bill payment as provisional until bank reconciliation", async () => {
    const repository = new FakeSheetsRepository({
      Bills: [{
        "Record ID": "bill", Bill: "Power", Provider: "Example Power", Status: "Upcoming",
        Amount: 50, Currency: "EUR", "Evidence Status": "Confirmed",
      }],
    });
    const service = new CommandCenterService(repository);

    await expect(service.markBillPaid("bill", {
      paymentAccount: "Checking", effectiveDate: "2026-08-12", transactionName: "Power payment", amount: 50,
    })).resolves.toMatchObject({ Status: "Paid", "Evidence Status": "Provisional" });
    await expect(repository.readTable("Transactions")).resolves.toEqual([
      expect.objectContaining({
        Transaction: "Power payment", Type: "Expense", Status: "Provisional",
        Amount: 50, Account: "Checking", Source: "YourOS payment log",
      }),
    ]);
  });

  it("records debt and obligation bills as debt payments", async () => {
    const repository = new FakeSheetsRepository({
      Bills: [{
        "Record ID": "bill", Bill: "Mortgage", Provider: "Alpha", Status: "Upcoming",
        Amount: 490.82, Currency: "EUR", "Payment Type": "Debt / Obligation",
      }],
    });
    const service = new CommandCenterService(repository);

    await service.markBillPaid("bill", {
      paymentAccount: "Checking", effectiveDate: "2026-08-31", transactionName: "Mortgage payment", amount: 490.82,
    });

    await expect(repository.readTable("Transactions")).resolves.toEqual([
      expect.objectContaining({ Type: "Debt Payment", Status: "Provisional" }),
    ]);
  });

  it("keeps card-paid insurance and subscription bills as ordinary expenses", async () => {
    const repository = new FakeSheetsRepository({
      Bills: [{
        "Record ID": "bill", Bill: "Motorcycle insurance", Provider: "Example Insurer", Status: "Upcoming",
        Amount: 60.00, Currency: "EUR", "Payment Type": "Card",
      }],
    });
    const service = new CommandCenterService(repository);

    await service.markBillPaid("bill", {
      paymentAccount: "Checking", effectiveDate: "2026-11-29", transactionName: "Insurance payment", amount: 60.00,
    });

    await expect(repository.readTable("Transactions")).resolves.toEqual([
      expect.objectContaining({ Type: "Expense", Status: "Provisional" }),
    ]);
  });

  it("does not reuse an unrelated confirmed transaction as a YourOS payment log", async () => {
    const repository = new FakeSheetsRepository({
      Bills: [{ "Record ID": "bill", Bill: "Power", Provider: "Example Power", Status: "Upcoming", Amount: 50, Currency: "EUR" }],
      Transactions: [{
        "Record ID": "confirmed-tx", "Effective Date": "2026-08-12", Transaction: "Power payment",
        Type: "Expense", Status: "Confirmed", Amount: 50, Currency: "EUR", Account: "Checking",
        Source: "Bank statement",
      }],
    });
    const service = new CommandCenterService(repository);

    await service.markBillPaid("bill", {
      paymentAccount: "Checking", effectiveDate: "2026-08-12", transactionName: "Power payment", amount: 50,
    });

    const transactions = await repository.readTable("Transactions");
    expect(transactions).toHaveLength(2);
    expect(transactions).toContainEqual(expect.objectContaining({
      Status: "Provisional",
      Source: "YourOS payment log",
      "Original Input": "YourOS bill payment:bill",
    }));
  });

  it("updates the same provisional payment record when a retry corrects mutable fields", async () => {
    const repository = new FakeSheetsRepository({
      Bills: [{ "Record ID": "bill", Bill: "Power", Provider: "Example Power", Status: "Upcoming", Amount: 50, Currency: "EUR" }],
      Transactions: [{
        "Record ID": "tx", "Effective Date": "2026-08-11", Transaction: "Old Power payment",
        Type: "Expense", Status: "Provisional", Amount: 49, Currency: "EUR", Account: "Old account",
        Source: "YourOS payment log", "Original Input": "YourOS bill payment:bill",
      }],
    });
    const service = new CommandCenterService(repository);

    await expect(service.markBillPaid("bill", {
      paymentAccount: "Checking", effectiveDate: "2026-08-12", transactionName: "Power payment", amount: 50,
    })).resolves.toMatchObject({ Status: "Paid", "Evidence Status": "Provisional" });
    await expect(repository.readTable("Transactions")).resolves.toEqual([
      expect.objectContaining({
        "Record ID": "tx", "Effective Date": "2026-08-12", Transaction: "Power payment",
        Amount: 50, Account: "Checking", Status: "Provisional",
      }),
    ]);
  });

  it("reuses an already reconciled YourOS transaction without downgrading it", async () => {
    const repository = new FakeSheetsRepository({
      Bills: [{ "Record ID": "bill", Bill: "Power", Provider: "Example Power", Status: "Upcoming", Amount: 50, Currency: "EUR" }],
      Transactions: [{
        "Record ID": "tx", "Effective Date": "2026-08-12", Transaction: "Power payment",
        Type: "Expense", Status: "Confirmed", Amount: 50, Currency: "EUR", Account: "Checking",
        Source: "YourOS payment log", "Original Input": "YourOS bill payment:bill",
      }],
    });
    const service = new CommandCenterService(repository);

    await expect(service.markBillPaid("bill", {
      paymentAccount: "Checking", effectiveDate: "2026-08-12", transactionName: "Power payment", amount: 50,
    })).resolves.toMatchObject({ Status: "Paid", "Evidence Status": "Confirmed" });
    expect(await repository.readTable("Transactions")).toHaveLength(1);
    await expect(repository.readTable("Transactions")).resolves.toEqual([
      expect.objectContaining({ "Record ID": "tx", Status: "Confirmed" }),
    ]);
  });

  it("detects post-write verification mismatch", async () => {
    const repository = new FakeSheetsRepository({}, { corruptAfterWrite: true });
    const service = new CommandCenterService(repository);

    await expect(
      service.createGoal({ Goal: "Reserve", Status: "Active", "Target Amount": 1000 }),
    ).rejects.toThrow(VerificationError);
  });
});
