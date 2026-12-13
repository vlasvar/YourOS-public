import {beforeEach,describe,expect,it,vi} from "vitest";

const mocks=vi.hoisted(()=>({client:null as unknown,withBillLock:vi.fn(async(_key:string,fn:()=>Promise<unknown>)=>fn())}));
vi.mock("@/lib/sheets/client",()=>({createSheetsClient:()=>mocks.client}));
vi.mock("@/lib/integrations/payment-lock",()=>({createPaymentLock:()=>({withBillLock:mocks.withBillLock})}));
vi.mock("@/lib/demo-mode",()=>({isCommandCenterDemo:()=>false}));

import {headerRowFor} from "@/test/sheet-headers";
import {cosBatchGetResponse,isCosRequest,serialOf} from "@/test/cos-fixture";
import {cycleFor,hasCyclePlan,loadDailyPicture,planCycleSeed,seedNextCycle,type Cell} from "./daily-budget";

const cycle=cycleFor("2026-11-25");
const AUTO="Auto monthly planning";
const NOTE="Recurring prior-cycle baseline; invoice amounts update from Schedule";

function row(id:string,cyc:string,tier:string,name:string,value:Cell,due:string,status:string,source:string,schedId=""):Cell[]{
  return [id,cyc,tier,name,value,due,status,source,"YourOS","",schedId];
}
const previous:Cell[][]=[
  row("202611-salary","2026-11","INCOME","Acme salary",1000,"2026-10-23","Received","Hand"),
  row("202611-mortgage","2026-11","HARD","Mortgage Alpha",300,"2026-11-05","Paid","Hand"),
  row("202611-gym","2026-11","OPTIONAL","Gym",20,"2026-11-10","Active planned","Hand"),
  row("202611-repair","2026-11","EXCEPTIONAL","Tyre repair",90,"2026-11-11","Paid","Hand"),
  row("202611-electricity","2026-11","BILLS","Widget plan",15,"2026-11-12","Paid","Hand"),
  row("202611-gadget","2026-11","HARD","Gadget instalment",150,"2026-11-13","Paid","Hand"),
  row("202611-due-old","2026-11","BILLS","Old obligation",5,"2026-11-13","Paid","Active Schedule"),
];
function sched(id:string,name:string,due:string,value:number,type:string){
  const r:Cell[]=Array(23).fill("");
  r[0]=id;r[1]=name;r[2]=due;r[3]=value;r[4]="open";r[12]=type;r[22]=1;
  return r;
}
const scheduleMatrix:Cell[][]=[["id"],sched("s-mort","Mortgage Alpha","2026-12-05",310,"loan"),sched("s-new","Gadget loan","2026-12-15",40,"loan")];
const policy:Cell[]=Array(11).fill("");
policy[0]="pol1";policy[1]="Car cover";policy[9]="2026-12-20";policy[10]=55;
const insuranceMatrix:Cell[][]=[["id"],policy];

const expected={
  salary:["202612-salary","2026-12","INCOME","Acme salary",1000,"2026-11-25","Active planned",AUTO,"YourOS",NOTE,""],
  mortgage:["202612-mortgage","2026-12","HARD","Mortgage Alpha",310,"2026-12-05","Active planned",AUTO,"YourOS",NOTE,"s-mort"],
  electricity:["202612-electricity","2026-12","BILLS","Widget plan",15,"2026-12-12","Active planned",AUTO,"YourOS",NOTE,""],
  due:["202612-due-s-new","2026-12","HARD","Gadget loan",40,"2026-12-15","Active planned","Active Schedule","YourOS","Newly scheduled obligation","s-new"],
  insurance:["202612-insurance-pol1","2026-12","HARD","Car cover — ασφάλιστρο",55,"2026-12-20","Active planned","Insurance schedule","YourOS","Planning based on the recorded previous premium; update with new invoice",""],
};
const all=[expected.salary,expected.mortgage,expected.electricity,expected.due,expected.insurance];
const plan=(existing:Cell[][]=[],prior=previous)=>planCycleSeed({records:[...prior,...existing],cycle,scheduleMatrix,insuranceMatrix});
const ids=(rows:Cell[][])=>rows.map(r=>r[0]);

