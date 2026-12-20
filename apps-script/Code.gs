/**
 * YourOS — Zero-DevOps Private Glass Dashboard (Google Apps Script)
 *
 * Container-bound to the owner's private YourOS Google Sheet.
 * Deploy as a Web App with:
 *   - Execute as: Me
 *   - Who has access: Only myself
 *
 * Zero external servers, zero API keys, zero hardcoded Sheet IDs.
 * Read-only: your AI assistant maintains the Sheet; this dashboard reads it.
 */

var COS_NAMES = [
  'cos_cycle_start',
  'cos_cycle_end',
  'cos_next_payday',
  'cos_cash_now',
  'cos_to_pay',
  'cos_free',
  'cos_per_day',
  'cos_holdback',
  'cos_revision',
  'cos_last_update',
  'cos_last_note',
];

function doGet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var setup = readSetup_(ss);
  var title = setup.appName || (ss ? ss.getName() : 'YourOS');
  return HtmlService.createHtmlOutputFromFile('Dashboard')
    .setTitle(title)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('YourOS')
      .addItem('Verify workbook health', 'verifyYourOSWorkbook')
      .addToUi();
  } catch (err) {
    // Ignored outside interactive Sheets UI contexts.
  }
}

function verifyYourOSWorkbook() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var missing = [];
  for (var i = 0; i < COS_NAMES.length; i++) {
    if (!ss.getRangeByName(COS_NAMES[i])) missing.push(COS_NAMES[i]);
  }
  var message = missing.length
    ? 'Missing named ranges on Today: ' + missing.join(', ')
    : 'YourOS workbook is healthy: all 11 Today named ranges are present.';
  try {
    SpreadsheetApp.getUi().alert('YourOS Workbook Check', message, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (err) {
    // Non-UI execution.
  }
  return { ok: missing.length === 0, missing: missing, message: message };
}

/**
 * Main server endpoint invoked via `google.script.run.getDashboardData()`.
 * Reads only the active owner-owned spreadsheet and returns plain JSON.
 */
function getDashboardData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('No active spreadsheet bound to this Apps Script project.');

  var tz = ss.getSpreadsheetTimeZone() || 'UTC';
  var locale = (ss.getSpreadsheetLocale() || 'en_GB').replace('_', '-');
  var todayIso = formatIsoToday_(tz);
  var setup = readSetup_(ss);
  var cosResult = readCos_(ss, tz);
  var cos = cosResult.cos;

  var accounts = readAccounts_(ss, tz, todayIso);
  var transactions = readTransactions_(ss, tz, setup.ownerKey, cos);
  var obligations = readObligationsAndBudget_(ss, tz, cos, setup.ownerKey);
  var debts = readDebts_(ss, tz);
  var insurance = readInsurance_(ss, tz, todayIso);
  var properties = readProperties_(ss, tz, todayIso, setup.ownerKey);
  var goals = readGoals_(ss, tz);
  var portfolio = readPortfolio_(ss, tz);
  var documents = readDocuments_(ss, tz);

  var daysLeft = computeDaysLeft_(todayIso, cos.cycleEnd);
  var hasAnyMoney =
    cos.cashNow !== null ||
    cos.toPay !== null ||
    cos.free !== null ||
    accounts.rows.length > 0 ||
    transactions.recent.length > 0 ||
    obligations.items.length > 0 ||
    insurance.rows.length > 0 ||
    properties.rows.length > 0;

  return {
    meta: {
      appName: setup.appName || ss.getName() || 'YourOS',
      displayName: setup.displayName || inferFirstName_(setup.appName || ss.getName() || 'YourOS'),
      ownerKey: setup.ownerKey || '',
      currency: setup.currency || inferCurrency_(ss) || 'EUR',
      locale: locale,
      timeZone: tz,
      today: todayIso,
      fetchedAt: new Date().toISOString(),
      isEmpty: !hasAnyMoney,
      warnings: cosResult.warnings,
    },
    today: {
      cycleStart: cos.cycleStart,
      cycleEnd: cos.cycleEnd,
      nextPayday: cos.nextPayday,
      cashNow: cos.cashNow,
      toPay: cos.toPay,
      free: cos.free,
      perDay: cos.perDay,
      holdback: cos.holdback,
      revision: cos.revision,
      lastUpdate: cos.lastUpdate,
      lastNote: cos.lastNote,
      daysLeft: daysLeft,
    },
    accounts: accounts,
    spending: transactions,
    obligations: obligations,
    debts: debts,
    insurance: insurance,
    properties: properties,
    goals: goals,
    portfolio: portfolio,
    documents: documents,
  };
}

