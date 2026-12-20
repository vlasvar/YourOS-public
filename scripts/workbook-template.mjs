import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const contract = JSON.parse(readFileSync(new URL('../templates/workbook-contract.json', import.meta.url), 'utf8'));
const epoch = Date.UTC(1899, 11, 30);
const serial = iso => (Date.parse(iso + 'T00:00:00Z') - epoch) / 86400000;
const validDay = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') && new Date(iso + 'T00:00:00Z').toISOString().slice(0, 10) === iso;
const cell = value => ({ userEnteredValue: typeof value === 'number' ? { numberValue: value } : { stringValue: String(value) } });

/** A Sheets spreadsheets.create body. It performs no network calls and contains no credentials. */
export function workbookTemplate({ name, cycleStart, nextPayday, timeZone = 'UTC' }) {
  if (!name?.trim()) throw new Error('First name is required');
  if (!validDay(cycleStart) || !validDay(nextPayday) || cycleStart >= nextPayday) throw new Error('Supply real cycle dates with next payday after cycle start');
  new Intl.DateTimeFormat('en-GB', { timeZone });
  const values = [serial(cycleStart), serial(nextPayday) - 1, serial(nextPayday), 'UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'youros-1', '', 'Ask your assistant to establish balances and obligations.'];
  // cos_cash_now is TOTAL available cash across included accounts, not a particular bank.
  const names = ['cos_cycle_start','cos_cycle_end','cos_next_payday','cos_cash_now','cos_to_pay','cos_free','cos_per_day','cos_holdback','cos_revision','cos_last_update','cos_last_note'];
  const sheets = [
    { properties: { sheetId: 1, title: 'Today', gridProperties: { rowCount: 100, columnCount: 27 } }, data: [{ rowData: values.map((value, i) => ({ values: [cell(names[i]), { ...cell(value), ...(i < 3 ? { userEnteredFormat: { numberFormat: { type: "DATE", pattern: "yyyy-mm-dd" } } } : {}) }] })) }] },
    { properties: { sheetId: 2, title: 'Setup', gridProperties: { rowCount: 100, columnCount: 10, frozenRowCount: 1 } }, data: [{ rowData: [['Field', 'Value'], ['Display name', name.trim()], ['Base currency', ''], ['Owner key', name.trim()]].map(r => ({ values: r.map(cell) })) }] },
  ];
  let id = 3;
  for (const [title, tab] of Object.entries(contract.tabs)) {
    sheets.push({ properties: { sheetId: id++, title, gridProperties: { rowCount: title === 'Portfolio_Log' ? 5000 : 2000, columnCount: 52, frozenRowCount: tab.headerRow } }, data: [{ startRow: tab.headerRow - 1, rowData: [{ values: tab.headers.map(cell) }] }] });
  }
  return { properties: { title: `${name.trim()}OS`, locale: 'en_US', timeZone }, sheets, namedRanges: names.map((name, i) => ({ name, range: { sheetId: 1, startRowIndex: i, endRowIndex: i + 1, startColumnIndex: 1, endColumnIndex: 2 } })) };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [name, cycleStart, nextPayday, timeZone] = process.argv.slice(2);
  console.log(JSON.stringify(workbookTemplate({ name, cycleStart, nextPayday, timeZone }), null, 2));
}