const roadTax=row("hand-road","2026-12","TRANSPORT","Road tax",120,"2026-12-01","Active planned","Hand");
const homeIns=row("hand-home","2026-12","HARD","Home insurance instalment",80,"2026-12-03","Active planned","Hand");

describe("planCycleSeed",()=>{
  it("pins the rows for an empty new cycle",()=>{
    expect(cycle).toMatchObject({id:"2026-12",start:"2026-11-25",end:"2026-12-23",pay:"2026-11-25"});
    expect(plan()).toEqual(all);
  });

  it("produces every recurring row when unrelated rows already exist (the bug)",()=>{
    const rows=plan([roadTax,homeIns]);
    expect(rows).toEqual(all);
  });

  it("does not duplicate lines matched by schedule_id or by tier + amount + due date",()=>{
    const bySchedule=row("hand-a","2026-12","HARD","Different words",999,"2026-12-09","Active planned","Hand","s-mort");
    const byAmountDate=row("hand-b","2026-12","BILLS","Mobile top up",15,"2026-12-12","Active planned","Hand");
    const rows=plan([bySchedule,byAmountDate]);
    expect(rows).toEqual([expected.salary,expected.due,expected.insurance]);
  });

  it("does not duplicate a line with the same record_id, family, or normalised name",()=>{
    const sameId=row("202612-electricity","2026-12","BILLS","Electricity",1,"2026-12-01","Active planned","Hand");
    const family=row("hand-m","2026-12","HARD","Home mortgage instalment",1,"2026-12-02","Active planned","Hand");
    const named=row("hand-n","2026-12","BILLS","  WIDGET   plan ",2,"2026-12-03","Active planned","Hand");
    expect(ids(plan([sameId]))).not.toContain("202612-electricity");
    expect(ids(plan([family]))).not.toContain("202612-mortgage");
    expect(ids(plan([named]))).not.toContain("202612-electricity");
    expect(ids(plan([sameId,family,named]))).toEqual(["202612-salary","202612-due-s-new","202612-insurance-pol1"]);
  });

  it("does not match across tiers by name or family",()=>{
    const otherTier=row("hand-x","2026-12","OPTIONAL","Widget plan",15,"2026-12-12","Active planned","Hand");
    expect(ids(plan([otherTier]))).toContain("202612-electricity");
  });

  it("is idempotent: planning again after its own output adds nothing and the trigger is off",()=>{
    const first=plan([roadTax]);
    expect(hasCyclePlan([...previous,roadTax],cycle.id)).toBe(false);
    const after=[...previous,roadTax,...first];
    expect(hasCyclePlan(after,cycle.id)).toBe(true);
    expect(planCycleSeed({records:after,cycle,scheduleMatrix,insuranceMatrix})).toEqual([]);
    // even without the auto rows being recognised, nothing is duplicated
    expect(planCycleSeed({records:after.map(r=>r[1]===cycle.id?[...r.slice(0,7),"Hand",...r.slice(8)]:r),cycle,scheduleMatrix,insuranceMatrix})).toEqual([]);
  });

  it("returns no rows and does not throw when the previous cycle has nothing recurring",()=>{
    const onlyExceptional=[row("202611-repair","2026-11","EXCEPTIONAL","Tyre repair",90,"2026-11-11","Paid","Hand")];
    expect(planCycleSeed({records:onlyExceptional,cycle,scheduleMatrix:[["id"]],insuranceMatrix:[["id"]]})).toEqual([]);
    expect(planCycleSeed({records:[],cycle,scheduleMatrix:[],insuranceMatrix:[]})).toEqual([]);
  });

  it("never emits two candidates with the same record_id",()=>{
    const dup=[...previous,row("202610-electricity","2026-11","BILLS","Widget plan",15,"2026-11-12","Paid","Hand")];
    const rows=plan([],dup);
    expect(new Set(ids(rows)).size).toBe(rows.length);
  });
});