/* ------------------------------------------------------------------ helpers */

function str_(v) {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

function num_(v) {
  if (typeof v === 'number' && isFinite(v)) return Math.round(v * 100) / 100;
  var s = str_(v);
  if (!s || /^unknown$/i.test(s) || s === '—' || s === '-') return null;
  var cleaned = s.replace(/[€$£¥\s]/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(',', '.');
  } else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  }
  var parsed = Number(cleaned);
  return isFinite(parsed) ? Math.round(parsed * 100) / 100 : null;
}

function bool_(v) {
  if (v === true || v === 1) return true;
  var s = str_(v).toLowerCase();
  return s === '1' || s === 'true' || s === 'yes' || s === 'ναι';
}

function dateIso_(v, tz) {
  if (v === null || v === undefined || v === '') return null;
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) {
    if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
      return Utilities.formatDate(v, tz || 'UTC', 'yyyy-MM-dd');
    }
    return v.toISOString().slice(0, 10);
  }
  if (typeof v === 'number' && isFinite(v) && v > 30000 && v < 90000) {
    var epoch = Date.UTC(1899, 11, 30);
    return new Date(epoch + Math.floor(v) * 86400000).toISOString().slice(0, 10);
  }
  var s = str_(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  var dmy = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2})/.exec(s);
  if (dmy) {
    return dmy[3] + '-' + ('0' + dmy[2]).slice(-2) + '-' + ('0' + dmy[1]).slice(-2);
  }
  return null;
}

function formatIsoToday_(tz) {
  var now = new Date();
  if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
    return Utilities.formatDate(now, tz || 'UTC', 'yyyy-MM-dd');
  }
  return now.toISOString().slice(0, 10);
}

