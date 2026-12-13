import {describe,it,expect,vi} from 'vitest';
import type {sheets_v4} from 'googleapis';
import {ActiveRegisterRepository} from './repository';
import {ACTIVE_REGISTER_ID,activeSnapshot,nativeTabs,type NativeData} from './model';
import {CommandCenterService} from '@/lib/sheets/service';
import {headerRowFor} from '@/test/sheet-headers';
import {cosBatchGetResponse,isCosRequest} from '@/test/cos-fixture';
import {TAB_POLICIES} from '@/lib/sheets/write-guard';
const row=(cells:Record<number,unknown>)=>Object.assign(Array(26).fill(null),cells);
function fixture():NativeData{
 const today='2026-10-15',serial=46310;
 const d:NativeData=Object.fromEntries(nativeTabs.map(t=>[t,[TAB_POLICIES[t]?headerRowFor(t):Array(26).fill('header')]]));
 d.Accounts.push(row({0:'account',1:'Checking',2:'cash',3:300,4:serial,5:1,9:1,10:300,14:'verified_source',15:serial,23:serial,24:'verified_source'}));
 d.Schedule.push(row({0:'minimum',1:'Card minimum',2:serial,3:null,4:'open',11:'minimum',12:'card_minimum',13:'Alex',14:'verified_source',15:serial,22:1,23:1,24:'resolved'}));
 expect(today).toBe('2026-10-15');return d;
}
function clientFor(d:NativeData){
 const updates:unknown[]=[];
 const batchGet=vi.fn().mockImplementation(async(args:{ranges?:string[]})=>isCosRequest(args)?cosBatchGetResponse():({data:{valueRanges:nativeTabs.map(tab=>({values:d[tab]}))}}));
 const batchUpdate=vi.fn().mockImplementation(async(request)=>{updates.push(request);for(const item of request.requestBody.data){const [,tab,col,rs]=item.range.match(/^'([^']+)'!([A-Z]+)(\d+)$/);const column=[...col].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;const r=Number(rs)-1;d[tab][r]??=Array(26).fill(null);d[tab][r][column]=item.values[0][0];}return{data:{}};});
 const get=vi.fn().mockImplementation(async({range}:{range:string})=>{const [,tab,a1]=range.match(/^'([^']+)'!(.+)$/)||[];const rows=d[tab]||[];
  if(a1==='A1:AA1')return{data:{values:[rows[0]]}};
  if(a1==='A:A'){const column=rows.map(r=>[r?.[0]??'']);while(column.length&&column[column.length-1][0]==='')column.pop();return{data:{values:column}};}
  const cell=a1.match(/^A(\d+)$/);if(cell){const v=rows[Number(cell[1])-1]?.[0];return{data:v===undefined||v===null||v===''?{}:{values:[[v]]}};}
  throw new Error('unexpected values.get '+range);});
 const client={spreadsheets:{values:{batchGet,batchUpdate,get},get:vi.fn().mockResolvedValue({data:{sheets:nativeTabs.map((title,i)=>({properties:{sheetId:i+1,title,gridProperties:{rowCount:1000}}}))}}),batchUpdate:vi.fn().mockResolvedValue({data:{}})}}as unknown as sheets_v4.Sheets;
 return {client,batchGet,batchUpdate,updates};
}
describe('active register cutover',()=>{
 it('does not recompute liquidity, due or free-to-spend: the Sheet calculates those (cos_*)',()=>{const d=fixture();d.Schedule[1][3]=10;expect(activeSnapshot(d,new Date('2026-10-15T10:00:00Z')).kpis).toEqual({confirmedLiquidity:null,billsNext30Days:null,safeDiscretionaryCapacity:null,totalDebt:null,budgetRemaining:null,investments:null});});
 it('a declared paid bill is closed without a bank statement requirement',async()=>{const d=fixture(),mock=clientFor(d),repository=new ActiveRegisterRepository(mock.client);await repository.updateInputFields('Bills','minimum',{Status:'Paid'});const snapshot=await repository.loadActiveSnapshot(new Date('2026-10-15T10:00:00Z'));expect(snapshot.bills[0].status).toBe('Paid');expect(d.Schedule[1][4]).toBe('paid');expect(d.Schedule[1][14]).toBe('verified_source');});
 it('writes only active input cells and verifies appended stable IDs',async()=>{const d=fixture(),mock=clientFor(d),repository=new ActiveRegisterRepository(mock.client),service=new CommandCenterService(repository);const t=await service.createTransaction({'Effective Date':'2026-10-15',Transaction:'Debt repayment',Type:'Debt Payment',Status:'Confirmed',Amount:20,Currency:'EUR',Account:'Checking',Source:'Command Center','Original Input':'Structured form',Notes:'reported by owner'});expect(t.Type).toBe('Debt Payment');expect(d.Transactions[1][9]).toBe('Alex');for(const call of mock.batchUpdate.mock.calls){expect(call[0].spreadsheetId).toBe(ACTIVE_REGISTER_ID);expect(call[0].requestBody.data.some((item:{range:string})=>/!([KLXY])\d+$/.test(item.range))).toBe(false);}expect(mock.batchGet.mock.calls.every(c=>c[0].spreadsheetId===ACTIVE_REGISTER_ID)).toBe(true);});
 it('does not read legacy tables or resurrect a removed bill',async()=>{const d=fixture();d.Schedule=[d.Schedule[0]];const {client}=clientFor(d),repo=new ActiveRegisterRepository(client);expect(await repo.readTable('Bills')).toEqual([]);expect(await repo.readTable('Investments')).toEqual([]);expect(await repo.findByRecordId('Bills','bill-example-mobile-2026-10-07')).toBeNull();const goal=await repo.appendInputRow('Financial Goals',{Goal:'test',Status:'Active','Target Amount':400});expect(goal.Goal).toBe('test');expect(goal['Target Amount']).toBe(400);expect(d.Cases[1][1]).toBe('Goals');});
});

describe('insurance policy number',()=>{
 it('reads Insurance!A1:AI1000 and maps column AA to the policy reference',async()=>{
  const d=fixture();
  d.Insurance.push(row({0:'pol-1',1:'Test home policy',2:'Test Insurer',4:'Active',26:' TST-12345 '}),row({0:'pol-2',1:'Test car policy',4:'Active'}));
  const {client,batchGet}=clientFor(d),repo=new ActiveRegisterRepository(client);
  const snapshot=await repo.loadActiveSnapshot(new Date('2026-10-15T10:00:00Z'));
  expect(batchGet.mock.calls[0][0].ranges).toContain("'Insurance'!A1:AI1000");
  expect(snapshot.insurancePolicies.find(p=>p.recordId==='pol-1')?.policyReference).toBe('TST-12345');
  expect(snapshot.insurancePolicies.find(p=>p.recordId==='pol-2')?.policyReference).toBeNull();
 });
});

describe('listDebts',()=>{
 const obl=(cells:Record<number,unknown>)=>Object.assign(Array(20).fill(null),cells);
 const clientWith=(values:unknown[][])=>{const get=vi.fn().mockResolvedValue({data:{values}});return {get,client:{spreadsheets:{values:{get}}}as unknown as sheets_v4.Sheets};};
 it('includes every active or closing debt without bank-specific exclusions and reads Obligations!A1:T90',async()=>{
  const {listDebts}=await import('./repository');
  const {get,client}=clientWith([
   Array(20).fill('header'),
   obl({0:'d1',1:'Test loan',2:'Active',3:1000,5:50}),
   obl({0:'d2',1:'Test card',2:'Closing',3:null,5:null}),
   obl({0:'d3',1:'Disputed',2:'Active',3:5,19:'Disputed'}),
   obl({0:'d4',1:'Paid off',2:'Paid',3:0}),
   obl({0:'d5',1:'Example Credit Card (Closing)',2:'Active',3:9}),
   obl({0:null,1:'No id',2:'Active',3:9}),
   obl({0:'d6',1:'Reward World Mastercard *0001 (Closing)',2:'Closing',3:1340.64,5:50,19:'resolved'}),
   obl({0:'d7',1:'Padded status card',2:' closing ',3:10,19:'unverified'}),
  ]);
  expect(await listDebts(client)).toEqual([
   {id:'d1',name:'Test loan',currentBalance:1000,monthlyPayment:50},
   {id:'d2',name:'Test card',currentBalance:null,monthlyPayment:null},
   {id:'d5',name:'Example Credit Card (Closing)',currentBalance:9,monthlyPayment:null},
   {id:'d6',name:'Reward World Mastercard *0001 (Closing)',currentBalance:1340.64,monthlyPayment:50},
   {id:'d7',name:'Padded status card',currentBalance:10,monthlyPayment:null},
  ]);
  expect(get).toHaveBeenCalledWith(expect.objectContaining({spreadsheetId:ACTIVE_REGISTER_ID,range:"'Obligations'!A1:T90"}));
 });
 it('in demo mode returns fixtures and never builds a client',async()=>{
  vi.stubEnv('COMMAND_CENTER_DEMO','true');vi.stubEnv('NODE_ENV','test');vi.stubEnv('VERCEL_ENV','');
  try{
   const {listDebts}=await import('./repository');
   const {get,client}=clientWith([]);
   const debts=await listDebts(client);
   expect(debts.length).toBeGreaterThan(0);
   expect(debts.every(d=>d.name.startsWith('Demo'))).toBe(true);
   expect(get).not.toHaveBeenCalled();
  }finally{vi.unstubAllEnvs();}
 });
});

describe('write guard through the repository',()=>{
 const writtenRanges=(mock:ReturnType<typeof clientFor>)=>mock.batchUpdate.mock.calls.flatMap(c=>c[0].requestBody.data.map((i:{range:string})=>i.range));
 const tx=(extra:Record<string,unknown>={})=>({'Effective Date':'2026-10-15',Transaction:'Coffee',Type:'Expense',Status:'Confirmed',Amount:3,Currency:'EUR',Account:'Checking',...extra});

 it('an account edit writes only D, E, L, M, N and leaves K, X, Y, F and the evidence columns alone',async()=>{
  const d=fixture(),mock=clientFor(d),repo=new ActiveRegisterRepository(mock.client);
  const before=[...d.Accounts[1]];
  const saved=await repo.updateInputFields('Accounts','account',{Status:'Active','Snapshot Balance':250,'Snapshot As Of':'2026-10-16',Notes:'checked'});
  expect(writtenRanges(mock).every(r=>/^'Accounts'!(D|E|L|M|N)2$/.test(r))).toBe(true);
  expect(d.Accounts[1][3]).toBe(250);expect(d.Accounts[1][4]).toBe(46311);expect(d.Accounts[1][13]).toBe('checked');
  for(const col of [5,10,14,15,23,24])expect(d.Accounts[1][col]).toBe(before[col]);
  expect(saved['Snapshot Balance']).toBe(250);
 });

 it('refuses a transaction the spec does not allow, and writes nothing',async()=>{
  const bad:[string,Record<string,unknown>,RegExp][]=[
   ['Reimbursement type',tx({Type:'Reimbursement'}),/Unknown transaction type/],
   ['zero amount',tx({Amount:0}),/greater than 0/],
   ['destination without a transfer',tx({'Destination Account':'Checking'}),/only for transfers/],
   ['text date',tx({'Effective Date':'15/10/2026'}),/real date/],
   ['unknown status',tx({Status:'Paid'}),/Unknown transaction status/],
  ];
  for(const [name,fields,message] of bad){
   const d=fixture(),mock=clientFor(d),repo=new ActiveRegisterRepository(mock.client);
   await expect(repo.appendInputRow('Transactions',fields as never),name).rejects.toThrow(message);
   expect(mock.batchUpdate,name).not.toHaveBeenCalled();
  }
 });

 it('writes a new transaction into the first empty row with the date as a serial number',async()=>{
  const d=fixture(),mock=clientFor(d),repo=new ActiveRegisterRepository(mock.client);
  const saved=await repo.appendInputRow('Transactions',tx() as never);
  expect(String(saved['Record ID'])).toMatch(/^youros-/);
  expect(d.Transactions[1][1]).toBe(46310);expect(d.Transactions[1][5]).toBe(3);
  expect(writtenRanges(mock).some(r=>/!(K|L|X|Y|Z)\d+$/.test(r))).toBe(false);
 });

 it('when another writer takes the row first, re-reads and uses the next one, leaving theirs intact',async()=>{
  const d=fixture(),mock=clientFor(d),repo=new ActiveRegisterRepository(mock.client);
  const get=mock.client.spreadsheets.values.get as unknown as ReturnType<typeof vi.fn>;
  const real=get.getMockImplementation() as (args:{range:string})=>Promise<{data:{values:unknown[]}}>;let raced=false;
  get.mockImplementation(async(args:{range:string})=>{const res=await real(args);if(!raced&&args.range==="'Transactions'!A:A"){raced=true;d.Transactions[1]=row({0:'tx-assistant-1',1:46300});}return res;});
  await repo.appendInputRow('Transactions',tx() as never);
  expect(d.Transactions[1][0]).toBe('tx-assistant-1');expect(d.Transactions[1][1]).toBe(46300);
  expect(String(d.Transactions[2][0])).toMatch(/^youros-/);
 });

 it('fails loudly, and overwrites nothing, when the row is taken twice',async()=>{
  const d=fixture(),mock=clientFor(d),repo=new ActiveRegisterRepository(mock.client);
  const get=mock.client.spreadsheets.values.get as unknown as ReturnType<typeof vi.fn>;
  const real=get.getMockImplementation() as (args:{range:string})=>Promise<{data:{values:unknown[]}}>;
  get.mockImplementation(async(args:{range:string})=>{const res=await real(args);if(args.range==="'Transactions'!A:A")d.Transactions[res.data.values.length]=row({0:'tx-assistant-'+res.data.values.length});return res;});
  await expect(repo.appendInputRow('Transactions',tx() as never)).rejects.toThrow(/taken by another writer/);
  expect(mock.batchUpdate).not.toHaveBeenCalled();
 });

 it('refuses to change the Schedule amount of an existing row',async()=>{
  const d=fixture(),mock=clientFor(d),repo=new ActiveRegisterRepository(mock.client);
  await expect(repo.updateInputFields('Bills','minimum',{Status:'Paid',Amount:99})).rejects.toThrow(/column D/);
  expect(d.Schedule[1][4]).toBe('open');expect(mock.batchUpdate).not.toHaveBeenCalled();
 });

 it('a tick changes only status, payment date and note on Schedule',async()=>{
  const d=fixture(),mock=clientFor(d),repo=new ActiveRegisterRepository(mock.client);
  await repo.updateInputFields('Bills','minimum',{Status:'Paid',Notes:'paid by owner'});
  expect(writtenRanges(mock).every(r=>/^'Schedule'!(E|G|K)2$/.test(r))).toBe(true);
 });

 it('refuses every write when a column was inserted in the tab',async()=>{
  const d=fixture(),mock=clientFor(d),repo=new ActiveRegisterRepository(mock.client);
  d.Transactions[0].splice(3,0,'Inserted');
  await expect(repo.appendInputRow('Transactions',tx() as never)).rejects.toThrow(/header row does not match/);
  expect(mock.batchUpdate).not.toHaveBeenCalled();
 });
});