describe("hasCyclePlan trigger",()=>{
  it("is false for a cycle with rows but none auto-seeded, true with one",()=>{
    expect(hasCyclePlan([roadTax,homeIns],"2026-12")).toBe(false);
    expect(hasCyclePlan([roadTax,expected.salary],"2026-12")).toBe(true);
    expect(hasCyclePlan([expected.salary],"2027-01")).toBe(false);
  });
});

const header=["record_id","cycle","tier","item","planned","due","status","source","owner","notes","schedule_id"];
const TEST_CYCLE_COS={cos_cycle_start:serialOf("2026-11-25"),cos_cycle_end:serialOf("2026-12-23"),cos_next_payday:serialOf("2026-12-24")};
function fakeClient(initial:Cell[][],persist=true,cos:Parameters<typeof cosBatchGetResponse>[0]={}){
  const budget=[...initial];
  const calls={append:[] as unknown[],batchGet:0,get:[] as string[]};
  const client={spreadsheets:{values:{
    batchGet:vi.fn(async(args:{ranges?:string[]})=>{
      if(isCosRequest(args))return cosBatchGetResponse({...TEST_CYCLE_COS,...cos});
      calls.batchGet++;
      return {data:{valueRanges:[{values:[header,...budget]},{values:scheduleMatrix},{values:[["h"]]},{values:insuranceMatrix}]}};
    }),
    get:vi.fn(async(args:{range:string})=>{
      // The write guard reads the Budget header row (row 4) before it appends.
      if(args.range==="'Budget'!A4:AA4")return {data:{values:[headerRowFor("Budget")]}};
      calls.get.push(args.range);
      return {data:{values:args.range.includes("K600")?[header,...budget]:[header.slice(0,2),...budget.map(r=>r.slice(0,2))]}};
    }),
    append:vi.fn(async(args:{requestBody:{values:Cell[][]}})=>{
      calls.append.push(args);
      if(persist)budget.push(...args.requestBody.values);
      return {};
    }),
  }}};
  return {client,calls,budget};
}
const NOW=new Date("2026-11-25T09:00:00Z");

describe("seeding through the Sheets client",()=>{
  beforeEach(()=>{mocks.withBillLock.mockClear();});

  it("appends exactly once with the expected rows and then renders them",async()=>{
    const f=fakeClient([...previous,roadTax,homeIns]);
    mocks.client=f.client;
    const picture=await loadDailyPicture(NOW);
    expect(f.calls.append).toHaveLength(1);
    expect(f.calls.append[0]).toMatchObject({
      range:"'Budget'!A4:K600",valueInputOption:"RAW",insertDataOption:"INSERT_ROWS",requestBody:{values:all},
    });
    expect(mocks.withBillLock).toHaveBeenCalledWith("monthly-budget-2026-12",expect.any(Function));
    expect(f.calls.batchGet).toBe(2);
    expect(picture.items.map(i=>i.id).sort()).toEqual([...ids(all),"hand-road","hand-home"].sort());
  });

  it("does not seed a cycle that already has an auto-planning row",async()=>{
    const f=fakeClient([...previous,roadTax,expected.salary]);
    mocks.client=f.client;
    await loadDailyPicture(NOW);
    expect(f.calls.append).toHaveLength(0);
    expect(mocks.withBillLock).not.toHaveBeenCalled();
    expect(f.calls.batchGet).toBe(1);
  });

  it("fails verification when the written rows are not read back, without retrying",async()=>{
    // a row for the cycle already exists, so the old check would have passed
    const f=fakeClient([...previous,roadTax],false);
    mocks.client=f.client;
    const picture=await loadDailyPicture(NOW);
    expect(f.calls.append).toHaveLength(1);
    expect(f.calls.batchGet).toBe(1);
    expect(picture.items.map(i=>i.id)).toContain("hand-road");
    expect(picture.items.map(i=>i.id)).not.toContain("202612-salary");
    const g=fakeClient([...previous,roadTax],false);
    await expect(seedNextCycle(g.client as never,cycle,scheduleMatrix,insuranceMatrix)).rejects.toThrow(/could not be read back/);
    // loud, not swallowed: the home screen is told why
    expect(picture.rolloverError).toMatch(/did not complete.*could not be read back/);
  });

  it("leaves a hand-built plan (one with an INCOME line) alone",async()=>{
    const f=fakeClient([...previous,...all.map(r=>[...r.slice(0,7),"Hand",...r.slice(8)])]);
    await expect(seedNextCycle(f.client as never,cycle,scheduleMatrix,insuranceMatrix)).resolves.toBe(true);
    expect(f.calls.append).toHaveLength(0);
  });

  it("returns false without writing when every missing line already exists by hand",async()=>{
    const hand=all.filter(r=>r[2]!=="INCOME").map(r=>[...r.slice(0,7),"Hand",...r.slice(8)]);
    const f=fakeClient([...previous.filter(r=>r[2]!=="INCOME"),...hand]);
    await expect(seedNextCycle(f.client as never,cycle,scheduleMatrix,insuranceMatrix)).resolves.toBe(false);
    expect(f.calls.append).toHaveLength(0);
  });

});