function dayDiff_(fromIso, toIso) {
  if (!fromIso || !toIso) return null;
  var a = Date.parse(fromIso + 'T00:00:00Z');
  var b = Date.parse(toIso + 'T00:00:00Z');
  if (isNaN(a) || isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

function computeDaysLeft_(todayIso, cycleEndIso) {
  if (!cycleEndIso) return null;
  var diff = dayDiff_(todayIso, cycleEndIso);
  if (diff === null) return null;
  return Math.max(1, diff + 1);
}

function safeUrl_(v) {
  var s = str_(v);
  return /^https?:\/\//i.test(s) ? s : null;
}

function readRows_(ss, tabName, startRow) {
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < startRow || lastCol < 1) return [];
  return sheet.getRange(startRow, 1, lastRow - startRow + 1, lastCol).getValues();
}

function inferFirstName_(title) {
  var cleaned = str_(title).replace(/\s*OS$/i, '').replace(/\s*starter$/i, '').trim();
  return cleaned || 'Owner';
}

function inferCurrency_(ss) {
  var locale = str_(ss.getSpreadsheetLocale());
  if (/US$/i.test(locale)) return 'USD';
  if (/GB$/i.test(locale)) return 'GBP';
  return 'EUR';
}

function readSetup_(ss) {
  var out = { displayName: '', appName: '', currency: '', ownerKey: '' };
  var rows = readRows_(ss, 'Setup', 2);
  for (var i = 0; i < rows.length; i++) {
    var key = str_(rows[i][0]).toLowerCase();
    var val = str_(rows[i][1]);
    if (!val) continue;
    if (key.indexOf('display') >= 0 || key === 'name' || key === 'first name') out.displayName = val;
    else if (key.indexOf('app') >= 0 || key.indexOf('title') >= 0) out.appName = val;
    else if (key.indexOf('currency') >= 0) out.currency = val.toUpperCase();
    else if (key.indexOf('owner') >= 0) out.ownerKey = val;
  }
  if (!out.appName && out.displayName) out.appName = out.displayName + 'OS';
  if (!out.ownerKey && out.displayName) out.ownerKey = out.displayName;
  return out;
}

function readCos_(ss, tz) {
  var warnings = [];
  var raw = {};
  for (var i = 0; i < COS_NAMES.length; i++) {
    var name = COS_NAMES[i];
    var range = ss.getRangeByName(name);
    if (!range) {
      warnings.push('Missing named range: ' + name);
      raw[name] = null;
    } else {
      raw[name] = range.getValue();
    }
  }
  return {
    warnings: warnings,
    cos: {
      cycleStart: dateIso_(raw.cos_cycle_start, tz),
      cycleEnd: dateIso_(raw.cos_cycle_end, tz),
      nextPayday: dateIso_(raw.cos_next_payday, tz),
      cashNow: num_(raw.cos_cash_now),
      toPay: num_(raw.cos_to_pay),
      free: num_(raw.cos_free),
      perDay: num_(raw.cos_per_day),
      holdback: num_(raw.cos_holdback),
      revision: str_(raw.cos_revision) || null,
      lastUpdate:
        Object.prototype.toString.call(raw.cos_last_update) === '[object Date]'
          ? dateIso_(raw.cos_last_update, tz)
          : str_(raw.cos_last_update) || null,
      lastNote: str_(raw.cos_last_note) || null,
    },
  };
}

function readAccounts_(ss, tz, todayIso) {
  var rows = readRows_(ss, 'Accounts', 2);
  var out = [];
  var liquidTotal = 0;
  var hasLiquid = false;
  var unknownLiquid = 0;

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str_(r[0]) && !str_(r[1])) continue;
    var name = str_(r[1]) || str_(r[0]);
    var type = str_(r[2]) || 'Account';
    var isCard = /credit|card|κάρτα/i.test(type);
    var includeInLiquidity = bool_(r[5]) && !isCard;
    var balance = num_(r[10]);
    if (balance === null) balance = num_(r[3]);
    var asOf = dateIso_(r[23], tz) || dateIso_(r[4], tz);
    var ageDays = asOf ? Math.max(0, dayDiff_(asOf, todayIso)) : null;

    if (includeInLiquidity) {
      hasLiquid = true;
      if (balance === null) unknownLiquid++;
      else liquidTotal += balance;
    }

    out.push({
      id: str_(r[0]) || 'acc-' + i,
      name: name,
      type: type,
      isCard: isCard,
      includeInLiquidity: includeInLiquidity,
      balance: balance,
      asOf: asOf,
      ageDays: ageDays,
      stale: ageDays === null ? true : ageDays > 7,
      estimate: ageDays === null ? true : ageDays > 3,
      note: str_(r[13]) || null,
    });
  }

  return {
    rows: out,
    liquidTotal: hasLiquid && unknownLiquid === 0 ? Math.round(liquidTotal * 100) / 100 : null,
    unknownLiquid: unknownLiquid,
  };
}

