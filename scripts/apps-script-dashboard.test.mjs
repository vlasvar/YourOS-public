import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { workbookTemplate } from './workbook-template.mjs';

const codeGs = readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8');
const dashboardHtml = readFileSync(new URL('../apps-script/Dashboard.html', import.meta.url), 'utf8');

function mockSpreadsheet(template, mutations = () => {}) {
  const tabs = new Map();
  for (const sheet of template.sheets) {
    const grid = sheet.data[0];
    const rows = Array.from({ length: grid.startRow || 0 }, () => []);
    for (const row of grid.rowData) {
      rows.push(row.values.map(c => (c.userEnteredValue ? Object.values(c.userEnteredValue)[0] : '')));
    }
    tabs.set(sheet.properties.title, rows);
  }
  mutations(tabs);

  const named = new Map();
  for (const nr of template.namedRanges) {
    const todayRows = tabs.get('Today');
    named.set(nr.name, { getValue: () => todayRows[nr.range.startRowIndex]?.[nr.range.startColumnIndex] ?? '' });
  }

  const ss = {
    getName: () => template.properties.title,
    getSpreadsheetTimeZone: () => template.properties.timeZone || 'UTC',
    getSpreadsheetLocale: () => template.properties.locale || 'en_US',
    getRangeByName: name => named.get(name) || null,
    getSheetByName: title => {
      const rows = tabs.get(title);
      if (!rows) return null;
      return {
        getLastRow: () => rows.length,
        getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0),
        getRange: (startRow, startCol, numRows, numCols) => ({
          getValues: () =>
            Array.from({ length: numRows }, (_, r) =>
              Array.from({ length: numCols }, (_, c) => {
                const v = rows[startRow - 1 + r]?.[startCol - 1 + c];
                return v === undefined ? '' : v;
              }),
            ),
        }),
      };
    },
  };

  let htmlTitle = '';
  const sandbox = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    HtmlService: {
      XFrameOptionsMode: { DEFAULT: 'DEFAULT' },
      createHtmlOutputFromFile: file => ({
        file,
        setTitle(t) { htmlTitle = t; return this; },
        addMetaTag() { return this; },
        setXFrameOptionsMode() { return this; },
      }),
    },
  };

  runInNewContext(codeGs, sandbox);
  return { sandbox, getHtmlTitle: () => htmlTitle };
}

test('Apps Script dashboard handles a brand-new blank workbook without inventing zeros', () => {
  const template = workbookTemplate({ name: 'Alex', cycleStart: '2026-12-01', nextPayday: '2027-01-01', timeZone: 'Europe/Athens' });
  const { sandbox, getHtmlTitle } = mockSpreadsheet(template);

  const output = sandbox.doGet();
  assert.equal(output.file, 'Dashboard');
  assert.equal(getHtmlTitle(), 'AlexOS');

  const health = sandbox.verifyYourOSWorkbook();
  assert.equal(health.ok, true);
  assert.deepEqual([...health.missing], []);

  const data = sandbox.getDashboardData();
  assert.equal(data.meta.appName, 'AlexOS');
  assert.equal(data.meta.displayName, 'Alex');
  assert.equal(data.meta.isEmpty, true);
  assert.equal(data.today.cashNow, null);
  assert.equal(data.today.toPay, null);
  assert.equal(data.today.free, null);
  assert.equal(data.today.perDay, null);
  assert.equal(data.today.holdback, null);
  assert.equal(data.today.cycleStart, '2026-12-01');
  assert.equal(data.today.cycleEnd, '2026-12-31');
  assert.equal(data.today.nextPayday, '2027-01-01');
});

