import { profile } from "@/lib/profile";
import "server-only";

import { cache } from "react";

import { createSheetsClient } from "@/lib/sheets/client";
import { appendRows } from "@/lib/sheets/write-guard";
import { readCos, type Cos } from "@/lib/active-register/cos";
import { appNow } from "@/lib/clock";
import { cycleBetween, cycleFor, cycleSelfCheck, type PayrollCycle } from "@/lib/payroll-calendar";
import { createPaymentLock } from "@/lib/integrations/payment-lock";
import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { demoAccounts, demoBudgetRecords, demoDailyPicture, demoInsuranceMatrix, demoScheduleRows, demoTransactionRows } from "@/lib/finance/fixtures";

export type Cell = string | number | null | undefined;
type Kind = "INCOME" | "HARD" | "BILLS" | "TRANSPORT" | "EXCEPTIONAL" | "OPTIONAL";
export type DailyLine = {
  id: string;
  type: Kind;
  name: string;
  amount: number | null;
  plannedAmount: number | null;
  dueDate: string | null;
  paymentId: string | null;
  paid: boolean;
  received: boolean;
  source: "schedule" | "budget";
};
export type DailyPicture = {
  cycle: string;
  cycleLabel: string;
  /** Greek reason when the payday rollover failed; null/absent when fine. */
  rolloverError?: string | null;
  /** Greek warning when the code's payday calendar disagrees with the Sheet's cycle (the Sheet wins). */
  cycleCheck?: string | null;
  start: string;
  end: string;
  payday: string;
  asOf: string;
  income: number | null;
  incomeReceived: number | null;
  incomeExpected: number | null;
  essential: number | null;
  livingBudget: number | null;
  livingSpent: number | null;
  livingRemaining: number | null;
  budgetRemaining: number | null;
  dailyAllowance: number | null;
  availableCash: number | null;
  obligationsToPayroll: number | null;
  daysLeft: number;
  dueRemaining: number | null;
  duePaid: number | null;
  items: DailyLine[];
  refreshedAt: string;
  level2: LevelProgress;
};
export type LevelProgress = {
  monthlyEssentials: number | null;
  target: number | null;
  saved: number;
  savingsAccountFound: boolean;
  remaining: number | null;
  percent: number | null;
  nextDebt: {name: string; ends: string; monthly: number | null} | null;
};
// Sheet amounts arrive as numbers, or as text such as "€520,50" / "60,00" when a cell was typed as text.
const amount = (v: Cell): number | null => cellMoney(v);
const str = (v: Cell) => String(v ?? "");
const iso = (d: Date) => d.toISOString().slice(0, 10);
const dateFromSerial = (v: Cell): string | null => {
  if(typeof v==="number"&&v>30000&&v<90000)return iso(new Date(Date.UTC(1899,11,30)+v*86400000));
  if(/^\d{4}-\d{2}-\d{2}$/.test(str(v)))return str(v);
  const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str(v));
  return m?m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0"):null;
};
function knownPremium(v:Cell):number|null {
  if(typeof v==="number"&&Number.isFinite(v))return v;
  const normalized=str(v).trim().replace(/€/g,"").replace(/\s/g,"").replace(/\./g,"").replace(",",".");
  return /^\d+(\.\d+)?$/.test(normalized)?Number(normalized):null;
}
function localToday(now: Date) {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: profile.timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const get = (key: string) => p.find(v => v.type === key)?.value ?? "";
  return get("year") + "-" + get("month") + "-" + get("day");
}
export { cycleFor };
type Cycle=PayrollCycle;
/** The current cycle exactly as the Sheet states it (cos_cycle_start / cos_cycle_end). Never computed. */
export function cycleFromCos(cos:Pick<Cos,"cycleStart"|"cycleEnd">):Cycle{
  return cycleBetween(cos.cycleStart,cos.cycleEnd);
}
const roundMoney=(n:number)=>Math.round(n*100)/100;
const GENERIC_SPEND=new Set(["transportation","transport","vehicle","vehicles","payment","expense","budget","account","current","monthly"]);
function wordTokens(value:string){
  return value.toLowerCase().split(/[^a-z0-9α-ωά-ώ]+/i).filter(token=>token.length>=4&&!GENERIC_SPEND.has(token));
}
function hasCashflowMatch(name: string, category: string) {
  const s=(name+" "+category).toLowerCase();
  // Budgeted bills stay out of personal spend. Transportation maintenance and equipment do not.
  return !/electricity|ηλεκτρ|δι[οό]δια|toll|fuel|καύσιμ|telecom|τηλεπικοινων|υδρε|water|εφορία|tax|mortgage|στεγασ|insurance|ασφαλ|instalment|δόση|car repair|επισκευ|family support|οικογενειακ/.test(s);
}
function isOwnAccountTransfer(name:string,category:string,destination:string,type:string,ownAccounts:string[]){
  if(type==="Transfer")return true;

  const dest=destination.trim().toLowerCase();
  return !!dest&&ownAccounts.some(account=>account.toLowerCase()===dest);
}
function excludedAccounts(rows:Cell[][]){
  const names=new Set<string>();
  for(const row of rows){
    const name=str(row[1]).trim();
    if(!name)continue;
    const flag=String(row[5]??"").trim().toLowerCase();
    if(flag==="0"||flag==="false")names.add(name.toLowerCase());
  }
  return names;
}
function ownAccountNames(rows:Cell[][]){
  return rows.map(row=>str(row[1]).trim()).filter(Boolean);
}
function countsAsLivingSpend(row:Cell[],excluded:Set<string>,ownAccounts:string[]){
  const type=str(row[3]);
  const account=str(row[6]).trim().toLowerCase();
  if(isOwnAccountTransfer(str(row[2]),str(row[8]),str(row[7]),type,ownAccounts))return false;
  if(type!=="Expense"||row[4]!=="Confirmed")return false;
  if(account&&excluded.has(account))return false;
  return hasCashflowMatch(str(row[2]),str(row[8]));
}
function incomeKind(item:DailyLine){
  // The visible name wins. nov-rent is family support, not a rent payment.
  const name=item.name.toLowerCase();
  if(/allowance|εξοδολογ/.test(name))return "allowance";
  if(/support|μητέρα|mother|οικογενειακ/.test(name))return "support";
  if(/μισθ|salary|payroll/.test(name))return "salary";
  if(/ενοίκ|rent/.test(name))return "rent";
  const id=item.id.toLowerCase();
  if(id.includes("allowance"))return "allowance";
  if(/support|mother/.test(id))return "support";
  if(id.includes("salary"))return "salary";
  if(id.includes("rent"))return "rent";
  return "other";
}
function incomeMatches(item:DailyLine,name:string,category:string){
  const blob=(name+" "+category).toLowerCase();
  const kind=incomeKind(item);
  if(kind==="allowance")return /allowance|εξοδολογ/.test(blob);
  if(kind==="salary")return /salary|μισθ|payroll/.test(blob);
  if(kind==="support")return /support|μητέρα|mother/.test(blob);
  if(kind==="rent")return /ενοίκ|rent/.test(blob);
  return /ενοίκ|rent|support|μητέρα|mother/.test(blob);
}
function sameObligation(item:DailyLine,name:string,category:string){
  const family=matchFamily(item.name)||matchFamily(item.id);
  const txFamily=matchFamily(name+" "+category);
  if(family&&txFamily)return family===txFamily;
  const mine=wordTokens(item.name+" "+item.id);
  if(!mine.length)return false;
  const theirs=new Set(wordTokens(name+" "+category));
  return mine.some(token=>theirs.has(token));
}
export function cellMoney(cell:Cell):number|null{
  if(typeof cell==="number"&&Number.isFinite(cell))return cell;
  const text=str(cell).trim().replace(/€/g,"").replace(/\s/g,"");
  if(!text||text==="—"||text==="–"||text==="-")return null;
  const normalized=text.includes(",")?text.replace(/\./g,"").replace(",","."):text;
  return /^-?\d+(\.\d+)?$/.test(normalized)?Number(normalized):null;
}
const SAVINGS=/αποταμ|emergency|savings/i;
const MONTH_INDEX:Record<string,number>={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
function isoParts(year:number,month:number,day:number){
  const last=new Date(Date.UTC(year,month,0)).getUTCDate();
  return year+"-"+String(month).padStart(2,"0")+"-"+String(Math.min(day,last)).padStart(2,"0");
}
function followedByFinal(notes:string,index:number,length:number){
  return /final/i.test(notes.slice(index+length,index+length+24));
}
function explicitFinalDate(notes:string){
  for(const match of notes.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)){
    if(followedByFinal(notes,match.index??0,match[0].length))return isoParts(+match[3],+match[2],+match[1]);
  }
  for(const match of notes.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(\d{4})/gi)){
    if(!followedByFinal(notes,match.index??0,match[0].length))continue;
    return isoParts(+match[2],MONTH_INDEX[match[1].slice(0,3).toLowerCase()],31);
  }
  return null;
}
function nextDebtToEnd(rows:Cell[][],today:string){
  const open=rows.flatMap(row=>{
    if(str(row[2]).toLowerCase()!=="active")return [];
    const ends=explicitFinalDate(str(row[11]));
    if(!ends||ends<today)return [];
    return [{name:str(row[1]),ends,monthly:cellMoney(row[5])}];
  }).sort((a,b)=>a.ends.localeCompare(b.ends)||str(a.name).localeCompare(str(b.name)));
  return open[0]??null;
}
function emergencySaved(header:Cell[],rows:Cell[][]){
  const foundType=header.findIndex(cell=>/^(τύπος|type)$/i.test(str(cell).trim()));
  const typeIndex=foundType>=0?foundType:2;
  const todayIndex=header.findIndex(cell=>/σήμερα/i.test(str(cell)));
  const snapshotIndex=header.findIndex(cell=>/στιγμιότυπο/i.test(str(cell)));
  const balanceIndex=todayIndex>=0?todayIndex:10;
  const fallbackIndex=snapshotIndex>=0?snapshotIndex:3;
  const flagColumns=header.flatMap((cell,index)=>SAVINGS.test(str(cell))&&!/€|eur/i.test(str(cell))?[index]:[]);
  const picked=rows.filter(row=>{
    const type=str(row[typeIndex]??row[2]);
    if(/credit|card|κάρτα/i.test(type))return false;
    if(SAVINGS.test(type))return true;
    return flagColumns.some(index=>["1","true","yes","yes"].includes(str(row[index]).trim().toLowerCase()));
  });
  if(!picked.length)return {saved:0,savingsAccountFound:false};
  const balances=picked.map(row=>cellMoney(row[balanceIndex])??cellMoney(row[fallbackIndex]));
  const numbers=balances.filter((value):value is number=>value!==null);
  if(numbers.length!==balances.length)return {saved:0,savingsAccountFound:true};
  return {saved:roundMoney(numbers.reduce((total,value)=>total+value,0)),savingsAccountFound:true};
}
function levelProgress(plan:Cell[][],header:Cell[],accounts:Cell[][],obligations:Cell[][],today:string):LevelProgress{
  const essentials=plan.filter(row=>str(row[2])&&str(row[2])!=="INCOME");
  const amounts=essentials.map(row=>amount(row[4]));
  const planned=amounts.filter((value):value is number=>value!==null);
  const monthlyEssentials=planned.length===amounts.length?roundMoney(planned.reduce((total,value)=>total+value,0)):null;
  const target=monthlyEssentials===null?null:roundMoney(monthlyEssentials*3);
  const savings=emergencySaved(header,accounts);
  const remaining=target===null?null:roundMoney(Math.max(0,target-savings.saved));
  const percent=target===null||target<=0?null:Math.min(100,Math.round((savings.saved/target)*100));
  return {...savings,monthlyEssentials,target,remaining,percent,nextDebt:nextDebtToEnd(obligations,today)};
}