function readTransactions_(ss, tz, ownerKey, cos) {
  var rows = readRows_(ss, 'Transactions', 2);
  var all = [];
  var hasOwnerValues = false;
  for (var i = 0; i < rows.length; i++) {
    if (str_(rows[i][9])) {
      hasOwnerValues = true;
      break;
    }
  }

  for (var j = 0; j < rows.length; j++) {
    var r = rows[j];
    if (!str_(r[0]) && !str_(r[2])) continue;
    var rowOwner = str_(r[9]);
    if (ownerKey && hasOwnerValues && rowOwner && rowOwner.toLowerCase() !== ownerKey.toLowerCase()) {
      continue;
    }
    var date = dateIso_(r[1], tz);
    var type = str_(r[3]) || 'Expense';
    var status = str_(r[4]) || 'Confirmed';
    var amount = num_(r[5]);
    all.push({
      id: str_(r[0]) || 'tx-' + j,
      date: date,
      description: str_(r[2]) || 'Transaction',
      type: type,
      status: status,
      amount: amount,
      account: str_(r[6]) || null,
      destination: str_(r[7]) || null,
      category: str_(r[8]) || 'General',
      evidence: str_(r[16]) || str_(r[14]) || null,
    });
  }

  all.sort(function (a, b) {
    return (b.date || '').localeCompare(a.date || '');
  });

  var cycleStart = cos.cycleStart;
  var cycleEnd = cos.cycleEnd;
  var cycleSpent = 0;
  var cycleCount = 0;
  var byCategory = {};
  var byDay = {};

  for (var k = 0; k < all.length; k++) {
    var tx = all[k];
    var isExpense = /^expense$/i.test(tx.type) || /^έξοδο$/i.test(tx.type);
    var isCancelled = /^cancelled$/i.test(tx.status);
    if (!isExpense || isCancelled || tx.amount === null) continue;

    var inCycle = true;
    if (cycleStart && tx.date && tx.date < cycleStart) inCycle = false;
    if (cycleEnd && tx.date && tx.date > cycleEnd) inCycle = false;

    if (inCycle) {
      cycleSpent += tx.amount;
      cycleCount++;
      byCategory[tx.category] = (byCategory[tx.category] || 0) + tx.amount;
    }
    if (tx.date) {
      byDay[tx.date] = (byDay[tx.date] || 0) + tx.amount;
    }
  }

  var categories = Object.keys(byCategory)
    .map(function (name) {
      return { name: name, total: Math.round(byCategory[name] * 100) / 100 };
    })
    .sort(function (a, b) {
      return b.total - a.total;
    });

  var dailyKeys = Object.keys(byDay).sort().slice(-14);
  var dailySeries = dailyKeys.map(function (d) {
    return { date: d, total: Math.round(byDay[d] * 100) / 100 };
  });

  return {
    cycleSpent: cycleCount > 0 ? Math.round(cycleSpent * 100) / 100 : null,
    cycleCount: cycleCount,
    categories: categories,
    dailySeries: dailySeries,
    recent: all.slice(0, 40),
  };
}

