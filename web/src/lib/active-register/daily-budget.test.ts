import {describe,expect,it} from "vitest";
import {compileDailyBudget,cycleFor} from "./daily-budget";
import {expectedCos} from "@/test/cos-fixture";
import type {Cos} from "./cos";

const cycle=cycleFor("2026-11-03");
function budget(id:string,tier:string,name:string,value:number,status:string,notes=""){
  const row=Array(11).fill("");
  row[0]=id;row[1]="2026-11";row[2]=tier;row[3]=name;row[4]=value;row[5]="2026-11-10";row[6]=status;row[9]=notes;
  return row;
}
const testCos=(overrides:Partial<Cos>={}):Cos=>({...expectedCos,cashNow:550,toPay:275,free:275,perDay:12.5,...overrides});
function txn(name:string,type:string,value:number,category:string,account="Checking",destination=""){
  const row=Array(10).fill("");
  row[1]="2026-10-28";row[2]=name;row[3]=type;row[4]="Confirmed";row[5]=value;row[6]=account;row[7]=destination;row[8]=category;row[9]="Alex";
  return row;
}
function picture(extraTx:unknown[][]=[],accounts:unknown[][]=[["checking","Checking","","","",1],["savings","Savings","","","",1],["old","Closed wallet","","","",0]]){
  return compileDailyBudget({
    now:new Date("2026-11-03T08:00:00Z"),
    today:"2026-11-03",
    cycle,
    hasNativePlan:true,
    plan:[
      budget("202611-salary","INCOME","Salary",2000,"Received"),
      budget("202611-allowance","INCOME","Car allowance",200,"Active planned"),
      budget("202611-mortgage","HARD","Mortgage",500,"Paid"),
      budget("202611-fuel","TRANSPORT","Fuel",80,"Active planned"),
    ],
    scheduleRows:[],
    accountRows:accounts as never,
    cos:testCos(),
    transactionRows:[
      txn("Example salary","Income",2000,"Income"),
      txn("Expense report reimbursement","Income",200,"Reimbursement"),
      txn("Mortgage instalment","Debt Payment",490,"Loan — Mortgage"),
      txn("Example car oil change","Expense",85,"Transportation"),
      txn("Motorcycle helmet","Expense",105,"Transportation — Equipment"),
      txn("Move to another own account","Transfer",200,"Transfer"),
      txn("Move to another own account","Transfer",28,"Transfer"),
      txn("Move to another own account","Transfer",100,"Transfer"),
      txn("Example fuel","Expense",40,"Transport — Fuel"),
      txn("Old wallet purchase","Expense",50,"Shopping","Closed wallet"),
      ...extraTx,
    ] as never,
  });
}