function monthJump(value: string | null, fromCycle: string, toCycle: string): string | null {
  if (!value) return null;
  const old=new Date(value+"T00:00:00Z");
  const delta=(+toCycle.slice(0,4)- +fromCycle.slice(0,4))*12+(+toCycle.slice(5,7)- +fromCycle.slice(5,7));
  const year=old.getUTCFullYear(),month=old.getUTCMonth()+delta,day=old.getUTCDate();
  const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  return iso(new Date(Date.UTC(year,month,Math.min(day,last))));
}
/** Provider family of a Budget/Schedule line name ("" when none). Shared with the next-cycle projection. */
export function matchFamily(name: string) {
  const n=name.toLowerCase();
  if(/mortgage|στεγασ/.test(n))return "mortgage";
  // Separate tax obligations are separate families: a road-tax line must never
  // stand in for (or swallow) a monthly tax instalment.
  if(/road.?tax|τέλη κυκλοφορίας|τελη κυκλοφοριας/.test(n))return "road-tax";
  if(/tax|εφορία|φόρος/.test(n))return "tax";
  if(/water|ύδρευση|υδρε/.test(n))return "water";
  if(/electricity|ηλεκτρ/.test(n))return "electricity";
  if(/telecom|τηλεπικοινων|landline|σταθερ/.test(n)&&/landline|σταθερ/.test(n))return "landline";
  if(/telecom|τηλεπικοινων|mobile|κινητ/.test(n)&&/mobile|κινητ/.test(n))return "mobile";
  return "";
}
const AUTO_SOURCE="Auto monthly planning";
/**
 * The recurring baseline (recurrence rules): only these lines roll over, each under its
 * own tier. Everything else is a one-off or comes from Schedule by due date (instalments that end,
 * six-monthly insurance, road tax, "due-*" lines).
 * A line's key is its id without the "yyyymm-" prefix the seeding writes, or the legacy "nov-" one.
 */
