import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, it, vi } from 'vitest';
import type { SheetsClient } from './sheets/client';

it.each([
  ['Sam','Europe/Athens','el-GR','de-DE','EUR','€2,80'],
  ['Maria','America/New_York','en-US','en-US','USD','$2.80'],
])('takes %s from a generated workbook to the daily picture',async(name,zone,locale,numbers,currency,formatted)=>{
  vi.resetModules();
  const id = 'synthetic-personal-sheet-' + name;
  vi.stubEnv('YOUROS_SHEET_ID',id);
  for(const [key,value] of Object.entries({FIRST_NAME:name,OWNER_KEY:name,TIME_ZONE:zone,LOCALE:locale,NUMBER_LOCALE:numbers,CURRENCY:currency}))
    vi.stubEnv('NEXT_PUBLIC_YOUROS_'+key,value);
  try {
    const { ActiveRegisterRepository } = await import('./active-register/repository');
    const { readCos } = await import('./active-register/cos');
    const { cycleFromCos, compileDailyBudget } = await import('./active-register/daily-budget');
    const { formatEuro } = await import('@/components/glass/format');
    expect(formatEuro(2.8)).toBe(formatted);
    const template = JSON.parse(execFileSync(process.execPath,[resolve(__dirname,'../../../scripts/workbook-template.mjs'),name,'2026-12-01','2026-12-11',zone],{encoding:'utf8'}));
    expect(template.properties.title).toBe(name+'OS');
    const tabs: Record<string,(string|number)[][]> = {};
    for(const sheet of template.sheets){
      const grid=sheet.data[0];
      tabs[sheet.properties.title]=Array.from({length:grid.startRow||0},()=>[]);
      for(const row of grid.rowData) tabs[sheet.properties.title].push(row.values.map((c:{userEnteredValue:object})=>Object.values(c.userEnteredValue)[0]));
    }
    const client={spreadsheets:{values:{batchGet:async({spreadsheetId,ranges}:{spreadsheetId:string,ranges:string[]})=>{
      expect(spreadsheetId).toBe(id);
      return {data:{valueRanges:ranges.map(range=>{
        if(range.startsWith('cos_'))return {values:[[tabs.Today.find(r=>r[0]===range)?.[1]]]};
        return {values:tabs[range.split("'")[1]]};
      })}};
    }}}} as unknown as SheetsClient;
    expect((await readCos(client,id)).free).toBeNull();
    const day='2026-12-01';
    const now=new Date(day+'T15:00:00Z');
    const account=Array(24).fill('');
    Object.assign(account,{0:'wallet',1:'Wallet',2:'Cash',3:100,4:day,5:1,10:97.2,23:day});
    tabs.Accounts.push(account);
    tabs.Transactions.push(['coffee',day,'Coffee','Expense','Confirmed',2.8,'Wallet','','Dining',name,'','','','','user_confirmed']);
    tabs.Schedule.push(['bill','Water','2026-12-05',20,'open']);
    tabs.Insurance.push(['policy','Health','Example',name,'Active']);
    for(const [key,value] of Object.entries({cos_cash_now:97.2,cos_to_pay:20,cos_holdback:10,cos_free:67.2,cos_per_day:6.72,cos_last_update:day}))
      tabs.Today.find(r=>r[0]===key)![1]=value;
    const snapshot=await new ActiveRegisterRepository(client).loadActiveSnapshot(now);
    expect(snapshot.transactions).toMatchObject([{amount:2.8,currency}]);
    expect(snapshot.insurancePolicies).toHaveLength(1);
    const cos=await readCos(client,id);
    const picture=compileDailyBudget({now,today:day,cycle:cycleFromCos(cos),plan:[],hasNativePlan:false,cos,
      scheduleRows:tabs.Schedule.slice(1),accountRows:tabs.Accounts.slice(1),transactionRows:tabs.Transactions.slice(1)});
    expect(picture).toMatchObject({availableCash:97.2,livingSpent:2.8,daysLeft:10,dueRemaining:20,dailyAllowance:6.72});
  } finally { vi.unstubAllEnvs(); vi.resetModules(); }
});
