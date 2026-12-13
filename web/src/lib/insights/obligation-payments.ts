/**
 * A bank movement that is not day-to-day spending: a payment of a budgeted
 * obligation (insurance, utilities, taxes, loans, instalments, family support)
 * or money moved to one of the owner's own accounts (a transfer or account top-up).
 * Fuel and tolls stay in: they are daily spending even though they are budgeted.
 */
export function isObligationOrOwnTransfer(name: string, category: string, destination: string, type: string): boolean {
  if (type === "Transfer") return true;
  const s = `${name} ${category} ${destination}`.toLowerCase();

  return /insurance|ασφαλ|utilities|electricity|δι[οό]δια|telekom|υδρε|home — water|\btax(es)?\b|mortgage|στεγασ|instalments?|family support|οικογενειακ|other-bank outflows|internal transfers/.test(s);
}