export const RECURRING_LINES:Readonly<Record<string,string>>={
  salary:"INCOME",rent:"INCOME","car-allowance":"INCOME",
  mortgage:"HARD",tax:"HARD",family:"HARD","arrangement-a":"HARD","arrangement-b":"HARD",
  electricity:"BILLS",
  fuel:"TRANSPORT",tolls:"TRANSPORT",
};
const recurringKey=(id:string)=>id.replace(/^\d{6}-/,"").replace(/^nov-/,"");
/**
 * True once the cycle has a plan: a row written by the monthly auto-seeding, or
 * an INCOME line (a plan someone built by hand). A cycle holding only a few
 * pre-entered obligations has no plan yet and still gets seeded.
 */
export function hasCyclePlan(records:Cell[][],cycleId:string){
  return records.some(r=>str(r[1])===cycleId&&(str(r[7])===AUTO_SOURCE||str(r[2])==="INCOME"));
}
const normName=(v:Cell)=>str(v).trim().toLowerCase().replace(/\s+/g," ");
const normAmount=(v:Cell)=>{
  const n=cellMoney(v);
  return n===null?"":String(n);
};
function sameLine(existing:Cell[],cand:Cell[]){
  if(str(existing[0])===str(cand[0]))return true;
  if(str(cand[10])&&str(existing[10])===str(cand[10]))return true;
  if(str(existing[2])!==str(cand[2]))return false;
  const family=matchFamily(str(cand[3]));
  if(family&&matchFamily(str(existing[3]))===family)return true;
  const due=dateFromSerial(cand[5]);
  if(due&&dateFromSerial(existing[5])===due&&normAmount(existing[4])===normAmount(cand[4]))return true;
  const name=normName(cand[3]);
  return !!name&&normName(existing[3])===name;
}
/** Pure: the Budget rows to append for `cycle`, skipping lines the cycle already has. */
export function planCycleSeed(input:{
  records:Cell[][];cycle:Cycle;scheduleMatrix:Cell[][];insuranceMatrix:Cell[][];
}):Cell[][]{
  const {records,cycle,scheduleMatrix,insuranceMatrix}=input;
  const last=records.map(r=>str(r[1])).filter(x=>x<cycle.id).sort().at(-1);
  if(!last)return [];
  const prior=records.filter(r=>str(r[1])===last);
  const eligible=scheduleMatrix.slice(1).filter(r=>{
    const due=dateFromSerial(r[2]);
    return !!due&&due>=cycle.start&&due<=cycle.end&&
      ["open","paid","needs-review"].includes(str(r[4]).toLowerCase()) &&
      str(r[23])!=="0" &&
      (r[22]===1||r[22]==="1"||r[22]===undefined);
  });
  const mapped=new Set<string>();
  const newRows:Cell[][]=[];
  for(const row of prior){
    const oldId=str(row[0]),tier=str(row[2]),name=str(row[3]);
    if(tier==="EXCEPTIONAL"||["Active Schedule","Insurance schedule"].includes(str(row[7])))continue;
    // Copy only recurring lines (v3 §2): the allowlist, matched on key and tier. A one-off filed by
    // hand, a Schedule-driven "due-*" line, an instalment that ends or a six-monthly one
    // stays behind; Schedule adds what is due in the new cycle further down.
    if(RECURRING_LINES[recurringKey(oldId)]!==tier)continue;
    const ownFamily=matchFamily(name);
    const scheduled=eligible.find(r=>!mapped.has(str(r[0])) && ownFamily && matchFamily(str(r[1]))===ownFamily);
    if(scheduled)mapped.add(str(scheduled[0]));
    let due=monthJump(dateFromSerial(row[5]),last,cycle.id);
    if(oldId.includes("salary"))due=cycle.pay;
    let value=scheduled?amount(scheduled[3]):amount(row[4]);
    if(!scheduled && ownFamily==="mobile" && value===0)value=null;
    const key=recurringKey(oldId);
    const id=cycle.id.replace("-","")+"-"+key;
    const nextStatus=tier==="OPTIONAL"?"Suspended":"Active planned";
    newRows.push([id,cycle.id,tier,name,value??"",scheduled?dateFromSerial(scheduled[2])??"":due??"",
      nextStatus,AUTO_SOURCE,"YourOS","Recurring prior-cycle baseline; invoice amounts update from Schedule",scheduled?str(scheduled[0]):""]);
  }
  // Insurance renewals and other newly scheduled obligations are added just once.
  for(const r of eligible){
    if(mapped.has(str(r[0]))||newRows.some(v=>v[4]===r[3]&&v[5]===dateFromSerial(r[2])))continue;
    const id=cycle.id.replace("-","")+"-due-"+str(r[0]).slice(0,62);
    const kind=/tax|loan|insurance_installment/.test(str(r[12]))?"HARD":"BILLS";
    newRows.push([id,cycle.id,kind,str(r[1]),amount(r[3])??"",dateFromSerial(r[2])??"",
      "Active planned","Active Schedule","YourOS","Newly scheduled obligation",str(r[0])]);
  }
  // Put known upcoming premiums in the cycle, including those not yet in Schedule.
  for(const policy of insuranceMatrix.slice(1)){
    const due=dateFromSerial(policy[9]);
    if(!due||due<cycle.start||due>cycle.end)continue;
    const premium=knownPremium(policy[10]);
    const already=eligible.some(r=>dateFromSerial(r[2])===due && premium!==null && amount(r[3])===premium);
    if(already)continue;
    newRows.push([
      cycle.id.replace("-","")+"-insurance-"+str(policy[0]).slice(0,54),
      cycle.id,"HARD",str(policy[1])+" — ασφάλιστρο",premium??"",due,
      "Active planned","Insurance schedule","YourOS",
      "Planning based on the recorded previous premium; update with new invoice",
      ""
    ]);
  }
  // Never duplicate a line the cycle already has (a hand-written row wins), nor repeat an id.
  const existing=records.filter(r=>str(r[1])===cycle.id);
  const seen=new Set<string>();
  return newRows.filter(c=>{
    if(seen.has(str(c[0]))||existing.some(e=>sameLine(e,c)))return false;
    seen.add(str(c[0]));
    return true;
  });
}
export async function seedNextCycle(
  client:ReturnType<typeof createSheetsClient>,
  cycle:Cycle,
  scheduleMatrix:Cell[][],
  insuranceMatrix:Cell[][]
){
  return createPaymentLock().withBillLock("monthly-budget-"+cycle.id,async()=>{
    const fresh=await client.spreadsheets.values.get({
      spreadsheetId:ACTIVE_REGISTER_ID,range:"'Budget'!A4:K600",valueRenderOption:"UNFORMATTED_VALUE"
    });
    const records=((fresh.data.values??[]) as Cell[][]).slice(1).filter(r=>str(r[0])&&/^\d{4}-\d\d$/.test(str(r[1])));
    if(hasCyclePlan(records,cycle.id))return true;
    const newRows=planCycleSeed({records,cycle,scheduleMatrix,insuranceMatrix});
    if(!newRows.length)return false;
    await appendRows(client,ACTIVE_REGISTER_ID,{tab:"Budget",range:"'Budget'!A4:K600",rows:newRows});
    const verify=await client.spreadsheets.values.get({
      spreadsheetId:ACTIVE_REGISTER_ID,range:"'Budget'!A4:B600",valueRenderOption:"UNFORMATTED_VALUE"
    });
    const found=new Set(((verify.data.values??[]) as Cell[][]).filter(r=>r[1]===cycle.id).map(r=>str(r[0])));
    if(!newRows.every(r=>found.has(str(r[0]))))throw new Error("rows were appended but could not be read back");
    return true;
  });
}

