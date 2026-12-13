export type AnnualCharge = {name:string;amount:number;date:string;recordId:string;basis:string};
export type AnnualIncomeEvent={id:string;name:string;date:string;amount:number;kind:"statutory"|"performance";basis:string};
export type AnnualPeriod = {month:number;label:string;start:string;end:string;income:number;incomeEvents:AnnualIncomeEvent[];fixed:number;charges:AnnualCharge[];baseRoom:number;actual?:{income:number;expenses:number;delta:number}|null};
export type AnnualOutlook = {
  year:2027;updatedAt:string;salary:number;receipt27:number;allowance:number;
  monthlyIncome:number;monthlyFixed:number;monthlyRoom:number;
  utilityEstimates:{electricity:number;mobile:number;landline:number;water:number;waterMonths:number[]};
  propertyTaxEstimate:{annual:number;installments:number;startMonth:number};
  periods:AnnualPeriod[];knownCharges:AnnualCharge[];incomeEvents:AnnualIncomeEvent[];
  unpriced:string[];notes:string[];
  potentialTax114:number;
};
