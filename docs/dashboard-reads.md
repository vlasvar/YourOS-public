# Default dashboard reads

Start with Today and add ranges only when their view needs the data. Use a
read-only credential restricted to the selected file if available. Sheets
permissions apply to the whole spreadsheet. Enforce this allowlist inside
the dashboard. Use an owner-approved projection workbook when the
dashboard credential must be unable to read the other tabs.

| Use | Allowed ranges or names |
| --- | --- |
| Setup | Spreadsheet title, locale, time zone and tab metadata. `Setup!A2:B4` if present. |
| Cycle and headline figures | `cos_cycle_start`, `cos_cycle_end`, `cos_next_payday`, `cos_cash_now`, `cos_to_pay`, `cos_free`, `cos_per_day`, `cos_holdback`, `cos_revision`, `cos_last_update`. |
| Balances | `Accounts!B2:C`, `Accounts!F2:F`, `Accounts!K2:K`, `Accounts!X2:X`. |
| Spending aggregates | `Transactions!B2:B`, `Transactions!D2:F`, `Transactions!I2:J`. Use the owner key internally when available. |
| Budget and obligations | `Budget!B5:C`, `Budget!E5:G`, `Budget!N5:N`, `Schedule!C2:E`, `Schedule!M2:N`, `Schedule!W2:W`. Use confirmed data, keep planned and received amounts separate and avoid counting linked Budget and Schedule items twice. |

Limit open-ended reads to populated rows where possible. If the owner key
is missing for a ledger with several owners, ask before reporting scoped
transactions. Show missing ranges as unavailable.

Default reads exclude `Nutrition`, `Insurance`, health or medical data,
`INBOX`, `Document_Index`, descriptions, notes, attachments and source links.
If categories or other fields in a mixed ledger can reveal sensitive medical
activity, use a separate safe projection for that view or skip it. The owner
can opt in to a private view of non-medical insurance renewals and property
summaries through explicitly scoped data. Keep sensitive source tabs outside
the dashboard connection.