const sum=(filtered:DailyLine[]):number|null=>filtered.some(x=>x.amount===null)?null:roundMoney(filtered.reduce((s,x)=>s+(x.amount??0),0));
export function compileDailyBudget(input:{
  now:Date;today:string;cycle:Cycle;
  plan:Cell[][];scheduleRows:Cell[][];transactionRows:Cell[][];accountRows:Cell[][];
  accountHeader?:Cell[];obligationRows?:Cell[][];
  /** Today's named ranges. The Sheet calculates these; the app only shows them. */
  cos:Cos;hasNativePlan:boolean;
}):DailyPicture{
  const {now,today,cycle:c,plan,hasNativePlan}=input;
  const scheduled=input.scheduleRows.filter(r=>str(r[0])&&str(r[4])!=="cancelled"&&str(r[4])!=="expected-income");
  const byId=new Map(scheduled.map(r=>[str(r[0]),r]));
  const items:DailyLine[]=plan.map(r=>{
    const linked=str(r[10])||null;
    const matched=linked?byId.get(linked):undefined;
    const tier=str(r[2]) as Kind;
    const planned=amount(r[4]);
    const state=matched?str(matched[4]).toLowerCase():str(r[6]).toLowerCase();
    // A paid line shows what was actually paid (Budget N, actual_paid_eur) when it is there; the plan stays E.
    const actualPaid=tier!=="INCOME"&&state==="paid"?amount(r[13]):null;
    return {id:str(r[0]),type:tier,name:str(r[3]),amount:actualPaid??planned,plannedAmount:planned,
      dueDate:dateFromSerial(matched?.[2]??r[5]),paymentId:matched?linked:null,
      paid:tier==="INCOME"?false:state==="paid",
      received:tier==="INCOME"&&(state==="received"||/εισπράχθηκε/i.test(str(r[9]))),source:matched?"schedule":"budget"};
  });
  const usedIds=new Set(items.map(i=>i.paymentId).filter(Boolean));
  if(hasNativePlan || scheduled.length){
    for(const row of scheduled){
      const due=dateFromSerial(row[2]),value=amount(row[3]);
      if(!due||due<c.start||due>c.end||usedIds.has(str(row[0])))continue;
      if(String(row[23])==="0")continue;
      if(![1,"1"].includes(row[22] as number|string)&&row[22]!==undefined&&row[22]!=="")continue;
      // Older plans recorded paid income as bills. Never infer the direction of rent from its name.
      if(row[4]==="paid"&&items.some(item=>item.type==="INCOME"&&item.plannedAmount===value
        &&["salary","support","allowance"].includes(incomeKind(item))&&incomeMatches(item,str(row[1]),"")))continue;
      if(items.some(item=>item.type!=="INCOME"&&item.name===str(row[1])&&item.plannedAmount===value&&item.dueDate===due))continue;
      items.push({id:str(row[0]),type:"BILLS",name:str(row[1]),amount:value,plannedAmount:value,dueDate:due,
        paymentId:str(row[0]),paid:str(row[4]).toLowerCase()==="paid",received:false,source:"schedule"});
      usedIds.add(str(row[0]));
    }
  }
  const transactions=input.transactionRows.filter(r=>r[9]===profile.ownerKey);
  const ownAccounts=ownAccountNames(input.accountRows);
  const excluded=excludedAccounts(input.accountRows);
  const usedPayments=new Set<number>();
  for(const item of items.filter(i=>i.type==="INCOME"&&!i.received)){
    const index=transactions.findIndex((t,i)=>{
      if(usedPayments.has(i))return false;
      const txDate=dateFromSerial(t[1]);
      return item.amount!==null&&(t[3]==="Income"||t[3]==="Reimbursement")&&t[4]==="Confirmed"&&amount(t[5])===item.amount
        &&txDate!==null&&txDate>=c.pay&&txDate<=c.end&&txDate<=today&&incomeMatches(item,str(t[2]),str(t[8]));
    });
    if(index>=0){item.received=true;usedPayments.add(index);}
  }
  for(const item of items.filter(i=>i.paid)){
    const hits=transactions.flatMap((t,i)=>{
      if(usedPayments.has(i))return [];
      const txDate=dateFromSerial(t[1]);
      const matches=["Expense","Debt Payment"].includes(str(t[3]))&&t[4]==="Confirmed"
        &&txDate!==null&&txDate>=c.pay&&txDate<=c.end
        &&!isOwnAccountTransfer(str(t[2]),str(t[8]),str(t[7]),str(t[3]),ownAccounts)
        &&sameObligation(item,str(t[2]),str(t[8]));
      return matches?[i]:[];
    });
    const index=hits.slice().sort((a,b)=>Math.abs((amount(transactions[a][5])??0)-(item.plannedAmount??0))-Math.abs((amount(transactions[b][5])??0)-(item.plannedAmount??0)))[0]??-1;
    const paidAmount=index>=0?amount(transactions[index][5]):null;
    if(paidAmount!==null){item.amount=paidAmount;usedPayments.add(index);}
  }
  const personalRows=transactions.filter((r,index)=>{
    const date=dateFromSerial(r[1]);
    return !usedPayments.has(index)&&date!==null&&date>=c.pay&&date<=c.end&&countsAsLivingSpend(r,excluded,ownAccounts);
  });
  const spent=personalRows.some(r=>amount(r[5])===null)?null:roundMoney(personalRows.reduce((s,r)=>s+(amount(r[5])??0),0));
  const income=sum(items.filter(i=>i.type==="INCOME"));
  const incomeReceived=sum(items.filter(i=>i.type==="INCOME"&&i.received));
  const incomeExpected=sum(items.filter(i=>i.type==="INCOME"&&!i.received));
  const essential=sum(items.filter(i=>i.type!=="INCOME"));
  const budget=income!==null&&essential!==null?roundMoney(income-essential):null;
  const budgetRemaining=budget===null||spent===null?null:roundMoney(budget-spent);
  const dleft=Math.max(1,Math.floor((Date.parse(c.end+"T00:00:00Z")-Date.parse(today+"T00:00:00Z"))/86400000)+1);
  const payables=items.filter(i=>i.type!=="INCOME"&&i.type!=="TRANSPORT"&&i.type!=="OPTIONAL");
  return {cycle:c.id,cycleLabel:c.label,start:c.start,end:c.end,payday:c.pay,asOf:today,income,incomeReceived,incomeExpected,
    essential,livingBudget:budget,livingSpent:spent,
    livingRemaining:input.cos.free,budgetRemaining,
    dailyAllowance:input.cos.perDay,availableCash:input.cos.cashNow,
    obligationsToPayroll:input.cos.toPay,
    daysLeft:dleft,dueRemaining:sum(payables.filter(i=>!i.paid)),duePaid:sum(payables.filter(i=>i.paid)),
    items,refreshedAt:now.toISOString(),
    level2:levelProgress(plan,input.accountHeader??[],input.accountRows,input.obligationRows??[],today)};
}

