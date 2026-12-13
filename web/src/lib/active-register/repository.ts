import { profile } from "@/lib/profile";
import 'server-only';
import {randomUUID} from 'node:crypto';
import type {SheetCell} from '@/lib/finance/normalizers';
import {asIsoDate} from '@/lib/finance/normalizers';
import type {ReadableTableName,SheetRecord,SheetsRepository,WritableTableName} from '@/lib/sheets/contracts';
import {createSheetsClient} from '@/lib/sheets/client';
import {type SheetsClient} from '@/lib/sheets/client';
import {assertWritableColumns,firstEmptyRow,prepareNewRow,readIdCell,WriteGuardError,writeCells} from '@/lib/sheets/write-guard';
import {filterWritableFields} from '@/lib/sheets/write-policy';
import {isCommandCenterDemo} from '@/lib/demo-mode';
import {demoDebts,type DemoDebt} from '@/lib/insights/demo-fixtures';
import {ACTIVE_REGISTER_ID,activeSnapshot,mappings,nativeTabs,recordsFor,str,type NativeData} from './model';

// Only the active workbook is read or mutated. No fallback to the legacy ledger.
export class ActiveRegisterRepository implements SheetsRepository {
 private data:Promise<NativeData>|null=null;
 constructor(private readonly client:SheetsClient=createSheetsClient()){}
 private native():Promise<NativeData>{
  if(!this.data)this.data=this.client.spreadsheets.values.batchGet({spreadsheetId:ACTIVE_REGISTER_ID,ranges:nativeTabs.map(tab=>tab==='Insurance'?`'Insurance'!A1:AI1000`:`'${tab}'!A:Z`),valueRenderOption:'UNFORMATTED_VALUE',dateTimeRenderOption:'SERIAL_NUMBER'}).then(response=>Object.fromEntries(nativeTabs.map((tab,i)=>[tab,response.data.valueRanges?.[i]?.values||[]])));
  return this.data;
 }
 async loadActiveSnapshot(now=new Date()){return activeSnapshot(await this.native(),now);}
 async readTable(table:ReadableTableName){return recordsFor(await this.native(),table);}
 async readMatrix(table:ReadableTableName):Promise<SheetCell[][]>{const records=await this.readTable(table);if(!records.length)return [];const heads=[...new Set(records.flatMap(Object.keys))];return [heads,...records.map(r=>heads.map(h=>r[h]))];}
 async findByRecordId(table:WritableTableName,id:string){return(await this.readTable(table)).find(r=>r['Record ID']===id)||null;}
 async appendInputRow(table:WritableTableName,fields:SheetRecord){return this.write(table,null,fields);}
 async updateInputFields(table:WritableTableName,id:string,fields:SheetRecord){return this.write(table,id,fields);}
 private async write(table:WritableTableName,id:string|null,raw:SheetRecord):Promise<SheetRecord>{
  const map=mappings[table];if(!map)throw new Error(`${table} has not migrated to the active register; nothing was written.`);
  const fields=filterWritableFields(table,raw),d=await this.native(),matrix=d[map.tab]||[];
  const previous=id?await this.findByRecordId(table,id):null;
  if(id&&!previous)throw new Error(`Record ${id} no longer exists in the active register.`);
  const old=id?matrix[Number(previous?.__rowNumber)-1]||[]:[];
  const recordId=id||(table==='Bill Intake'?randomUUID():`youros-${randomUUID()}`),changes=new Map<number,SheetCell>();
  const merged={...previous,...fields};delete merged.__rowNumber;delete merged['Record ID'];
  if(fields.Currency&&fields.Currency!==profile.currency)throw new Error(`The active register uses ${profile.currency} amounts.`);
  if(table==='Transactions'){
   if(!['Expense','Income','Transfer','Debt Payment','Refund','Balance Adjustment'].includes(str(merged.Type)))throw new Error('Unknown transaction type.');
   const status=merged.Status==='Provisional'?'Pending':merged.Status;
   if(!['Confirmed','Pending','Needs Review','Cancelled'].includes(str(status)))throw new Error('Unknown transaction status.');
   const date=fields['Effective Date'];
   if(date!==undefined&&!(typeof date==='number'&&Number.isFinite(date))&&!(typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(Date.parse(date+'T00:00:00Z'))))throw new Error('The transaction date must be a real date.');
   const accounts=recordsFor(d,'Accounts').map(r=>r.Account);
   if(!accounts.includes(merged.Account))throw new Error('Unknown source account.');
   if(merged.Type==='Transfer'&&(!accounts.includes(merged['Destination Account'])||merged.Account===merged['Destination Account']))throw new Error('Choose a different, known destination account.');
   if(merged.Type!=='Transfer'&&str(merged['Destination Account']).trim())throw new Error('A destination account is only for transfers.');
   if(merged.Type==='Balance Adjustment')throw new Error('Use the active register to provide the signed cash adjustment.');
   if(typeof merged.Amount!=='number'||!Number.isFinite(merged.Amount)||merged.Amount<=0)throw new Error('The amount must be a number greater than 0.');
  }
  for(const [h,v]of Object.entries(fields)){const col=map.columns[h];if(col!==undefined)changes.set(col,v);}
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:profile.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  if(!id)changes.set(0,recordId);
  if(changes.has(4)&&table==='Transactions')changes.set(4,merged.Status==='Provisional'?'Pending':merged.Status);
  if(table==='Bills'){
   if(fields.Status!==undefined)changes.set(4,({Paid:'paid',Cancelled:'cancelled',Upcoming:'open',Overdue:'open','Payment Pending':'needs-review'}as Record<string,string>)[str(fields.Status)]||'needs-review');
   if(fields.Status==='Paid')changes.set(6,day);
   if(!id){changes.set(5,'user reported');changes.set(11,recordId);changes.set(12,/debt|loan|tax|obligation/i.test(str(merged['Payment Type']))?'loan_installment':'bills');changes.set(13,profile.ownerKey);changes.set(22,1);changes.set(23,1);changes.set(24,'resolved');}
  }
  if(table==='Transactions'&&!id)changes.set(9,profile.ownerKey);
  if(table==='Financial Goals'&&!id){changes.set(1,'Goals');changes.set(4,profile.ownerKey);}
  if(table==='Bill Intake'){changes.set(2,'bill_intake');changes.set(5,'proposal');}
  const sourceCol=table==='Accounts'?12:table==='Transactions'?15:table==='Bills'?9:table==='Obligations'?10:table==='Financial Goals'?9:12;
  const evidenceCol=table==='Transactions'?16:table==='Obligations'?12:table==='Financial Goals'?10:14;
  const evidenceDay=asIsoDate(merged['Effective Date'])||asIsoDate(merged['Snapshot As Of'])||day;
  const reference=`${process.env.AUTH_URL || process.env.NEXTAUTH_URL || ''}/${table==='Bills'?'obligations':'spending'}#${recordId}`;
  // An edit of an existing Schedule, Obligations or Cases row writes only the declared
  // cells (v3 §3, §7): no provenance JSON, source link or evidence block.
  const narrowUpdate=!!id&&(table==='Bills'||table==='Obligations'||table==='Financial Goals');
  if(!narrowUpdate){
   changes.set(map.meta,JSON.stringify({writer:'YourOS',at:new Date().toISOString(),previousProvenance:old[map.meta]&&!str(old[map.meta]).startsWith('{')?old[map.meta]:undefined,fields:merged}));
   if(table!=='Bill Intake'&&!old[sourceCol])changes.set(sourceCol,reference);
   // Evidence columns on Accounts are maintained by the assistant; the app declares evidence only on the other tabs.
   // A policy edit is a user declaration, never issuer certification of dates/issuance.
   if(table!=='Bill Intake'&&table!=='Accounts'){changes.set(evidenceCol,'user_confirmed');changes.set(evidenceCol+1,evidenceDay);changes.set(evidenceCol+2,new Date().toISOString());changes.set(evidenceCol+3,'new_source_or_payroll_cycle');changes.set(evidenceCol+4,'user_record');changes.set(evidenceCol+5,reference);changes.set(evidenceCol+6,day);}
  }
  if(table==='Insurance Policies'&&(changes.has(6)||changes.has(7))&&old[23]!=='verified_source')throw new Error('Policy dates need the original policy; payment status can be recorded independently.');
  const dateCols=table==='Accounts'?[4]:table==='Transactions'?[1,17,22]:table==='Bills'?[2,6,15,20]:table==='Obligations'?[4,6,13,18]:table==='Financial Goals'?[5,11,16]:table==='Bill Intake'?[]:[6,7,8,9,15,20];
  for(const col of dateCols){const v=changes.get(col);if(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v))changes.set(col,(Date.parse(v+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000);}
  // One gate for every write: allowed columns, header check, row-collision protocol.
  const kind=id?'update' as const:'append' as const,balanceAdjustment=merged.Type==='Balance Adjustment';
  const goal=table==='Financial Goals';
  assertWritableColumns(map.tab,kind,changes.keys(),{balanceAdjustment,goal});
  const toCells=(row:number)=>[...changes].map(([col,value])=>({row,col,value:value??''}));
  if(id){
   await writeCells(this.client,ACTIVE_REGISTER_ID,{tab:map.tab,kind,cells:toCells(Number(previous?.__rowNumber)),balanceAdjustment,goal});
  }else{
   // Row-collision rule (v3 §3): read the first empty row, re-check it, write, read the ID back.
   // If the row is taken, re-read and retry once, then fail loudly.
   let written=false;
   for(let attempt=0;attempt<2&&!written;attempt++){
    const row=await firstEmptyRow(this.client,ACTIVE_REGISTER_ID,map.tab);
    await prepareNewRow(this.client,ACTIVE_REGISTER_ID,{tab:map.tab,row});
    if(await readIdCell(this.client,ACTIVE_REGISTER_ID,map.tab,row))continue;
    await writeCells(this.client,ACTIVE_REGISTER_ID,{tab:map.tab,kind,cells:toCells(row),balanceAdjustment});
    written=(await readIdCell(this.client,ACTIVE_REGISTER_ID,map.tab,row))===recordId;
   }
   if(!written)throw new WriteGuardError(`${map.tab}: the next row was taken by another writer twice, or the ID did not read back. Check the Sheet before retrying.`);
  }
  this.data=null;
  const actual=await this.findByRecordId(table,recordId);if(!actual)throw new Error('Could not re-read the active record.');return actual;
 }
}

export type DebtRow=DemoDebt;
const debtAmount=(v:SheetCell)=>typeof v==='number'&&Number.isFinite(v)?v:null;
// Loans and cards for the debt page. Moved verbatim from app/(command-center)/debt/page.tsx:
// same range, same filter. Demo mode returns fixtures and constructs no Google client.
export async function listDebts(client?:SheetsClient):Promise<DebtRow[]>{
 if(isCommandCenterDemo())return demoDebts.map(d=>({...d}));
 const res=await (client??createSheetsClient()).spreadsheets.values.get({spreadsheetId:ACTIVE_REGISTER_ID,range:"'Obligations'!A1:T90",valueRenderOption:'UNFORMATTED_VALUE',dateTimeRenderOption:'SERIAL_NUMBER'});
 const all=(res.data.values??[]) as SheetCell[][];
 return all.slice(1).filter(r=>
  ['active','closing'].includes(String(r[2]??'').trim().toLowerCase())&&
  r[0]&&String(r[19]??'').trim().toLowerCase()!=='disputed'
 ).map(r=>({id:String(r[0]),name:String(r[1]??''),currentBalance:debtAmount(r[3]),monthlyPayment:debtAmount(r[5])}));
}
