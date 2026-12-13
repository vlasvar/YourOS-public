// Recorded owner cash flow only; missing/future observations stay null.
export function recordedBudgetActuals(rows, start, end, today) {
 if (start > today) return null;
 const relevant=rows.filter(r=>r.scope===(process.env.NEXT_PUBLIC_YOUROS_OWNER_KEY || process.env.NEXT_PUBLIC_YOUROS_FIRST_NAME || 'Owner')&&r.status==='Confirmed'&&r.date>=start&&r.date<=end&&r.date<=today);
 const dated=relevant.filter(r=>r.type!=="Transfer");
 if (!dated.length) return null;
 let income=0,expenses=0;
 for(const r of dated){
  if(typeof r.amount!=='number'||!Number.isFinite(r.amount)||r.amount<0)return null;
  if(r.type==='Income'||r.type==='Refund'||r.type==='Reimbursement'){
   income+=r.amount;
  }else if(['Expense','Debt Payment'].includes(r.type))expenses+=r.amount;
 }
 const round=x=>Math.round(x*100)/100;
 return {income:round(income),expenses:round(expenses),delta:round(income-expenses)};
}
