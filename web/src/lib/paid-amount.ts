/** A paid amount the user typed, or null when none was given. Throws on a bad value. */
export function parsePaidAmount(input: unknown): number | null {
  if(input===undefined||input===null||input==="")return null;
  const value=typeof input==="number"?input:Number(String(input).trim().replace(",","."));
  if(!Number.isFinite(value)||value<=0)throw new Error("Enter the amount you paid (greater than 0).");
  return Math.round(value*100)/100;
}
