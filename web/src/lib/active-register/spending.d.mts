export type SpendingCategory={category:string;cents:number};
export function spendingByCategory(transactions:unknown[],today:string,mode?:string):{positive:SpendingCategory[];rows:SpendingCategory[];totalCents:number;creditCents:number;netCents:number;count:number;first:string|null;last:string|null};
