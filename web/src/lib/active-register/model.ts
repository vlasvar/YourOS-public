import { profile } from "@/lib/profile";
import { asIsoDate, type SheetCell } from '@/lib/finance/normalizers';
import type { SheetRecord, ReadableTableName } from '@/lib/sheets/contracts';
import type { Bill, CommandCenterSnapshot } from '@/lib/finance/types';
import { parseFinanceTable, type FinanceTableName } from '@/lib/finance/schema';
import { buildSnapshot } from '@/lib/finance/selectors';

/** Each installation must explicitly select its own workbook; there is no personal fallback. */
export function resolveRegisterId(env:Record<string,string|undefined>):string{
 const id=env.YOUROS_SHEET_ID?.trim();
 if(!id)throw new Error('YOUROS_SHEET_ID is required. Connect your own workbook.');
 if(!/^[A-Za-z0-9_-]{20,}$/.test(id))throw new Error('YOUROS_SHEET_ID is not a valid spreadsheet id.');
 return id;
}
// Defer missing-configuration failure until a live client is constructed; demo needs no credentials.
export const ACTIVE_REGISTER_ID=process.env.YOUROS_SHEET_ID?.trim()?resolveRegisterId(process.env):'';
export const ACTIVE_REGISTER_URL=`https://docs.google.com/spreadsheets/d/${ACTIVE_REGISTER_ID}/edit`;
export type NativeData=Record<string,SheetCell[][]>;
export const nativeTabs=['Accounts','Transactions','Schedule','Obligations','Insurance','INBOX','Cases'] as const;
export type Mapping={tab:string;meta:number;columns:Record<string,number>};
export const mappings:Partial<Record<ReadableTableName,Mapping>>={
 'Bill Intake':{tab:'INBOX',meta:4,columns:{'Received At':1,'Source Evidence':3,'Scan Status':6,Notes:7}},
 'Financial Goals':{tab:'Cases',meta:8,columns:{Goal:2,Status:3,'Target Date':5,'Funding Rule':6}},
 Accounts:{tab:'Accounts',meta:11,columns:{'Snapshot Balance':3,'Snapshot As Of':4,Notes:13}},
 Transactions:{tab:'Transactions',meta:14,columns:{'Effective Date':1,Transaction:2,Type:3,Status:4,Amount:5,Account:6,'Destination Account':7,Category:8}},
 Bills:{tab:'Schedule',meta:8,columns:{Bill:1,'Due Date':2,Amount:3,Status:4,'Payment Account':7,'Source Evidence':9,Notes:10}},
 Obligations:{tab:'Obligations',meta:9,columns:{Status:2,'Current Balance':3,'Last Verified':4,'Known Payment':5,'Next Due Date':6,Notes:11}},
 'Insurance Policies':{tab:'Insurance',meta:11,columns:{Policy:1,Insurer:2,'Insured Subject':3,Status:4,'Payment Status':5,'Coverage Start':6,'Coverage End':7,'Renewal Date':8,'Next Payment Due':9,'Last Premium Paid':10,'Source Evidence':12,Notes:13}},
};
export const str=(v:SheetCell)=>String(v??'');
const num=(v:SheetCell)=>typeof v==='number'&&Number.isFinite(v)?v:null;
const bool=(v:SheetCell)=>v===1||v===true;
const rows=(d:NativeData,tab:string)=>(d[tab]||[]).slice(1).map((r,i)=>({r,row:i+2})).filter(({r})=>r[0]);
function metadata(value:SheetCell):SheetRecord{try{const parsed=JSON.parse(str(value));return parsed.writer==='YourOS'&&parsed.fields?parsed.fields:{};}catch{return {};}}
const paidStatus=(v:SheetCell)=>({paid:'Paid',cancelled:'Cancelled',open:'Upcoming','needs-review':'Payment Pending',disputed:'Payment Pending','expected-income':'Expected Income'}[str(v)]||str(v));
export function recordsFor(d:NativeData,table:ReadableTableName):SheetRecord[]{
 const map=mappings[table];if(!map)return [];
 return rows(d,map.tab).filter(({r})=>(table!=='Transactions'||r[9]===profile.ownerKey)&&(table!=='Financial Goals'||r[1]==='Goals')&&(table!=='Bill Intake'||r[2]==='bill_intake')).map(({r,row})=>{
  const meta=metadata(r[map.meta]);const out:SheetRecord={...meta,'Record ID':r[0],__rowNumber:row};
  for(const [header,col]of Object.entries(map.columns))out[header]=r[col]??null;
  if(table==='Bill Intake')Object.assign(out,{'Candidate ID':r[0],'Scan Status':r[6]});
  if(table==='Financial Goals')out.Status=meta.Status||r[3];
  if(table==='Accounts')Object.assign(out,{Account:r[1],'Snapshot Balance':num(r[3]),'Snapshot As Of':asIsoDate(r[4]),Type:/credit|card/i.test(str(r[2]))?'Credit Card':r[2],Status:meta.Status||'Active','Reported Balance':num(r[10]),'Calculated Balance':null,'Balance As Of':asIsoDate(r[23]),'Include in Liquidity':bool(r[5]),'Liquidity Missing':num(r[10])===null,'Credit Card Debt':null,'Available Credit':0});
  if(table==='Transactions')Object.assign(out,{'Effective Date':asIsoDate(r[1]),Currency:profile.currency,Source:meta.Source||r[14],Notes:meta.Notes??null,Status:r[4]==='Pending'&&meta.Status==='Provisional'?'Provisional':r[4]});
  if(table==='Bills')Object.assign(out,{Status:paidStatus(r[4]),Currency:profile.currency,'Payment Type':meta['Payment Type']||(/card_minimum|loan|tax/.test(str(r[12]))?'Debt / Obligation':'Expense'),'Evidence Status':meta['Evidence Status']||r[14],Category:meta.Category||r[12]});
  if(table==='Obligations')Object.assign(out,{Obligation:r[1],Status:/^(paid|closed|cancelled)$/i.test(str(r[2]))?'Paid':'Active','Current Balance':num(r[3]),Notes:r[11]??null});
  if(table==='Insurance Policies')Object.assign(out,{'Coverage Start':r[23]==='verified_source'?r[6]:null,'Coverage End':r[23]==='verified_source'?r[7]:null,'Evidence Status':r[14],'Policy Type':meta['Policy Type']??null,'Policy Reference':str(r[26]).trim()||meta['Policy Reference']||null,'Main Coverage':r[27]??null,'Key Exclusions':r[28]??null,Deductibles:r[29]??null,'Claim Contact':r[30]??null,'Payment Frequency':r[31]??null,'Coverage Limit':num(r[32]),'Source Folder':r[33]??null,'Last Verified':r[34]??null});
  return out;
 });
}
export function activeSnapshot(d:NativeData,now=new Date()):CommandCenterSnapshot{
 const typed=<T,>(table:FinanceTableName):T[]=>{const records=recordsFor(d,table);if(!records.length)return [];const heads=[...new Set(records.flatMap(Object.keys))];return parseFinanceTable(table,[heads,...records.map(r=>heads.map(h=>r[h]))])as T[];};
 const snapshot=buildSnapshot({accounts:typed('Accounts'),transactions:typed('Transactions'),bills:typed<Bill>('Bills').filter((b)=>!['Cancelled','Expected Income'].includes(b.status)),obligations:typed<import('@/lib/finance/types').Obligation>('Obligations').map(o=>({...o,currentBalance:null})),insurancePolicies:typed('Insurance Policies'),investments:[],budgets:[],goals:typed('Financial Goals'),propertyLeases:[],annualPlan:[],checks:[]},now);
 // The Sheet calculates, the app displays: these figures are not recomputed here. Cash and the
 // cycle figures come from the cos_* named ranges (see cos.ts); nothing reads snapshot.kpis.
 snapshot.kpis={confirmedLiquidity:null,billsNext30Days:null,safeDiscretionaryCapacity:null,totalDebt:null,budgetRemaining:null,investments:null};
 snapshot.sectionErrors={investments:'Investment detail has not yet migrated to the active register.',budgets:'Budget detail has not yet migrated to the active register.',annualPlan:'Annual Plan has not yet migrated to the active register.'};
 return snapshot;
}
