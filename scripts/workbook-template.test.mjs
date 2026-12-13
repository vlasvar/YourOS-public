import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workbookTemplate } from './workbook-template.mjs';

test('creates two independent empty workbooks with a real leap-year cycle and no invented balances', () => {
  for (const name of ['Alex', 'Maria']) {
    const book = workbookTemplate({ name, cycleStart: '2028-02-01', nextPayday: '2028-03-01' });
    assert.equal(book.properties.title, `${name}OS`);
    const cells = book.sheets[0].data[0].rowData;
    assert.equal(cells[1].values[1].userEnteredValue.numberValue, (Date.parse('2028-02-29') - Date.UTC(1899,11,30)) / 86400000);
    assert.equal(cells[3].values[1].userEnteredValue.stringValue, 'UNKNOWN');
    assert.equal(book.namedRanges.length, 11);
    assert.equal(new Set(book.sheets.map(s => s.properties.sheetId)).size, book.sheets.length);
    assert.ok(book.sheets.some(s => s.properties.title === 'Document_Index'));
  }
});
test('refuses invalid dates, reversed cycles and missing names', () => {
  for (const input of [{ name: '', cycleStart: '2026-01-01', nextPayday: '2026-02-01' }, { name:'Alex',cycleStart:'2026-02-30',nextPayday:'2026-03-01' }, {name:'Alex',cycleStart:'2026-03-01',nextPayday:'2026-02-01'}]) assert.throws(() => workbookTemplate(input));
});
