import {describe,it,expect} from "vitest";
import {recordedBudgetActuals} from "./budget-actuals.mjs";
const row=(date:string,type:string,amount:number|null,account="Checking Account",destination="")=>({date,type,amount,account,destination,scope:"Alex",status:"Confirmed"});
describe("recorded budget cash flow",()=>{
 it("uses 25–24 and counts destination spending only once",()=>{
  const rows=[row("2026-12-25","Income",3000),row("2027-01-03","Expense",100),row("2027-01-05","Transfer",200,"Checking Account","Secondary Cash Account"),row("2027-01-06","Expense",200,"Secondary Cash Account"),row("2027-01-10","Debt Payment",150),row("2027-01-24","Refund",20),row("2027-01-25","Expense",900)];
  expect(recordedBudgetActuals(rows,"2026-12-25","2027-01-24","2027-01-24")).toEqual({income:3020,expenses:450,delta:2570});
 });
 it("does not turn future cycles, missing coverage or unknown amounts into zero",()=>{
  expect(recordedBudgetActuals([],"2027-01-25","2027-02-24","2027-01-01")).toBeNull();
  expect(recordedBudgetActuals([],"2026-12-25","2027-01-24","2027-01-24")).toBeNull();
  expect(recordedBudgetActuals([row("2027-01-03","Expense",null)],"2026-12-25","2027-01-24","2027-01-24")).toBeNull();
 });
 it("preserves a negative delta and excludes future dated declarations",()=>{
  expect(recordedBudgetActuals([row("2027-01-03","Expense",500),row("2027-01-24","Income",3000)],"2026-12-25","2027-01-24","2027-01-10")).toEqual({income:0,expenses:500,delta:-500});
 });
 it("excludes non-personal and unconfirmed records",()=>{
  const rows=[{...row("2027-01-03","Expense",500),scope:"external-reference"},{...row("2027-01-03","Expense",500),status:"Pending"}];
  expect(recordedBudgetActuals(rows,"2026-12-25","2027-01-24","2027-01-24")).toBeNull();
 });
});
