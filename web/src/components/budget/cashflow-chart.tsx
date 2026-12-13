"use client";
import {ComposedChart,Bar,Line,XAxis,YAxis,CartesianGrid,Tooltip,Legend,ReferenceLine,ResponsiveContainer} from "recharts";
import { euroFormat, numberFormat } from "@/lib/locale";
export type BudgetFlow={label:string;income:number;expenses:number;delta:number;actualIncome:number|null;actualExpenses:number|null;actualDelta:number|null};
const euro=(v:number)=>euroFormat({maximumFractionDigits:2}).format(v);
export function BudgetCashflowChart({rows}:{rows:BudgetFlow[]}){
 const hasActual=rows.some(r=>r.actualIncome!==null);
 return <div className="mt-5">
  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-4">
   {[["Income","income"],["Spending","expenses"],["Difference","delta"]].map(([label,key])=><div key={key}>
    <p className="text-xs text-slate-500">{label} · Budget</p>
    <p className="mt-1 font-mono text-sm font-bold sm:text-lg">{euro(rows.reduce((s,r)=>s+r[key as "income"|"expenses"|"delta"],0))}</p>
   </div>)}
  </div>
  <p className="mt-3 text-xs leading-5 text-slate-500">Spending includes the personal target. Difference = income − spending. Actual: only recorded bank transactions, not a full bank reconciliation. Transfers to other banks count once as outflows.</p>
  {!hasActual?<p className="mt-2 text-xs text-indigo-700">There are no actual transactions in the 2027 cycles yet. The comparison will appear as they are recorded.</p>:null}
  <div className="mt-5 overflow-x-auto">
   <div className="h-80 min-w-[720px]" role="img" aria-label="Monthly income, expenses and net difference: Budget and Actual">
    <ResponsiveContainer width="100%" height="100%">
     <ComposedChart data={rows} margin={{top:15,right:20,bottom:10,left:10}}>
      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0"/>
      <XAxis dataKey="label" tick={{fontSize:11}} tickLine={false}/>
      <YAxis tick={{fontSize:11}} tickFormatter={v=>(v<0?"-":"")+"€"+numberFormat({notation:"compact"}).format(Math.abs(v))} width={65}/>
      <Tooltip formatter={(v)=>typeof v==="number"?euro(v):"—"}/>
      <Legend wrapperStyle={{fontSize:12,paddingTop:12}}/>
      <ReferenceLine y={0} stroke="#94a3b8"/>
      <Bar dataKey="income" name="Income · Budget" fill="#a7f3d0" radius={[3,3,0,0]}/>
      <Bar dataKey="expenses" name="Spending · Budget" fill="#fecdd3" radius={[3,3,0,0]}/>
      {hasActual?<Bar dataKey="actualIncome" name="Income · Actual" fill="#059669" radius={[3,3,0,0]}/>:null}
      {hasActual?<Bar dataKey="actualExpenses" name="Spending · Actual" fill="#e11d48" radius={[3,3,0,0]}/>:null}
      <Line type="linear" dataKey="delta" name="Difference · Budget" stroke="#6366f1" strokeWidth={3} dot={{r:3}} connectNulls={false}/>
      {hasActual?<Line type="linear" dataKey="actualDelta" name="Difference · Actual" stroke="#0f172a" strokeWidth={3} strokeDasharray="6 4" dot={{r:4}} connectNulls={false}/>:null}
     </ComposedChart>
    </ResponsiveContainer>
   </div>
  </div>
  <details className="mt-4 text-xs"><summary className="cursor-pointer font-semibold text-indigo-700">Exact amounts · Budget vs Actual</summary>
   <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[650px] text-right"><caption className="sr-only">Budgeted and recorded amounts per pay cycle</caption>
    <thead><tr>{["Cycle","Income B","Spending B","Difference B","Income A","Spending A","Difference A"].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead>
    <tbody>{rows.map(r=><tr key={r.label} className="border-t border-slate-100"><th className="p-2">{r.label}</th>{[r.income,r.expenses,r.delta,r.actualIncome,r.actualExpenses,r.actualDelta].map((v,i)=><td key={i} className="p-2 font-mono">{v===null?"—":euro(v)}</td>)}</tr>)}</tbody>
   </table></div>
  </details>
 </div>;
}