test('Apps Script dashboard deduplicates linked Budget/Schedule obligations and reads Insurance and Properties', () => {
  const template = workbookTemplate({ name: 'Maria', cycleStart: '2026-12-01', nextPayday: '2026-12-11', timeZone: 'UTC' });
  const { sandbox } = mockSpreadsheet(template, tabs => {
    // Setup currency
    tabs.get('Setup')[2][1] = 'USD';

    // Today arithmetic contract check: 100 - 2.80 = 97.20; due 20; reserve 10 => free 67.20, perDay 6.72
    const today = tabs.get('Today');
    today[3][1] = 97.2;
    today[4][1] = 20;
    today[5][1] = 67.2;
    today[6][1] = 6.72;
    today[7][1] = 10;
    today[9][1] = '2026-12-01 09:00';

    // Account
    const acc = Array(24).fill('');
    Object.assign(acc, { 0: 'acc-1', 1: 'Checking', 2: 'Checking', 3: 100, 4: '2026-12-01', 5: 1, 10: 97.2, 23: '2026-12-01' });
    tabs.get('Accounts').push(acc);

    // Transaction (owner-scoped + another owner ignored)
    tabs.get('Transactions').push(['tx-1', '2026-12-01', 'Coffee', 'Expense', 'Confirmed', 2.8, 'Checking', '', 'Dining', 'Maria']);
    tabs.get('Transactions').push(['tx-2', '2026-12-01', 'Other expense', 'Expense', 'Confirmed', 99, 'Checking', '', 'Other', 'SomeoneElse']);

    // Linked Budget + Schedule row sharing schedule_id = sch-water MUST only be counted once!
    tabs.get('Budget').push(['bud-water', '2026-12', 'BILLS', 'Water bill', 20, '2026-12-05', 'Upcoming', 'Manual', 'Maria', '', 'sch-water', '', '', '']);
    const schLinked = Array(26).fill('');
    Object.assign(schLinked, { 0: 'sch-water', 1: 'Water bill', 2: '2026-12-05', 3: 20, 4: 'open', 13: 'Maria', 22: 1 });
    tabs.get('Schedule').push(schLinked);

    // Independent Schedule row (unlinked) should still be included
    const schExtra = Array(26).fill('');
    Object.assign(schExtra, { 0: 'sch-power', 1: 'Electricity', 2: '2026-12-08', 3: 45, 4: 'open', 13: 'Maria', 22: 1 });
    tabs.get('Schedule').push(schExtra);

    // Insurance policy
    const ins = Array(35).fill('');
    Object.assign(ins, {
      0: 'pol-1', 1: 'Home Cover', 2: 'Demo Insurer', 3: 'Apartment', 4: 'Active', 6: '2026-01-01',
      7: '2027-01-01', 8: '2027-01-01', 10: 300, 23: 'verified_source', 26: 'POL-99',
      27: 'Fire & theft', 28: 'Wear', 29: '$250', 30: 'claims@example.com', 31: 'Annual', 32: 100000,
    });
    tabs.get('Insurance').push(ins);

    // Properties: one owner-budget rental, one third-party rental
    tabs.get('Properties').push(['p-1', 'Owner Flat', '1 Main St', 'Apartment', 'Maria', 'Rented', 'Tenant A', 500, '2026-01-01', '2027-12-31', 500, 'https://example.com/lease.pdf', true, '']);
    tabs.get('Properties').push(['p-2', 'Family Flat', '2 Oak St', 'Apartment', 'Spouse', 'Rented', 'Tenant B', 400, '2026-01-01', '2027-06-30', 400, '', false, '']);
  });

  const data = sandbox.getDashboardData();
  assert.equal(data.meta.currency, 'USD');
  assert.equal(data.meta.isEmpty, false);
  assert.equal(data.today.cashNow, 97.2);
  assert.equal(data.today.free, 67.2);
  assert.equal(data.today.perDay, 6.72);

  // Only Maria's coffee expense counts
  assert.equal(data.spending.cycleSpent, 2.8);
  assert.equal(data.spending.recent.length, 1);

  // Deduplication check: Water bill appears ONCE (20) + Electricity (45) = 65
  assert.equal(data.obligations.openCount, 2);
  assert.equal(data.obligations.openTotal, 65);

  // Insurance check
  assert.equal(data.insurance.activeCount, 1);
  assert.equal(data.insurance.annualTotal, 300);
  assert.equal(data.insurance.rows[0].policyNumber, 'POL-99');
  assert.equal(data.insurance.rows[0].datesVerified, true);

  // Property budget separation check
  assert.equal(data.properties.rentedCount, 2);
  assert.equal(data.properties.ownerMonthlyRent, 500);
  assert.equal(data.properties.otherMonthlyRent, 400);
});