describe("payroll cycle budget",()=>{
  it("uses 24 November as the end of the cycle that contains 3 November",()=>{
    expect(cycle).toMatchObject({id:"2026-11",start:"2026-10-23",end:"2026-11-24",pay:"2026-10-23"});
  });

  it("keeps unreceived income expected and uses cash, actuals, and real personal spend",()=>{
    const result=picture();
    expect(result.livingRemaining).toBe(275);
    expect(result.dailyAllowance).toBe(12.5);
    expect(result.availableCash).toBe(550);
    expect(result.obligationsToPayroll).toBe(275);
    expect(result.incomeReceived).toBe(2000);
    expect(result.incomeExpected).toBe(200);
    const allowance=result.items.find(item=>item.id==="202611-allowance");
    const mortgage=result.items.find(item=>item.id==="202611-mortgage");
    expect(allowance).toMatchObject({received:false,amount:200});
    expect(mortgage).toMatchObject({paid:true,amount:490,plannedAmount:500});
    expect(result.livingSpent).toBe(190);
    expect(result.essential).toBe(570);
    expect(result.budgetRemaining).toBe(1440);
  });

  it("treats an explicit receipt note as received and a transfer into an own account as non-spend",()=>{
    const result=compileDailyBudget({
      now:new Date("2026-11-03T08:00:00Z"),today:"2026-11-03",cycle,hasNativePlan:true,scheduleRows:[],
      cos:testCos(),accountRows:[["checking","Checking","","","",1],["savings","Savings","","","",1]],
      plan:[budget("202611-allowance","INCOME","Car allowance",200,"Active planned","Εισπράχθηκε με δήλωση χρήστη 2026-11-02")],
      transactionRows:[txn("Move to Savings","Expense",75,"Shopping","Checking","Savings")],
    });
    expect(result.incomeReceived).toBe(200);
    expect(result.incomeExpected).toBe(0);
    expect(result.livingSpent).toBe(0);
  });

  it("shows the named Today values as they are and never invents a headline when the Sheet says UNKNOWN",()=>{
    const parsed=compileDailyBudget({
      now:new Date("2026-11-03T08:00:00Z"),today:"2026-11-03",cycle,hasNativePlan:true,
      plan:[],scheduleRows:[],transactionRows:[],accountRows:[],cos:testCos(),
    });
    expect(parsed.livingRemaining).toBe(275);
    expect(parsed.dailyAllowance).toBe(12.5);
    expect(parsed.availableCash).toBe(550);
    expect(parsed.obligationsToPayroll).toBe(275);
    const missing=compileDailyBudget({
      now:new Date("2026-11-03T08:00:00Z"),today:"2026-11-03",cycle,hasNativePlan:true,
      plan:[budget("202611-salary","INCOME","Salary",2000,"Received")],
      scheduleRows:[],transactionRows:[],accountRows:[],
      cos:testCos({cashNow:null,toPay:null,free:null,perDay:null}),
    });
    expect(missing.livingRemaining).toBeNull();
    expect(missing.dailyAllowance).toBeNull();
    expect(missing.availableCash).toBeNull();
    expect(missing.income).toBe(2000);
  });

  it("keeps family support received when its id says rent, and leaves the unpaid allowance expected",()=>{
    const result=compileDailyBudget({
      now:new Date("2026-11-03T08:00:00Z"),today:"2026-11-03",cycle,hasNativePlan:true,
      scheduleRows:[],accountRows:[],cos:testCos(),
      plan:[
        budget("nov-rent","INCOME","Family support — 27 October",350,"Received","Bank-confirmed, not rental income"),
        budget("nov-car-allowance","INCOME","Car expense allowance reimbursement",200,"Active planned","not a bank credit yet"),
        budget("nov-salary","INCOME","Example salary",2800,"Received"),
      ],
      transactionRows:[
        txn("Family support — bank incoming","Income",350,"Family Support"),
        txn("Example October payroll","Income",2800,"Salary Income"),
        txn("Expense report reimbursement","Income",200,"Reimbursement"),
      ],
    });
    expect(result.items.find(item=>item.id==="nov-rent")).toMatchObject({received:true});
    expect(result.items.find(item=>item.id==="nov-car-allowance")).toMatchObject({received:false,amount:200});
    expect(result.incomeReceived).toBe(3150);
    expect(result.incomeExpected).toBe(200);
  });

  it("counts rent owed even when rent income has the same date and amount",()=>{
    const result=compileDailyBudget({
      now:new Date("2026-11-03T08:00:00Z"),today:"2026-11-03",cycle,hasNativePlan:true,
      accountRows:[],transactionRows:[],cos:testCos(),
      plan:[budget("lease-in","INCOME","Rent",500,"Active planned")],
      scheduleRows:[["lease-out","Rent","2026-11-10",500,"open"],["lease-in","Rent","2026-11-10",500,"expected-income"]],
    });
    expect(result.incomeExpected).toBe(500);
    expect(result.dueRemaining).toBe(500);
  });

  it("does not add a payroll schedule row as something to cover",()=>{
    const salary=Array(23).fill("");
    salary[0]="sched-salary";salary[1]="Payroll Example";salary[2]="2026-10-25";salary[3]=2800;salary[4]="paid";
    salary[12]="bills";salary[13]="Alex";salary[22]=1;
    const support=Array(23).fill("");
    support[0]="sched-support";support[1]="Family support (not rent)";support[2]="2026-10-27";support[3]=350;support[4]="paid";
    support[12]="bills";support[13]="Alex";support[22]=1;
    const result=compileDailyBudget({
      now:new Date("2026-11-03T08:00:00Z"),today:"2026-11-03",cycle,hasNativePlan:true,
      accountRows:[],transactionRows:[],cos:testCos({cashNow:null,toPay:null}),
      plan:[
        budget("nov-salary","INCOME","Example salary",2800,"Received"),
        budget("nov-rent","INCOME","Family support — 27 October",350,"Received"),
        budget("nov-power","BILLS","Example Power",125,"Active planned"),
      ],
      scheduleRows:[salary,support],
    });
    expect(result.items.map(item=>item.id)).not.toContain("sched-salary");
    expect(result.items.map(item=>item.id)).not.toContain("sched-support");
    expect(result.essential).toBe(125);
  });

  it("sets a three-month essentials target and leaves savings at zero until an account is flagged",()=>{
    const result=compileDailyBudget({
      now:new Date("2026-11-03T08:00:00Z"),today:"2026-11-03",cycle,hasNativePlan:true,
      scheduleRows:[],transactionRows:[txn("Example mortgage payment","Debt Payment",510,"Mortgage")],
      accountRows:[["checking","Checking Account","Current",550,"2026-10-30",1]],
      accountHeader:["ID","Account","Type","Στιγμιότυπο €","snapshot_as_of","In liquidity"],
      cos:testCos(),
      plan:[
        budget("nov-salary","INCOME","Salary",2800,"Received"),
        budget("nov-mortgage","HARD","Example mortgage",520.50,"Paid"),
        budget("nov-repair","EXCEPTIONAL","Demo car repair",400,"Paid"),
        budget("nov-etf","OPTIONAL","Demo ETF",0,"Suspended"),
      ],
    });
    expect(result.level2.monthlyEssentials).toBe(920.5);
    expect(result.level2.target).toBe(2761.5);
    expect(result.level2.saved).toBe(0);
    expect(result.level2.savingsAccountFound).toBe(false);
    expect(result.level2.percent).toBe(0);
    expect(result.level2.remaining).toBe(2761.5);
    expect(result.items.find(item=>item.id==="nov-mortgage")?.amount).toBe(510);
  });

  it("sums a savings-typed account from the current balance and ignores spending accounts",()=>{
    const header=["ID","Account","Type","Στιγμιότυπο €","snapshot_as_of","In liquidity","","","","","Today €","Savings"];
    const savings=Array(12).fill("");
    savings[1]="Emergency fund";savings[2]="Savings";savings[3]=1000;savings[10]=2500;
    const flagged=Array(12).fill("");
    flagged[1]="Second pot";flagged[2]="Current";flagged[3]=10;flagged[10]=800;flagged[11]=1;
    const card=Array(12).fill("");
    card[1]="Card";card[2]="Credit Card";card[3]=900;card[10]=900;card[11]=1;
    const result=compileDailyBudget({
      now:new Date("2026-11-03T08:00:00Z"),today:"2026-11-03",cycle,hasNativePlan:true,
      plan:[budget("nov-bills","BILLS","Example Power",100,"Active planned")],
      scheduleRows:[],transactionRows:[],accountHeader:header,accountRows:[savings,flagged,card],
      cos:testCos({cashNow:null,toPay:null}),
    });
    expect(result.level2.saved).toBe(3300);
    expect(result.level2.savingsAccountFound).toBe(true);
    expect(result.level2.target).toBe(300);
    expect(result.level2.percent).toBe(100);
    expect(result.level2.remaining).toBe(0);
  });

  it("uses the soonest active obligation whose notes name a final instalment",()=>{
    const watch=Array(12).fill("");
    watch[1]="Demo Watch — Instalment Plan (order 99981)";watch[2]="Active";watch[5]=150;
    watch[11]="€450 in 3 x €150; first instalment charged 14/10/2026, remaining 2 (13/11 and 13/12).";
    const taxA=Array(12).fill("");
    taxA[1]="Tax Authority A — 72 instalments";taxA[2]="Active";taxA[5]=280;
    taxA[11]="Remaining 12 instalments: 30/10/2026 EUR280 #61; 30/09/2027 EUR280 final #72.";
    const later=Array(12).fill("");
    later[1]="Tax Authority B — 120 instalments";later[2]="Active";later[5]=110;
    later[11]="July2029 EUR80 final#120.";
    const paid=Array(12).fill("");
    paid[1]="Old loan";paid[2]="Paid";paid[5]=50;paid[11]="01/01/2026 EUR50 final.";
    const result=compileDailyBudget({
      now:new Date("2026-11-03T08:00:00Z"),today:"2026-11-03",cycle,hasNativePlan:true,
      plan:[],scheduleRows:[],transactionRows:[],accountRows:[],
      obligationRows:[watch,taxA,later,paid],
      cos:testCos({cashNow:null,toPay:null}),
    });
    expect(result.level2.nextDebt).toEqual({name:taxA[1],ends:"2027-09-30",monthly:280});
  });
});

