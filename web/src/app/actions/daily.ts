"use server";
import { currencySymbol } from "@/lib/locale";
import { profile } from "@/lib/profile";

import { revalidatePath } from "next/cache";
import { requireAllowedSession } from "@/auth";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";
import { ActiveRegisterRepository } from "@/lib/active-register/repository";
import { createPaymentLock } from "@/lib/integrations/payment-lock";
import { createSheetsClient } from "@/lib/sheets/client";
import { writeCells } from "@/lib/sheets/write-guard";
import { cellMoney } from "@/lib/active-register/daily-budget";
import { parsePaidAmount } from "@/lib/paid-amount";

export type DailyActionResult={ok:boolean;message:string};
type Entry = string | number | null | undefined;
function athensToday() {
  return new Intl.DateTimeFormat("en-CA", {timeZone:profile.timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
}

const fmt=(n:number)=>n.toFixed(2).replace(".",",");

async function closeScheduleBill(client: ReturnType<typeof createSheetsClient>, id: string, paid: number | null = null){
  const repo=new ActiveRegisterRepository(client);
  const before=await repo.findByRecordId("Bills",id);
  if(!before)throw new Error("The payment was not found.");
  const current=String(before.Status??"").toLowerCase();
  if(current==="paid")return;
  if(current==="cancelled"||current==="expected income")throw new Error("The line is not an active payment.");
  const note=String(before.Notes??"");
  const planned=typeof before.Amount==="number"?before.Amount:null;
  const changed=paid!==null&&paid!==planned;
  // Status and note only. The Schedule amount stays as the assistant wrote it (v3 §3, §4).
  await repo.updateInputFields("Bills",id,{
    Status:"Paid",
    Notes:note+(note?"\n":"")+"Εξοφλήθηκε: δήλωση χρήστη στο Daily Money στις "+athensToday()
      +(changed?" με ποσό "+fmt(paid)+` ${currencySymbol} (προϋπ. `+(planned===null?"άγνωστο":fmt(planned)+` ${currencySymbol}`)+")":"")
      +". Εκκρεμεί μόνο η αυτόματη αντιστοίχιση τραπεζικής κίνησης."
  });
  const updated=await new ActiveRegisterRepository(client).findByRecordId("Bills",id);
  if(String(updated?.Status??"").toLowerCase()!=="paid")throw new Error("The entry was not confirmed.");
}

// Demo mode: remember acknowledgements in memory only. No Sheets, no Redis, no auth.
const demoAcknowledged=new Set<string>();

/**
 * Tick a Budget line (or the Schedule bill it links to) as paid/received.
 * `paidAmount` is what the user actually paid; it defaults to the planned amount. It is written to
 * Budget N (actual_paid_eur) with the status (G) and a note (J). The planned amount (E) and the
 * Schedule amount are never rewritten, and no Transactions row is created (v3 §4).
 */
export async function acknowledgeDailyItem(budgetId:string,paidAmount?:number|string|null):Promise<DailyActionResult>{
  let paid:number|null;
  try{paid=parsePaidAmount(paidAmount);}catch(e){return {ok:false,message:(e as Error).message};}
  if(isCommandCenterDemo()){
    if(!/^[-a-z0-9]{3,80}$/i.test(budgetId))return {ok:false,message:"Invalid record"};
    demoAcknowledged.add(budgetId);
    revalidatePath("/");revalidatePath("/bills");revalidatePath("/finance");revalidatePath("/obligations");revalidatePath("/browse/attention");
    return {ok:true,message:"Paid ✓"};
  }
  try {
    await requireAllowedSession();
    if(!/^[-a-z0-9]{3,80}$/i.test(budgetId))throw new Error("Invalid record");
    return await createPaymentLock().withBillLock("daily-"+budgetId,async()=>{
      const client=createSheetsClient();
      const range=await client.spreadsheets.values.get({
        spreadsheetId:ACTIVE_REGISTER_ID,range:"'Budget'!A4:N600",valueRenderOption:"UNFORMATTED_VALUE"
      });
      const rows=(range.data.values??[]) as Entry[][];
      const index=rows.findIndex(r=>r[0]===budgetId);
      if(index<1){
        await closeScheduleBill(client,budgetId);
        revalidatePath("/");revalidatePath("/bills");revalidatePath("/finance");revalidatePath("/obligations");revalidatePath("/browse/attention");
        return {ok:true,message:"Paid ✓"};
      }
      const line=rows[index];
      const tier=String(line[2]??"");
      if(!["INCOME","HARD","BILLS","EXCEPTIONAL"].includes(tier))
        throw new Error("This line is not a payment or a receipt.");
      const next=tier==="INCOME"?"Received":"Paid";
      const relation=String(line[10]??"");
      const rowNumber=index+4;
      // E may hold text such as "495,98"; read it like every other amount.
      const planned=cellMoney(line[4]);
      // The actual amount defaults to the planned one. It goes to Budget N (actual_paid_eur) with the
      // status in G and a note in J. E (planned) and the Schedule amount are never rewritten, and no
      // Transactions row is created: the bank alert or statement creates it (v3 §4).
      const actual=paid??planned;
      const changed=paid!==null&&paid!==planned;
      if(relation && tier!=="INCOME")await closeScheduleBill(client,relation,paid);
      const alreadyRecorded=String(line[6]??"")===next&&(actual===null||cellMoney(line[13])===actual);
      if(!alreadyRecorded){
        const date=athensToday();
        const note=String(line[9]??"");
        const stamp=next==="Paid"?"Εξοφλήθηκε":"Εισπράχθηκε";
        const amountNote=changed?" ποσό "+fmt(paid as number)+` ${currencySymbol} (προϋπ. `+(planned===null?"άγνωστο":fmt(planned)+` ${currencySymbol}`)+")":"";
        await writeCells(client,ACTIVE_REGISTER_ID,{tab:"Budget",kind:"update",cells:[
          {row:rowNumber,col:6,value:next},
          {row:rowNumber,col:9,value:note+(note?" | ":"")+stamp+" με δήλωση χρήστη "+date+amountNote},
          ...(actual!==null?[{row:rowNumber,col:13,value:actual}]:[]),
        ]});
        const readback=await client.spreadsheets.values.get({spreadsheetId:ACTIVE_REGISTER_ID,range:"'Budget'!G"+rowNumber+":N"+rowNumber,valueRenderOption:"UNFORMATTED_VALUE"});
        const back=readback.data.values?.[0]??[];
        if(back[0]!==next)throw new Error("The update was not saved.");
        if(actual!==null&&cellMoney(back[7] as never)!==actual)throw new Error("The amount was not saved.");
      }
      revalidatePath("/");
      revalidatePath("/bills");
      revalidatePath("/finance");
      revalidatePath("/obligations");
      revalidatePath("/browse/attention");
      return {ok:true,message:tier==="INCOME"?"The receipt was recorded.":"Paid ✓"};
    });
  }catch(e){
    return {ok:false,message:e instanceof Error?e.message:"The change was not saved."};
  }
}
