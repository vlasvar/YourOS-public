export type CashflowRecord={date:string;type:string;status:string;amount:number|null;account:string;destination:string;scope:string};
export function recordedBudgetActuals(rows:CashflowRecord[],start:string,end:string,today:string):{income:number;expenses:number;delta:number}|null;
