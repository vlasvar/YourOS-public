"use client";
import { incomeCycleName } from "@/lib/year2027";
import { useMemo, useState } from "react";
import Link from "next/link";
import { BudgetCashflowChart } from "./cashflow-chart";
import { ArrowLeft, ChevronDown, CalendarRange, TrendingUp, Info, ShieldAlert } from "lucide-react";
import type { AnnualOutlook } from "@/lib/finance/year-outlook";
import { fix, projectYear, resolveScenario, yearFlows, yearTotals } from "@/lib/finance/year-projection";
import { euroFormat } from "@/lib/locale";

const eur=(v:number)=>euroFormat({minimumFractionDigits:0,maximumFractionDigits:2}).format(v);
const monthlyDays=["January","February","March","April","May","June","July","August","September","October","November","December"];

export function YearView({data}:{data:AnnualOutlook}){
  const [mobile,setMobile]=useState(String(data.utilityEstimates.mobile));
  const [electricity,setElectricity]=useState(String(data.utilityEstimates.electricity));
  const [water,setWater]=useState(String(data.utilityEstimates.water));
  const [landline,setLandline]=useState(String(data.utilityEstimates.landline));
  const [propertyAmount,setPropertyAmount]=useState(String(data.propertyTaxEstimate.annual));
  const [propertyCount,setPropertyCount]=useState(String(data.propertyTaxEstimate.installments));
  const [propertyStart,setPropertyStart]=useState(String(data.propertyTaxEstimate.startMonth));
  const [tax,setTax]=useState(false);
  const [bonusEnabled,setBonusEnabled]=useState(true);
  const [bonusAmount,setBonusAmount]=useState("3000");
  const [target,setTarget]=useState("650");
  const scenario=resolveScenario(data,{mobile,electricity,water,landline,propertyAmount,propertyCount,propertyStart,tax,bonusEnabled,bonusAmount,target});
  const {monthlyMobile,monthlyElectricity,monthlyLandline,quarterlyWater,yearlyEnfia,installments,firstInstallment,plannedBonus,monthlyTarget}=scenario;
  const projection=useMemo(()=>projectYear(data,scenario),[data,monthlyMobile,monthlyElectricity,monthlyLandline,quarterlyWater,firstInstallment,installments,yearlyEnfia,tax,monthlyTarget,bonusEnabled,plannedBonus]);// eslint-disable-line react-hooks/exhaustive-deps
  const totals=useMemo(()=>yearTotals(projection,monthlyTarget),[projection,monthlyTarget]);
  const flows=yearFlows(projection,monthlyTarget);
  const taxMonths=projection.filter(p=>p.enfia>0).length;
  const baseAnnualIncome=fix(data.monthlyIncome*12);
  const extrasAnnual=fix(totals.income-baseAnnualIncome);
  return <div className="mx-auto max-w-5xl space-y-5 pb-20 text-slate-900 sm:space-y-7">
    <div className="flex flex-wrap items-center justify-between gap-3 px-1">
      <div>
        <Link href="/" className="inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-indigo-700 hover:underline"><ArrowLeft size={15}/> Today</Link>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Budget 2027</h1>
        <p className="mt-2 text-sm text-slate-500">12 pay cycles · from payday to payday · based on today&apos;s figures</p>
      </div>
      <div className="flex items-center gap-2 rounded-2xl border border-indigo-100 bg-white/85 p-3 text-xs font-medium text-indigo-800"><CalendarRange size={17}/> Projection, not a new debt</div>
    </div>
    <section className="overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-900 via-[#243c6d] to-[#4b4daa] p-6 text-white shadow-xl shadow-indigo-950/15 sm:p-9">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">Indicative personal margin · 2027</div>
      <div className="mt-4 font-mono text-[clamp(2.6rem,7vw,4.8rem)] font-semibold leading-none tracking-tighter">{eur(totals.spending)}</div>
      <p className="mt-3 text-sm text-indigo-100">In total after the known obligations, the bill estimates, the recurring premiums and the property tax scenario.</p>
      <div className="mt-7 grid grid-cols-2 gap-3 border-t border-white/20 pt-5">
        <div><div className="text-xs text-indigo-200">Total income</div><div className="mt-1 font-mono text-xl font-bold">{eur(totals.income)}</div></div>
        <div><div className="text-xs text-indigo-200">Obligations, bills and taxes</div><div className="mt-1 font-mono text-xl font-bold">{eur(totals.fixed)}</div></div>
      </div>
    </section>
    <section className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-sm sm:p-7">
      <h2 className="text-lg font-bold">Where the money comes from</h2>
      <p className="mt-1 text-sm text-slate-500">The regular income and extra receipts we have placed in the right pay cycle.</p>
      <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 sm:gap-4 sm:p-5">
        <div><p className="text-[11px] text-slate-500">Salary · 12×</p><p className="mt-1 font-mono text-sm font-bold text-slate-900 sm:text-lg">{eur(data.salary*12)}</p></div>
        <div><p className="text-[11px] text-slate-500">Secondary income · 12×</p><p className="mt-1 font-mono text-sm font-bold text-slate-900 sm:text-lg">{eur(data.receipt27*12)}</p></div>
        <div><p className="text-[11px] text-slate-500">Car allowance · 12×</p><p className="mt-1 font-mono text-sm font-bold text-slate-900 sm:text-lg">{eur(data.allowance*12)}</p></div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-indigo-50 px-4 py-3">
        <span className="text-xs font-semibold text-indigo-700">Extra annual receipts (estimate)</span>
        <strong className="font-mono text-lg text-indigo-900">{eur(extrasAnnual)}</strong>
      </div>
      <div className="mt-3 divide-y divide-slate-100">
        {data.incomeEvents.map(item=><div key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
          <div>
            <p className="font-semibold text-slate-800">{item.name}</p>
            <p className="mt-0.5 text-xs text-slate-500">{item.date.slice(8,10)}/{item.date.slice(5,7)} · cycle {incomeCycleName(item.date)} · {item.kind==="performance"?"Bonus by assumption":"Statutory allowance"}</p>
          </div>
          <span className="font-mono font-bold text-emerald-700">{eur(item.kind==="performance"?(bonusEnabled?plannedBonus:0):item.amount)}</span>
        </div>)}
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">Bonus amounts are approximations of net pay based on the known monthly salary, not a payroll settlement. The bonus is not guaranteed income.</p>
    </section>
    <section className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-sm sm:p-7">
      <div className="flex items-center gap-3"><TrendingUp className="text-indigo-600"/><div><h2 className="text-lg font-bold">See different scenarios</h2><p className="text-xs text-slate-500">Changes here don&apos;t affect real payments or the Sheet.</p></div></div>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">Estimated bills</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-4">
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Electricity · €/month
          <input inputMode="decimal" type="number" min="0" step="5" value={electricity} onChange={e=>setElectricity(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-300"/>
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Mobile · €/month
          <input inputMode="decimal" type="number" min="0" step="5" value={mobile} onChange={e=>setMobile(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-300"/>
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Landline · €/month
          <input inputMode="decimal" type="number" min="0" step="1" value={landline} onChange={e=>setLandline(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-300"/>
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Water · €/quarter
          <input inputMode="decimal" type="number" min="0" step="5" value={water} onChange={e=>setWater(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-300"/>
        </label>
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-400">The amounts come from your payments. Water appears in the February, May, August and November cycles.</p>
      <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-slate-500">Property tax · your own scenario</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Yearly property tax · €
          <input inputMode="decimal" type="number" min="0" step="10" value={propertyAmount} onChange={e=>setPropertyAmount(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-300"/>
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Number of instalments
          <select value={propertyCount} onChange={e=>setPropertyCount(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-300">
            <option value="8">8 instalments (scenario)</option><option value="12">12 instalments (standard)</option>
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600">First cycle month
          <select value={propertyStart} onChange={e=>setPropertyStart(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-300">
            <option value="2">February</option><option value="3">March</option><option value="4">April</option>
          </select>
        </label>
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-400">In the current scenario: {taxMonths} instalments within {data.year}, about {eur(yearlyEnfia/installments)} each. This is planning, not an official tax authority date.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Goal personal spending · €/month
          <input inputMode="decimal" type="number" min="0" step="25" value={target} onChange={e=>setTarget(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-300"/>
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <span className="text-xs font-semibold leading-5 text-slate-700">Possible extra tax instalment {eur(data.potentialTax114)} from March (separate from property tax)</span>
          <input type="checkbox" checked={tax} onChange={e=>setTax(e.target.checked)} className="size-5 accent-indigo-600"/>
        </label>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Annual bonus · planning amount €
          <input inputMode="decimal" type="number" min="0" step="100" value={bonusAmount} onChange={e=>setBonusAmount(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-300"/>
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <span className="text-xs font-semibold leading-5 text-slate-700">Count the bonus in the annual scenario</span>
          <input type="checkbox" checked={bonusEnabled} onChange={e=>setBonusEnabled(e.target.checked)} className="size-5 accent-indigo-600"/>
        </label>
      </div>
      {monthlyTarget!==null?<p className="mt-4 rounded-xl bg-indigo-50 p-3 text-sm text-indigo-800">If you keep personal spending of {eur(monthlyTarget)} every month, the theoretical annual margin after them is <strong>{eur(totals.leftover??0)}</strong>. This is not a bank balance or automatic savings.</p>:null}
    </section>
    <section className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-sm sm:p-7">
      <h2 className="text-lg font-bold">Month by month</h2>
      <p className="mt-1 text-sm text-slate-500">At a glance you see when the year is tightest.</p>
      <BudgetCashflowChart rows={flows}/>
      <div className="mt-6 divide-y divide-slate-100">
        {projection.map(p=><details key={p.month} className="group py-0">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-slate-100 text-xs font-bold text-slate-600">{String(p.month).padStart(2,"0")}</span><span><span className="block text-sm font-semibold">{monthlyDays[p.month-1]}</span><span className="text-xs text-slate-400">{p.start.slice(8,10)}/{p.start.slice(5,7)} – {p.end.slice(8,10)}/{p.end.slice(5,7)}</span></span></span>
            <span className="ml-auto font-mono text-sm font-bold tabular-nums sm:text-base">{eur(p.spendable)}</span>
            <ChevronDown size={16} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180"/>
          </summary>
          <div className="ml-12 space-y-2 pb-4 text-sm">
            <div className="flex justify-between text-slate-600"><span>Regular income</span><span>+{eur(p.income)}</span></div>
            {p.extraIncome.map(extra=><div key={extra.id} className="flex justify-between gap-2 font-semibold text-emerald-700"><span>{extra.name}</span><span>+{eur(extra.amount)}</span></div>)}
            <div className="flex justify-between border-t border-slate-100 pt-2 font-bold text-slate-800"><span>Total cycle income</span><span>{eur(p.incomeWithExtras)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Fixed obligations and transport</span><span>−{eur(p.fixed)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Estimated bills</span><span>−{eur(p.monthBills)}</span></div>
            {p.enfia>0?<div className="flex justify-between text-slate-600"><span>Property tax · instalment (scenario)</span><span>−{eur(p.enfia)}</span></div>:null}
            {p.charges.map(c=><div key={c.recordId+c.date} className="flex justify-between gap-4 text-slate-600"><span>{c.name} <span className="text-xs text-slate-400">({c.date.slice(8,10)}/{c.date.slice(5,7)})</span></span><span>−{eur(c.amount)}</span></div>)}
            {p.pendingTax>0?<div className="flex justify-between text-slate-600"><span>Extra tax instalment (scenario)</span><span>−{eur(p.pendingTax)}</span></div>:null}
            {monthlyTarget!==null?<div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-indigo-700"><span>After the personal target</span><span>{eur(p.postLiving??0)}</span></div>:null}
          </div>
        </details>)}
      </div>
    </section>
    <section className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-sm sm:p-7">
      <div className="flex items-center gap-2 text-slate-900"><Info size={19} className="text-indigo-500"/><h2 className="text-base font-bold">What I have calculated</h2></div>
      <div className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
        <p>Salary {eur(data.salary)} / month</p>
        <p>Recurring secondary income {eur(data.receipt27)} / month</p>
        <p>Car allowance {eur(data.allowance)} / month</p>
        <p>Fixed and transport {eur(data.monthlyFixed)} / month, before bills</p>
      </div>
      <details className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-800">Assumptions and exclusions</summary>
        <div className="mt-3 space-y-2">{data.notes.map((n,i)=><p key={i}>• {n}</p>)}<div className="mt-4 flex gap-2 rounded-xl bg-amber-50 p-3 text-amber-900"><ShieldAlert className="mt-0.5 size-4 shrink-0"/><span>The following have no reliable annual amount: {data.unpriced.join(" · ")}. They are not treated as zero.</span></div></div>
      </details>
    </section>
  </div>;
}