// ---- The 24/12/2026 rollover (payroll rule) ----
const NEW_CYCLE={cos_cycle_start:serialOf("2026-12-24"),cos_cycle_end:serialOf("2027-01-24"),cos_next_payday:serialOf("2027-01-25")};
const DEC=new Date("2026-12-24T08:00:00Z"); // 10:00 in Athens
const decPlan=all.filter(r=>["INCOME","HARD","OPTIONAL","BILLS"].includes(String(r[2]))&&r[7]===AUTO);
const roadTax27=row("hand-road-27","2027-01","TRANSPORT","Road tax 2027",120,"2027-01-15","Active planned","Hand");

describe("rollover on payday (24/12/2026)",()=>{
  beforeEach(()=>{mocks.withBillLock.mockClear();});
  const idsOf=(f:ReturnType<typeof fakeClient>)=>f.budget.filter(r=>r[1]==="2027-01").map(r=>r[0]);

  it("shows cycle 2027-01 on 24/12 and seeds exactly the recurring lines",async()=>{
    const f=fakeClient([...previous,...decPlan,roadTax27],true,NEW_CYCLE);
    mocks.client=f.client;
    const picture=await loadDailyPicture(DEC);
    expect(picture).toMatchObject({cycle:"2027-01",start:"2026-12-24",end:"2027-01-24",payday:"2026-12-24",rolloverError:null,cycleCheck:null});
    expect(f.calls.append).toHaveLength(1);
    expect(idsOf(f).sort()).toEqual(["202701-electricity","202701-mortgage","202701-salary","hand-road-27"]);
    const salary=f.budget.find(r=>r[0]==="202701-salary");
    expect(salary?.[5]).toBe("2026-12-24");
    // the one-off line already filed for the new cycle stays, once
    expect(f.budget.filter(r=>r[0]==="hand-road-27")).toHaveLength(1);
  });

  it("is idempotent: a second open on the same day adds nothing",async()=>{
    const f=fakeClient([...previous,...decPlan,roadTax27],true,NEW_CYCLE);
    mocks.client=f.client;
    await loadDailyPicture(DEC);
    const after=f.budget.length;
    const again=await loadDailyPicture(DEC);
    expect(f.calls.append).toHaveLength(1);
    expect(f.budget).toHaveLength(after);
    expect(again.rolloverError).toBeNull();
  });

  it("does not run before payday: on 23/12 the Sheet still shows 2026-12",async()=>{
    const f=fakeClient([...previous,...decPlan],true,{});
    mocks.client=f.client;
    const picture=await loadDailyPicture(new Date("2026-12-23T08:00:00Z"));
    expect(picture.cycle).toBe("2026-12");
    expect(f.calls.append).toHaveLength(0);
  });

  it("waits when the Sheet is ahead of the Athens date (time zone around midnight)",async()=>{
    const f=fakeClient([...previous,...decPlan],true,NEW_CYCLE);
    mocks.client=f.client;
    await loadDailyPicture(new Date("2026-12-23T22:30:00Z")); // 00:30 on 24/12 in Athens: payday has started
    expect(f.calls.append).toHaveLength(1);
    const early=fakeClient([...previous,...decPlan],true,NEW_CYCLE);
    mocks.client=early.client;
    await loadDailyPicture(new Date("2026-12-23T20:30:00Z")); // 22:30 on 23/12 in Athens, before the Sheet's cycle start
    expect(early.calls.append).toHaveLength(0);
  });

  it("fails loudly when the lock is unavailable: nothing is written and the reason is shown",async()=>{
    mocks.withBillLock.mockRejectedValueOnce(new Error("Payment lock configuration is unavailable"));
    const f=fakeClient([...previous,...decPlan],true,NEW_CYCLE);
    mocks.client=f.client;
    const picture=await loadDailyPicture(DEC);
    expect(f.calls.append).toHaveLength(0);
    expect(picture.rolloverError).toMatch(/lock \(Redis\) is unavailable/);
  });

  it("is quiet when another open is already running the rollover",async()=>{
    const busy=Object.assign(new Error("in progress"),{name:"PaymentInProgressError"});
    mocks.withBillLock.mockRejectedValueOnce(busy);
    const f=fakeClient([...previous,...decPlan],true,NEW_CYCLE);
    mocks.client=f.client;
    const picture=await loadDailyPicture(DEC);
    expect(f.calls.append).toHaveLength(0);
    expect(picture.rolloverError).toBeNull();
  });

  it("does nothing, and shows nothing, when a cos_* name is unreadable",async()=>{
    const f=fakeClient([...previous,...decPlan],true,{...NEW_CYCLE,cos_free:"#REF!"});
    mocks.client=f.client;
    await expect(loadDailyPicture(DEC)).rejects.toThrow(/cos_free/);
    expect(f.calls.append).toHaveLength(0);
  });

  it("warns, and still trusts the Sheet, when the payday calendar disagrees with it",async()=>{
    const f=fakeClient([...previous,...decPlan],true,{cos_cycle_end:serialOf("2026-12-24"),cos_next_payday:serialOf("2026-12-25")});
    mocks.client=f.client;
    const picture=await loadDailyPicture(new Date("2026-11-28T10:00:00Z"));
    expect(picture.cycleCheck).toMatch(/The Sheet applies/);
    expect(picture.end).toBe("2026-12-24");
  });
});

