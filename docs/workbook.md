# Workbook contract: youros-1

`templates/workbook-contract.json` describes the inherited column layout. The
Greek header labels are compatibility identifiers for the existing adapter; the
owner's record text may be in any language. Adding tabs/columns is allowed, but
moving mapped columns requires adapting and testing the app. Formula and write
restrictions live in `web/src/lib/sheets/write-guard.ts`.

Generate a `spreadsheets.create` request with:

```sh
node scripts/workbook-template.mjs Alex 2026-12-01 2027-01-01 Europe/Athens
```

Submit the JSON using an authorized Google client or reproduce its tabs/named
ranges in the browser. The generator does not create remote files or ask for
credentials. Move the created workbook into the private folder using Drive.
The workbook starts empty. Empty account lists do not establish a zero balance.

## Today: eleven required named cells

| Named range | Meaning |
| --- | --- |
| cos_cycle_start | Owner-selected current cycle start, native Sheet date |
| cos_cycle_end | Last day before next payday, native Sheet date |
| cos_next_payday | Next payday, exactly cycle end + one day |
| cos_cash_now | Total available cash in included accounts (any bank) |
| cos_to_pay | Remaining obligations until the next payday |
| cos_free | Available cash minus remaining obligations and holdback |
| cos_per_day | Free amount divided by remaining calendar days, including today |
| cos_holdback | Owner-chosen reserved amount, or UNKNOWN if not established |
| cos_revision | Contract/revision marker, initially youros-1 |
| cos_last_update | Last substantive agent update, not the page-read time |
| cos_last_note | Update summary or unresolved uncertainty |

For a new installation, use the generated workbook. If importing an older
workbook, compare the eleven named ranges and the `INBOX!H1` notes header
with the template before connecting the app. Preserve cell references and formulas.

Dates are native Google date serials, not arbitrary formatted strings. Monetary
cells contain numbers or the literal `UNKNOWN`. The template deliberately avoids
inventing balances, obligations or reserves. The external assistant must compute
these values (or install equivalent formulas) after the owner supplies facts.
Count each obligation once: a Schedule item linked from Budget is the same item,
not two commitments. Do not include expected income in current available cash.
If a required amount is unknown, dependent totals remain UNKNOWN. Negative free
money is meaningful and must not be clamped away. Update cycle dates explicitly
for irregular payments. Monthly projections use the configured payday day and are
not a guarantee of receipt; custom irregular projections require adaptation.

## Core tables

Accounts includes snapshot balance/date and current balance/date. The assistant
maintains current values using reconciled activity; snapshot changes must not
cause transactions to be counted twice. Liquidity inclusion is explicit.

Transactions uses owner key in column J, confirmed user declarations in status E,
positive amount in F, and explicit movement type D. Transfers specify both own
accounts. Evidence columns distinguish user declarations from verified sources;
both can count. Preserve app-generated provenance JSON.

Schedule holds dated obligations and expected income. Budget has its header on
row 4 and one line per cycle; its cycle key is the month of cycle end. Existing
app write guards remain active. Obligations indexes debt. Cases includes goals.
Insurance includes source evidence and original-policy date verification.
Portfolio and Portfolio_Log retain the inherited EUR accounting contract; other
base-currency portfolios need an adapter change, not relabelled values.
Properties includes owner, occupancy/lease status, rent, dates and source link.
Document_Index maps original Drive files to these records for assistant retrieval.

Extensions are welcome under MIT. Keep the adapter, workbook and tests together
when changing structure. Do not delete the owner's data to upgrade the template.

## Conventions for a new owner

Use native numbers, never formatted currency strings. Core cash, bills, budget,
rent and transactions use one configured currency. Legacy EUR symbols in headers
are positional identifiers. Convert foreign amounts only with a documented rate
and date. Otherwise leave the base amount unknown. Portfolio valuations remain
in EUR and are displayed separately. Leave the optional EUR email scanner off
for other currencies. Use one cycle per end month with the current budget adapter.

For a rented-out property use Rented, the owner's key and the tenant name.
For a home the owner rents from someone else, use Tenant and the landlord's name.
For the owner's own residence use Owner occupied. Record rent owed as an open
Schedule row, rent receivable as expected-income and an INCOME budget line.
Link relevant costs and income to the property ID in notes and the document index.
Use a numeric 1 in Schedule column W for included obligations. Link a matching
Budget row to the Schedule ID in column K. A received income line uses Received.

A synthetic check on 1 December with the next payday on 11 December starts with
100 cash. A confirmed coffee purchase of 2.80 leaves 97.20. With 20 still owed
and 10 reserved, free cash is 67.20 and the daily allowance is 6.72. A statement
confirming the purchase changes its evidence without changing these numbers.