/** The Today values the screens need besides the money figures, read by name (cos_*). */
export type TodayCells = {
  /** cos_cycle_start: first day of the payroll cycle (ISO). */
  cycleStart: Cell;
  /** cos_cycle_end: last day of the payroll cycle (ISO). */
  cycleEnd: Cell;
  /** cos_last_update: when the operator routine last wrote to the register. */
  lastUpdate: Cell;
  /** cos_last_note: one line written by that routine. */
  lastNote: Cell;
};

/**
 * Everything one `batchGet` of the daily picture already returns: the
 * compiled picture plus the raw rows it was built from. Lets the Σύνοψη
 * screen derive its charts and buckets without a second Sheets read.
 */
export type DailyRegister = {
  picture: DailyPicture;
  /** 'Schedule'!A1:Y250 including the header row. */
  scheduleMatrix: Cell[][];
  /** 'Transactions'!A2:J1400 (data rows, columns A..J; J is the scope). */
  transactionRows: Cell[][];
  /** 'Accounts' data rows (columns as in the sheet: B name, F include, K balance, X balance date). */
  accountRows: Cell[][];
  today: TodayCells;
  /** 'Budget'!A5:K600 data rows (every cycle, header removed) — the next-cycle projection reads them. */
  budgetRecords: Cell[][];
  /** 'Insurance'!A1:K80 including the header row. */
  insuranceMatrix: Cell[][];
};