test('Dashboard.html is self-contained with no external CDN script/style dependencies and escapes dynamic content', () => {
  assert.ok(!/<script[^>]+src=/i.test(dashboardHtml), 'Dashboard.html must not depend on external scripts');
  assert.ok(!/<link[^>]+rel=["']stylesheet/i.test(dashboardHtml), 'Dashboard.html must not depend on external stylesheets');
  assert.ok(dashboardHtml.includes('google.script.run'), 'Dashboard.html must invoke google.script.run');
  assert.ok(dashboardHtml.includes('initializeYourOSWorkbook'), 'Dashboard.html must support one-click blank Sheet setup');
  assert.ok(dashboardHtml.includes('function esc('), 'Dashboard.html must escape dynamic Sheet values');
});

test('Code.gs WORKBOOK_TABS stays 100% in sync with templates/workbook-contract.json', () => {
  const contract = JSON.parse(readFileSync(new URL('../templates/workbook-contract.json', import.meta.url), 'utf8'));
  const sandbox = {};
  runInNewContext(codeGs, sandbox);
  const codeTabs = Object.fromEntries(
    Array.from(sandbox.WORKBOOK_TABS).map(t => [t.title, { headerRow: t.headerRow, headers: [...t.headers] }]),
  );
  assert.deepEqual(codeTabs, contract.tabs);
});

test('Code.gs detects a brand-new blank sheets.new workbook, initializes all 14 tabs safely, and refuses to overwrite existing data', () => {
  let title = 'Untitled spreadsheet';
  const tabs = new Map();
  const named = new Map();

  function makeSheet(name) {
    const rows = [];
    const sheet = {
      _name: name,
      _rows: rows,
      setName(next) { tabs.delete(sheet._name); sheet._name = next; tabs.set(next, sheet); return sheet; },
      getLastRow: () => rows.length,
      getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0),
      getMaxColumns: () => 26,
      insertColumnsAfter() {},
      setFrozenRows() {},
      getRange(startRow, startCol, numRows = 1, numCols = 1) {
        return {
          _sheet: sheet, _row: startRow, _col: startCol,
          getValue: () => rows[startRow - 1]?.[startCol - 1] ?? '',
          getValues: () => Array.from({ length: numRows }, (_, r) => Array.from({ length: numCols }, (_, c) => rows[startRow - 1 + r]?.[startCol - 1 + c] ?? '')),
          setValues(vals) {
            for (let r = 0; r < vals.length; r++) {
              while (rows.length < startRow - 1 + r + 1) rows.push([]);
              for (let c = 0; c < vals[r].length; c++) rows[startRow - 1 + r][startCol - 1 + c] = vals[r][c];
            }
          },
          setNumberFormat() {},
        };
      },
    };
    tabs.set(name, sheet);
    return sheet;
  }

  makeSheet('Sheet1');
  const ss = {
    getName: () => title,
    rename: next => { title = next; },
    getSpreadsheetTimeZone: () => 'Europe/Athens',
    getSpreadsheetLocale: () => 'en_GB',
    getSheets: () => [...tabs.values()],
    getSheetByName: name => tabs.get(name) || null,
    insertSheet: name => makeSheet(name),
    setNamedRange: (name, range) => named.set(name, range),
    getRangeByName: name => named.get(name) || null,
  };

  const sandbox = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {} },
  };
  runInNewContext(codeGs, sandbox);

  // 1) Before setup: needsSetup is true, zero warnings, Sheet1 untouched
  const before = sandbox.getDashboardData();
  assert.equal(before.meta.needsSetup, true);
  assert.deepEqual([...before.meta.warnings], []);
  assert.equal(tabs.size, 1);

  // 2) One-click initialize creates all 14 tabs + 11 named ranges and renames spreadsheet
  const after = sandbox.initializeYourOSWorkbook({
    displayName: 'Elena',
    currency: 'EUR',
    cycleStart: '2026-12-01',
    nextPayday: '2027-01-01',
  });
  assert.equal(title, 'ElenaOS');
  assert.equal(tabs.size, 14);
  assert.equal(named.size, 11);
  assert.equal(after.meta.needsSetup, false);
  assert.equal(after.meta.appName, 'ElenaOS');
  assert.equal(after.meta.currency, 'EUR');
  assert.equal(after.today.cashNow, null);
  assert.equal(after.today.cycleStart, '2026-12-01');
  assert.equal(after.today.cycleEnd, '2026-12-31');
  assert.equal(after.today.nextPayday, '2027-01-01');

  // 3) Safety: calling initializeYourOSWorkbook again MUST refuse
  assert.throws(
    () => sandbox.initializeYourOSWorkbook({ displayName: 'Other', currency: 'USD', cycleStart: '2026-12-01', nextPayday: '2027-01-01' }),
    /already contains data or a Today tab/,
  );
  assert.equal(title, 'ElenaOS');
});
