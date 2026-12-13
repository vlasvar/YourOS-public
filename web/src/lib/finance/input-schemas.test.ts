import { describe, expect, it } from "vitest";

import { billInputSchema, transactionInputSchema } from "@/lib/finance/input-schemas";

describe("quick-add input schemas", () => {
  it("requires a positive transaction amount", () => {
    expect(transactionInputSchema.safeParse({ type:"Expense", amount:0 }).success).toBe(false);
  });

  it("requires a distinct destination for transfers", () => {
    const result=transactionInputSchema.safeParse({type:"Transfer",amount:10,effectiveDate:"2026-08-12",name:"Move",status:"Confirmed",currency:"EUR",account:"Checking",destinationAccount:"Checking"});
    expect(result.success).toBe(false);
  });

  it("requires recurrence frequency for recurring bills", () => {
    const result=billInputSchema.safeParse({name:"Internet",dueDate:"2026-09-01",currency:"EUR",status:"Upcoming",isRecurring:true});
    expect(result.success).toBe(false);
  });
});