const todayCells = (cos: Cos): TodayCells => ({
  cycleStart: cos.cycleStart, cycleEnd: cos.cycleEnd, lastUpdate: cos.lastUpdate, lastNote: cos.lastNote,
});

/** Synthetic register for demo mode. Built from fixtures only; never touches Google. */
function demoRegister(now: Date, c: Cycle): DailyRegister {
  const demoCycle = {id:c.id,label:c.label,start:c.start,end:c.end,pay:c.pay};
  const picture = demoDailyPicture(now, demoCycle);
  const toDmy = (isoDay: string) => isoDay.slice(8,10)+"/"+isoDay.slice(5,7)+"/"+isoDay.slice(0,4);
  const accountRows: Cell[][] = demoAccounts(now).map(a => {
    const row: Cell[] = new Array(24).fill("");
    row[0]=a.recordId; row[1]=a.name; row[2]=a.type; row[5]=a.includeInLiquidity?1:0;
    row[10]=a.reportedBalance; row[23]=a.balanceAsOf ?? "";
    return row;
  });
  return {
    picture,
    scheduleMatrix: [["Record ID"], ...demoScheduleRows(demoCycle)],
    budgetRecords: demoBudgetRecords(demoCycle),
    insuranceMatrix: demoInsuranceMatrix(demoCycle),
    transactionRows: demoTransactionRows(now),
    accountRows,
    today: {
      cycleStart: toDmy(c.pay), cycleEnd: toDmy(c.end),
      lastUpdate: toDmy(picture.asOf)+" 06:47",
      lastNote: "Συνθετικά δεδομένα επίδειξης: πρωινός έλεγχος, 3 νέες κινήσεις, κανένα statement σε εκκρεμότητα.",
    },
  };
}