function readObligationsAndBudget_(ss, tz, cos, ownerKey) {
  var cycleKey = cos.cycleEnd ? cos.cycleEnd.slice(0, 7) : null;
  var budgetRows = readRows_(ss, 'Budget', 5);
  var scheduleRows = readRows_(ss, 'Schedule', 2);

  var linkedScheduleIds = {};
  var items = [];
  var budgetLines = [];

  for (var i = 0; i < budgetRows.length; i++) {
    var b = budgetRows[i];
    if (!str_(b[0]) && !str_(b[3])) continue;
    var rowCycle = str_(b[1]);
    if (cycleKey && rowCycle && rowCycle !== cycleKey) continue;
    var tier = str_(b[2]).toUpperCase() || 'BILLS';
    var name = str_(b[3]) || str_(b[0]);
    var planned = num_(b[4]);
    var dueDate = dateIso_(b[5], tz);
    var statusRaw = str_(b[6]);
    var scheduleId = str_(b[10]);
    var actual = num_(b[13]);

    var isPaid = /^(paid|received|εξοφλ|εισπρ)/i.test(statusRaw);
    var isCancelled = /^(cancelled|ακυρ)/i.test(statusRaw);
    if (isCancelled) continue;

    if (scheduleId) linkedScheduleIds[scheduleId] = true;

    var line = {
      id: str_(b[0]) || 'bud-' + i,
      scheduleId: scheduleId || null,
      cycle: rowCycle || cycleKey,
      tier: tier,
      name: name,
      planned: planned,
      actual: actual,
      amount: actual !== null ? actual : planned,
      dueDate: dueDate,
      status: isPaid ? (tier === 'INCOME' ? 'Received' : 'Paid') : statusRaw || 'Upcoming',
      paid: isPaid,
      isIncome: tier === 'INCOME',
      source: 'budget',
    };
    budgetLines.push(line);
    if (!line.isIncome) items.push(line);
  }

  for (var j = 0; j < scheduleRows.length; j++) {
    var s = scheduleRows[j];
    var id = str_(s[0]);
    if (!id && !str_(s[1])) continue;
    // Deduplicate against linked Budget rows using Schedule!A (ID) and Budget!K (schedule_id).
    if (id && linkedScheduleIds[id]) continue;

    var statusS = str_(s[4]).toLowerCase();
    if (statusS === 'cancelled') continue;
    if (statusS === 'expected-income') continue;
    if (s[22] !== '' && s[22] !== null && s[22] !== undefined && !bool_(s[22])) continue;

    var rowOwner = str_(s[13]);
    if (ownerKey && rowOwner && rowOwner.toLowerCase() !== ownerKey.toLowerCase()) continue;

    var dueS = dateIso_(s[2], tz);
    if (cos.cycleStart && cos.cycleEnd && dueS) {
      if (dueS < cos.cycleStart || dueS > cos.cycleEnd) continue;
    }

    var paidS = statusS === 'paid';
    var amountS = num_(s[3]);
    items.push({
      id: id || 'sch-' + j,
      scheduleId: id || null,
      cycle: cycleKey,
      tier: str_(s[12]) || 'BILLS',
      name: str_(s[1]) || id,
      planned: amountS,
      actual: paidS ? amountS : null,
      amount: amountS,
      dueDate: dueS,
      status: paidS ? 'Paid' : statusS === 'needs-review' ? 'Needs review' : 'Upcoming',
      paid: paidS,
      isIncome: false,
      source: 'schedule',
    });
  }

  items.sort(function (a, b) {
    if (a.paid !== b.paid) return a.paid ? 1 : -1;
    return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
  });

  var openTotal = 0;
  var paidTotal = 0;
  var openCount = 0;
  var paidCount = 0;
  for (var k = 0; k < items.length; k++) {
    if (items[k].paid) {
      paidCount++;
      if (items[k].amount !== null) paidTotal += items[k].amount;
    } else {
      openCount++;
      if (items[k].amount !== null) openTotal += items[k].amount;
    }
  }

  return {
    cycle: cycleKey,
    openCount: openCount,
    paidCount: paidCount,
    openTotal: openCount > 0 ? Math.round(openTotal * 100) / 100 : null,
    paidTotal: paidCount > 0 ? Math.round(paidTotal * 100) / 100 : null,
    items: items,
    budgetLines: budgetLines,
  };
}

function readDebts_(ss, tz) {
  var rows = readRows_(ss, 'Obligations', 2);
  var out = [];
  var total = 0;
  var known = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str_(r[0]) && !str_(r[1])) continue;
    var status = str_(r[2]) || 'Active';
    if (/^(paid|closed|cancelled)$/i.test(status)) continue;
    var bal = num_(r[3]);
    if (bal !== null) {
      total += bal;
      known++;
    }
    out.push({
      id: str_(r[0]) || 'obl-' + i,
      name: str_(r[1]) || str_(r[0]),
      status: status,
      balance: bal,
      asOf: dateIso_(r[4], tz),
      monthlyPayment: num_(r[5]),
      dueDate: dateIso_(r[6], tz),
      note: str_(r[11]) || null,
    });
  }
  return {
    rows: out,
    total: known > 0 ? Math.round(total * 100) / 100 : null,
    unknownCount: out.length - known,
  };
}

function freqMultiplier_(freq) {
  var f = str_(freq).toLowerCase();
  if (/month|μην/.test(f)) return 12;
  if (/quarter|τριμ/.test(f)) return 4;
  if (/semi|half|εξαμ|6/.test(f)) return 2;
  return 1;
}