describe("actual amount paid (Budget N)",()=>{
  const build=(rows:unknown[][])=>compileDailyBudget({
    now:new Date("2026-11-03T08:00:00Z"),today:"2026-11-03",cycle,hasNativePlan:true,plan:rows as never,
    scheduleRows:[],transactionRows:[],accountRows:[],cos:testCos(),
  });

  it("shows a paid line at the amount actually paid and keeps the plan beside it",()=>{
    const paid=budget("202611-fuel","HARD","Mortgage",500,"Paid") as unknown[];
    paid[13]=492.5;
    const item=build([paid]).items[0];
    expect(item).toMatchObject({amount:492.5,plannedAmount:500,paid:true});
  });

  it("uses the plan while a line is unpaid, even if N is filled in",()=>{
    const open=budget("202611-fuel","HARD","Mortgage",500,"Active planned") as unknown[];
    open[13]=492.5;
    expect(build([open]).items[0]).toMatchObject({amount:500,paid:false});
  });

  it("leaves income at its planned amount (the receipt is matched on it)",()=>{
    const salary=budget("202611-salary","INCOME","Salary",2000,"Received") as unknown[];
    salary[13]=1900;
    expect(build([salary]).items[0]).toMatchObject({amount:2000,plannedAmount:2000});
  });
});