/** Greek reason for a failed rollover, or null when another instance is already running it. */
function rolloverFailure(error:unknown,cycleId:string):string|null{
  const message=error instanceof Error?error.message:String(error);
  if(error instanceof Error&&error.name==="PaymentInProgressError")return null;
  if(/lock configuration is unavailable/i.test(message))return `The rollover of cycle ${cycleId} did not run: the lock (Redis) is unavailable.`;
  return `The rollover of cycle ${cycleId} did not complete: ${message}`;
}

async function readDailyRegister(now: Date, didSeed: boolean): Promise<DailyRegister> {
  const today = localToday(now);
  if(isCommandCenterDemo())return demoRegister(now,cycleFor(today));
  const sheets=createSheetsClient();
  // Today comes by name and is read first-class: if any cos_* name is unreadable this throws
  // CosUnreadableError, so nothing below runs (no seeding, no numbers) until the Sheet is fixed.
  const [cos,response]=await Promise.all([
    readCos(sheets,ACTIVE_REGISTER_ID),
    sheets.spreadsheets.values.batchGet({
      spreadsheetId:ACTIVE_REGISTER_ID,
      ranges:["'Budget'!A4:N600","'Schedule'!A1:Y250","'Transactions'!A1:J1400","'Insurance'!A1:K80","'Accounts'!A1:AZ80","'Obligations'!A1:L80"],
      valueRenderOption:"UNFORMATTED_VALUE",
      dateTimeRenderOption:"SERIAL_NUMBER"
    }),
  ]);
  const ranges=response.data.valueRanges?.map(x=>(x.values??[]) as Cell[][])??[];
  const [budgetMatrix,scheduleMatrix,transactionMatrix,insuranceMatrix,accountMatrix,obligationMatrix]=[
    ranges[0]??[],ranges[1]??[],ranges[2]??[],ranges[3]??[],ranges[4]??[],ranges[5]??[]];
  // The current cycle is exactly what the Sheet states. The calendar only checks it.
  const c=cycleFromCos(cos);
  const cycleCheck=process.env.YOUROS_LEGACY_PAYROLL === "true" ? cycleSelfCheck(c,today) : null;
  const allBudget=budgetMatrix.slice(1).filter(r=>str(r[0])&&str(r[1]));
  const native=allBudget.filter(r=>str(r[1])===c.id);
  // Rollover (v3 §2). The Sheet starts the new cycle on payday, so the Budget has no plan for the
  // cycle it now shows. The label is TEXT(cos_cycle_end,"yyyy-mm"). If the Athens date has not
  // reached the Sheet's cycle start yet (time zones around midnight) we wait.
  let rolloverError:string|null=null;
  if(process.env.YOUROS_LEGACY_PAYROLL === "true" && allBudget.length && !hasCyclePlan(native,c.id) && !didSeed && today>=c.start){
    try{
      if(await seedNextCycle(sheets,c,scheduleMatrix,insuranceMatrix))return readDailyRegister(now,true);
    }catch(error){
      // Loud, never swallowed: the reason is logged and shown on the home screen.
      rolloverError=rolloverFailure(error,c.id);
      if(rolloverError)console.error("[rollover]",c.id,error);
    }
  }
  const picture:DailyPicture={...compileDailyBudget({
    now,today,cycle:c,plan:native,hasNativePlan:native.length>0,
    scheduleRows:scheduleMatrix.slice(1),transactionRows:transactionMatrix.slice(1),
    accountRows:accountMatrix.slice(1),accountHeader:accountMatrix[0]??[],
    obligationRows:obligationMatrix.slice(1),cos,
  }),rolloverError,cycleCheck};
  return {
    picture,scheduleMatrix,transactionRows:transactionMatrix.slice(1),
    accountRows:accountMatrix.slice(1),today:todayCells(cos),
    budgetRecords:allBudget,insuranceMatrix,
  };
}

export async function loadDailyPicture(now = appNow(), didSeed = false): Promise<DailyPicture> {
  return (await readDailyRegister(now, didSeed)).picture;
}

/**
 * The daily picture plus its raw source rows, read once per request (React
 * `cache`). Same single `batchGet` as `loadDailyPicture`.
 */
export const loadDailyRegister = cache(async (now?: Date): Promise<DailyRegister> => readDailyRegister(now ?? appNow(), false));