function readInsurance_(ss, tz, todayIso) {
  var rows = readRows_(ss, 'Insurance', 2);
  var out = [];
  var annualTotal = 0;
  var knownAnnual = 0;
  var activeCount = 0;
  var soonCount = 0;
  var nextRenewal = null;

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str_(r[0]) && !str_(r[1])) continue;
    var status = str_(r[4]) || 'Active';
    var active = !/^(cancelled|expired|closed|inactive|ακυρ|ληξ)/i.test(status);
    var renewalDate = dateIso_(r[8], tz) || dateIso_(r[7], tz);
    var daysToRenewal = renewalDate ? dayDiff_(todayIso, renewalDate) : null;
    var renewalSoon = active && daysToRenewal !== null && daysToRenewal >= 0 && daysToRenewal <= 30;
    var renewalPast = active && daysToRenewal !== null && daysToRenewal < 0;

    var lastPremium = num_(r[10]);
    var frequency = str_(r[31]) || null;
    var annualPremium = lastPremium !== null ? Math.round(lastPremium * freqMultiplier_(frequency) * 100) / 100 : null;

    if (active) {
      activeCount++;
      if (renewalSoon) soonCount++;
      if (annualPremium !== null) {
        annualTotal += annualPremium;
        knownAnnual++;
      }
      if (renewalDate && daysToRenewal !== null && daysToRenewal >= 0) {
        if (!nextRenewal || renewalDate < nextRenewal.date) {
          nextRenewal = { name: str_(r[1]) || str_(r[0]), date: renewalDate, days: daysToRenewal, soon: renewalSoon };
        }
      }
    }

    var verifiedDates = str_(r[23]).toLowerCase() === 'verified_source';
    out.push({
      id: str_(r[0]) || 'ins-' + i,
      name: str_(r[1]) || str_(r[0]),
      insurer: str_(r[2]) || null,
      subject: str_(r[3]) || null,
      status: status,
      active: active,
      paymentStatus: str_(r[5]) || null,
      coverageStart: dateIso_(r[6], tz),
      coverageEnd: dateIso_(r[7], tz),
      datesVerified: verifiedDates,
      renewalDate: renewalDate,
      daysToRenewal: daysToRenewal,
      renewalSoon: renewalSoon,
      renewalPast: renewalPast,
      nextPaymentDue: dateIso_(r[9], tz),
      lastPremium: lastPremium,
      annualPremium: annualPremium,
      policyNumber: str_(r[26]) || null,
      mainCoverage: str_(r[27]) || null,
      keyExclusions: str_(r[28]) || null,
      deductibles: str_(r[29]) || null,
      claimsContact: str_(r[30]) || null,
      paymentFrequency: frequency,
      coverageLimit: num_(r[32]),
      sourceUrl: safeUrl_(r[33]) || safeUrl_(r[12]),
      lastVerified: dateIso_(r[34], tz) || str_(r[34]) || null,
      note: str_(r[13]) || null,
    });
  }

  out.sort(function (a, b) {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return (a.renewalDate || '9999-99-99').localeCompare(b.renewalDate || '9999-99-99');
  });

  return {
    rows: out,
    activeCount: activeCount,
    soonCount: soonCount,
    annualTotal: knownAnnual > 0 ? Math.round(annualTotal * 100) / 100 : null,
    unknownPremiums: activeCount - knownAnnual,
    nextRenewal: nextRenewal,
  };
}

