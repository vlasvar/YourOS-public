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
| Budget and obligations | `Budget!B5:C`, `Budget!E5:G`, `Budget!K5:K`, `Budget!N5:N`, `Schedule!A2:A`, `Schedule!C2:E`, `Schedule!M2:N`, `Schedule!W2:W`. Use confirmed data, keep planned and received amounts separate, and deduplicate linked Budget (`schedule_id` in `K`) and Schedule (`ID` in `A`) items so no obligation is counted twice. |
| Insurance (optional view) | `Insurance!A2:K`, `Insurance!O2:O`, `Insurance!AA2:AI` when the owner enables insurance tracking in their private dashboard. |
| Properties (optional view) | `Properties!A2:N` when the owner enables property and lease tracking in their private dashboard. |

Limit open-ended reads to populated rows where possible. If the owner key
is missing for a ledger with several owners, ask before reporting scoped
transactions. Show missing ranges as unavailable.

Default external-connector reads exclude medical notes, `INBOX`,
`Document_Index`, free-text descriptions, and attachments unless explicitly
enabled by the owner in their private dashboard (such as the owner-only
Apps Script web app bound directly to the Sheet). If categories or fields in
a mixed ledger can reveal sensitive medical activity, use a separate safe
projection for third-party dashboard connectors or skip that view.