describe("only recurring lines roll over",()=>{
  it("leaves a one-off filed by hand in the closing cycle behind",()=>{
    const demoPolicy=row("dec-insurer-DEMO-POLICY","2026-12","HARD","Demo Insurer home insurance — DEMO-POLICY",200,"2026-12-10","Active planned","Schedule","bill-insurer-DEMO-POLICY-2026-12-10");
    const rows=planCycleSeed({records:[...previous,...decPlan,demoPolicy],cycle:cycleFor("2026-12-24"),scheduleMatrix,insuranceMatrix});
    expect(rows.map(r=>r[3])).not.toContain("Demo Insurer home insurance — DEMO-POLICY");
    expect(ids(rows)).toEqual(["202701-salary","202701-mortgage","202701-electricity"]);
  });
});

describe("the recurring allowlist (recurrence rules)",()=>{
  const prior=[
    row("202612-salary","2026-12","INCOME","Example salary",2400,"2026-11-25","Received",AUTO),
    row("202612-rent","2026-12","INCOME","Family support",250,"2026-11-27","Received",AUTO),
    row("202612-car-allowance","2026-12","INCOME","Car expense allowance",200,"2026-12-02","Active planned",AUTO),
    row("202612-mortgage","2026-12","HARD","Example mortgage",500,"2026-11-30","Paid",AUTO),
    row("202612-arrangement-a","2026-12","HARD","Arrangement A",200,"2026-11-30","Paid",AUTO),
    row("202612-arrangement-b","2026-12","HARD","Arrangement B",50,"2026-11-30","Paid",AUTO),
    row("202612-tax","2026-12","HARD","Tax office instalment",150,"2026-11-30","Paid",AUTO),
    row("202612-family","2026-12","HARD","Family contribution",200,"","Paid",AUTO),
    row("202612-electricity","2026-12","BILLS","Electricity",100,"2026-12-03","Active planned",AUTO),
    row("202612-fuel","2026-12","TRANSPORT","Fuel",100,"","Active planned",AUTO),
    row("202612-tolls","2026-12","TRANSPORT","Tolls",45,"","Active planned",AUTO),
    // not recurring: the gadget instalment ends, "due-*" comes from Schedule, home insurance is six-monthly
    row("202612-gadget","2026-12","HARD","Gadget instalment",60,"2026-12-13","Active planned",AUTO,"sched-gadget"),
    row("202612-due-7b3f7e5a","2026-12","HARD","Vehicle insurance — renewal 2026",70,"2026-11-29","Paid","Active Schedule","7b3f7e5a"),
    row("dec-insurer-DEMO-POLICY","2026-12","HARD","Demo Insurer home insurance",200,"2026-12-10","Active planned","Schedule","bill-insurer"),
    row("dec-2027-roadtax","2027-01","HARD","Road tax 2027",200,"2026-12-24","Planned","Tax notice"),
  ];
  const jan=cycleFor("2026-12-24");
  const plan27=()=>planCycleSeed({records:prior,cycle:jan,scheduleMatrix:[["id"]],insuranceMatrix:[["id"]]});

  it("carries exactly the eleven recurring keys into 2027-01",()=>{
    expect(ids(plan27())).toEqual([
      "202701-salary","202701-rent","202701-car-allowance","202701-mortgage","202701-arrangement-a","202701-arrangement-b",
      "202701-tax","202701-family","202701-electricity","202701-fuel","202701-tolls",
    ]);
  });

  it("does not let the gadget, due-* or the one-offs through",()=>{
    const out=ids(plan27()).join(" ");
    for(const banned of ["gadget","due-","insurer","roadtax"])expect(out).not.toContain(banned);
  });

  it("requires the right tier: a line with an allowlisted key under another tier stays behind",()=>{
    const wrongTier=row("202612-fuel","2026-12","HARD","Fuel",100,"","Active planned",AUTO);
    expect(ids(planCycleSeed({records:[wrongTier,prior[0]],cycle:jan,scheduleMatrix:[["id"]],insuranceMatrix:[["id"]]}))).toEqual(["202701-salary"]);
  });

  it("maps the legacy nov-* lines onto the same keys",()=>{
    const legacy=[row("nov-salary","2026-11","INCOME","Salary",2000,"2026-10-23","Received","Hand"),row("nov-water","2026-11","BILLS","Water",30,"2026-11-18","Paid","Hand"),row("nov-electricity","2026-11","BILLS","Power",70,"2026-11-03","Paid","Hand")];
    expect(ids(planCycleSeed({records:legacy,cycle:cycleFor("2026-11-25"),scheduleMatrix:[["id"]],insuranceMatrix:[["id"]]}))).toEqual(["202612-salary","202612-electricity"]);
  });

  it("still adds what Schedule says is due in the new cycle (a later gadget instalment or the annual insurance)",()=>{
    const sch:Cell[]=Array(23).fill("");sch[0]="s-moto";sch[1]="Vehicle insurance — renewal 2027";sch[2]="2027-01-10";sch[3]=70;sch[4]="open";sch[12]="insurance_installment";sch[22]=1;
    expect(ids(planCycleSeed({records:prior,cycle:jan,scheduleMatrix:[["id"],sch],insuranceMatrix:[["id"]]}))).toContain("202701-due-s-moto");
  });
});