function readProperties_(ss, tz, todayIso, ownerKey) {
  var rows = readRows_(ss, 'Properties', 2);
  var out = [];
  var ownerRentTotal = 0;
  var otherRentTotal = 0;
  var rentedCount = 0;
  var nextLeaseEnd = null;

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str_(r[0]) && !str_(r[1])) continue;
    var status = str_(r[5]) || null;
    var isRentedOut = status !== null && /^(rented|leased|μισθωμ)/i.test(status);
    var monthlyRent = num_(r[7]);
    var leaseEnd = dateIso_(r[9], tz);
    var inOwnerBudget = r[12] === '' || r[12] === null || r[12] === undefined ? null : bool_(r[12]);
    var owner = str_(r[4]) || null;
    var belongsToOwner =
      inOwnerBudget === true ||
      (inOwnerBudget === null && (!ownerKey || !owner || owner.toLowerCase() === ownerKey.toLowerCase()));

    if (isRentedOut) {
      rentedCount++;
      if (monthlyRent !== null) {
        if (belongsToOwner) ownerRentTotal += monthlyRent;
        else otherRentTotal += monthlyRent;
      }
    }
    if (leaseEnd && dayDiff_(todayIso, leaseEnd) >= 0) {
      if (!nextLeaseEnd || leaseEnd < nextLeaseEnd.date) {
        nextLeaseEnd = { name: str_(r[1]) || str_(r[0]), date: leaseEnd, days: dayDiff_(todayIso, leaseEnd) };
      }
    }

    out.push({
      id: str_(r[0]) || 'prop-' + i,
      name: str_(r[1]) || str_(r[0]),
      address: str_(r[2]) || null,
      type: str_(r[3]) || null,
      owner: owner,
      status: status,
      isRentedOut: isRentedOut,
      tenant: str_(r[6]) || null,
      monthlyRent: monthlyRent,
      leaseStart: dateIso_(r[8], tz),
      leaseEnd: leaseEnd,
      deposit: num_(r[10]),
      documentUrl: safeUrl_(r[11]),
      inOwnerBudget: inOwnerBudget,
      belongsToOwner: belongsToOwner,
      note: str_(r[13]) || null,
    });
  }

  return {
    rows: out,
    rentedCount: rentedCount,
    ownerMonthlyRent: ownerRentTotal > 0 ? Math.round(ownerRentTotal * 100) / 100 : null,
    otherMonthlyRent: otherRentTotal > 0 ? Math.round(otherRentTotal * 100) / 100 : null,
    nextLeaseEnd: nextLeaseEnd,
  };
}

function readGoals_(ss, tz) {
  var rows = readRows_(ss, 'Cases', 2);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str_(r[0]) && !str_(r[2])) continue;
    if (str_(r[1]).toLowerCase() !== 'goals') continue;
    out.push({
      id: str_(r[0]) || 'goal-' + i,
      name: str_(r[2]) || str_(r[0]),
      status: str_(r[3]) || 'Active',
      targetDate: dateIso_(r[5], tz),
      fundingRule: str_(r[6]) || null,
    });
  }
  return out;
}

function readPortfolio_(ss, tz) {
  var rows = readRows_(ss, 'Portfolio', 2);
  var out = [];
  var costTotal = 0;
  var hasCost = false;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str_(r[0]) && !str_(r[1])) continue;
    var cost = num_(r[7]);
    if (cost !== null) {
      costTotal += cost;
      hasCost = true;
    }
    out.push({
      ticker: str_(r[0]),
      name: str_(r[1]) || str_(r[0]),
      type: str_(r[2]) || null,
      platform: str_(r[3]) || null,
      currency: str_(r[4]) || 'EUR',
      quantity: num_(r[5]),
      costBasisEur: cost,
      status: str_(r[9]) || 'Open',
      lastUpdated: dateIso_(r[10], tz),
    });
  }
  return { rows: out, costTotalEur: hasCost ? Math.round(costTotal * 100) / 100 : null };
}

function readDocuments_(ss, tz) {
  var rows = readRows_(ss, 'Document_Index', 2);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str_(r[0]) && !str_(r[1])) continue;
    out.push({
      id: str_(r[0]) || 'doc-' + i,
      fileName: str_(r[1]) || str_(r[0]),
      url: safeUrl_(r[2]),
      domain: str_(r[3]) || 'General',
      relatedId: str_(r[4]) || null,
      docType: str_(r[5]) || null,
      effectiveDate: dateIso_(r[6], tz),
      summary: str_(r[8]) || null,
      status: str_(r[10]) || 'Indexed',
    });
  }
  return out.slice(0, 30);
}
