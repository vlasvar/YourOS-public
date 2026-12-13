// Aggregate every recorded expense/refund, independently of the visible transaction list.
export function spendingByCategory(transactions, today, mode='purchases') {
 const totals=new Map(); let count=0,excluded=0,first=null,last=null;
 for(const t of transactions){
  if(t.scope!==(process.env.NEXT_PUBLIC_YOUROS_OWNER_KEY || process.env.NEXT_PUBLIC_YOUROS_FIRST_NAME || 'Owner')||t.status!=='Confirmed'||!(mode==='payments'?['Expense','Refund','Debt Payment']:['Expense','Refund']).includes(t.type))continue;
  if(!t.date||t.date>today||!Number.isFinite(t.amount)||t.amount<0){excluded++;continue;}
  const category=t.type==='Debt Payment'?'Debt repayments':t.category?.trim()||'Uncategorised';
  totals.set(category,(totals.get(category)||0)+Math.round(t.amount*100)*(t.type==='Refund'?-1:1));
  count++;first=!first||t.date<first?t.date:first;last=!last||t.date>last?t.date:last;
 }
 const rows=[...totals].map(([category,cents])=>({category,cents})).filter(r=>r.cents!==0).sort((a,b)=>b.cents-a.cents||a.category.localeCompare(b.category));
 const positive=rows.filter(r=>r.cents>0),credits=rows.filter(r=>r.cents<0),totalCents=positive.reduce((s,r)=>s+r.cents,0),creditCents=-credits.reduce((s,r)=>s+r.cents,0);
 return {rows,positive,credits,totalCents,creditCents,netCents:totalCents-creditCents,count,excluded,first,last};
}
