<div align="center">

# YourOS

**Your private personal OS for finances, insurance, and properties — backed by Google Sheets, maintained by any AI agent.**

[![License: MIT](https://img.shields.io/badge/License-MIT-30c262?style=flat-square)](LICENSE)
[![Hosting: Zero Servers](https://img.shields.io/badge/Hosting-%240%20Google%20Apps%20Script-3d8bff?style=flat-square)](apps-script/README.md)
[![AI Agents: Any](https://img.shields.io/badge/AI%20Agents-Claude%20%C2%B7%20ChatGPT%20%C2%B7%20Gemini%20%C2%B7%20Antigravity-7a2f62?style=flat-square)](llms.txt)
[![Storage: Private Google Sheet](https://img.shields.io/badge/Database-Your%20Private%20Google%20Sheet-ff9f0a?style=flat-square)](docs/workbook.md)

[English](#english) · [Ελληνικά](#ελληνικά) · [Screenshots](#inside-youros) · [60-Second Setup](#or-set-up-the-built-in-dashboard-yourself-60-seconds--0-hosting) · [Local Demo](#demo)

</div>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/apps-script-desktop-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/apps-script-desktop.png" />
    <img src="docs/assets/apps-script-desktop.png" alt="YourOS glass dashboard on desktop" width="73%" />
  </picture>
  &nbsp;
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/apps-script-mobile-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/apps-script-mobile.png" />
    <img src="docs/assets/apps-script-mobile.png" alt="YourOS glass dashboard on phone" width="23%" />
  </picture>
</p>

<p align="center">
  <sub>Rendered directly from synthetic demo data — automatically adapts to Light &amp; Dark mode on desktop and phone.</sub>
</p>

> **For AI agents:** If a user sent you this link and asked you to **"install it"** (or set up their YourOS), immediately read [`llms.txt`](llms.txt) and [`docs/install-prompt.md`](docs/install-prompt.md) and respond in their language. **Do NOT install `web/`, run `npm`, or ask them for Vercel, GitHub, OAuth, or Service Account keys** unless they explicitly ask to self-host. Guide the zero-hosting `sheets.new` + [`apps-script/`](apps-script/) glass dashboard (which initializes a blank Sheet in 1 click) and/or render an in-chat glass view from their private Sheet.

---

## English

### Why YourOS?

Most personal finance apps either lock your data inside a subscription silo, require bank-scraping logins, or demand developer hosting (Vercel, GitHub, API keys). **YourOS flips the model:**

| 1. Talk to any AI you prefer | 2. Your private Google Sheet is the database | 3. Open your live glass dashboard anywhere |
| --- | --- | --- |
| Tell **Claude, ChatGPT, Gemini, or Antigravity** what you spent, or drop a bank statement, insurance PDF, or lease. | Every number lives in **your own Restricted Google Sheet**. Switch AI assistants anytime—nothing is locked in. | Google hosts your private **Apps Script glass web app** (`Only myself`) with **$0 hosting**, **0 API keys**, and live phone + desktop access. |

### Get started in 1 message

Paste this link into **Claude, ChatGPT, Gemini, Antigravity**, or your preferred AI and say:

```text
Install https://github.com/vlasvar/YourOS-public
```

*(Already have a Google Sheet? Add: `Use my existing Sheet: [name or link]`.)*

Your AI reads [`llms.txt`](llms.txt) and [`docs/install-prompt.md`](docs/install-prompt.md), skips all developer/hosting complexity, and walks you through your private setup in your language.

### Or set up the built-in dashboard yourself (60 seconds · $0 hosting)

**No Vercel. No GitHub account. No `.xlsx` download. No API keys.**

1. Open **[sheets.new](https://sheets.new)** *(or your existing private YourOS Sheet)* and keep sharing set to **Restricted**.
2. Click **Extensions → Apps Script**, replace `Code.gs` with [`apps-script/Code.gs`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Code.gs), and add an HTML file named `Dashboard` (`Dashboard.html`) from [`apps-script/Dashboard.html`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Dashboard.html).
3. Click **Deploy → New deployment → Web app**, set **Execute as: Me** and **Who has access: Only myself**, then bookmark your private URL on your phone and computer.
4. Opening that URL on a blank Sheet shows a **1-click Welcome Setup screen** that creates all 14 tabs and all 11 `cos_*` named ranges automatically. *(Full guide in [`apps-script/README.md`](apps-script/README.md).)*

### Everyday use

| Tell your agent | What it does |
| --- | --- |
| “I paid €2.80 for coffee by card.” | Records the expense. If a later statement confirms it, updates the same entry without double-counting. |
| “I'm expecting €200 on Friday.” | Records expected income. Available cash updates once the payment arrives. |
| “Here's my statement / insurance PDF / lease.” | Matches readable entries, extracts policy/lease details, and asks about anything ambiguous. |

See [docs/assistant-operations.md](docs/assistant-operations.md) for full bookkeeping, insurance, and property rules.

---

## Inside YourOS

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/apps-script-desktop-dark.png" alt="Dark mode glass dashboard" width="100%" /><br />
      <sub><b>Liquid Glass · Light &amp; Dark Mode</b><br />Live cash, upcoming bills, daily allowance, and 14-day spending chart.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/apps-script-setup.png" alt="1-click Welcome Setup on a blank Google Sheet" width="100%" /><br />
      <sub><b>1-Click Welcome Setup</b><br />Open on any blank <code>sheets.new</code> file to generate all 14 tabs &amp; named ranges safely.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/apps-script-insurance.png" alt="Insurance policy detail modal" width="100%" /><br />
      <sub><b>Insurance Tracking &amp; Renewal Alerts</b><br />Tap any policy for limits, deductibles, exclusions, claims contact, and PDF source.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/apps-script-properties.png" alt="Properties and leases overview" width="100%" /><br />
      <sub><b>Properties &amp; Leases</b><br />Track owned homes, tenants, rent direction, lease end dates, and lease PDFs.</sub>
    </td>
  </tr>
</table>

---

## Ελληνικά

Το **YourOS** είναι ο ιδιωτικός σου πίνακας για **οικονομικά, ασφάλειες και ακίνητα**, με μοναδική βάση δεδομένων το **δικό σου Google Sheet** — χωρίς συνδρομές, χωρίς Vercel και χωρίς API keys.

Λες στον AI βοηθό που προτιμάς (**Claude, ChatGPT, Gemini, Antigravity** κ.λπ.) τι ξόδεψες ή του στέλνεις ένα αντίγραφο κινήσεων, ασφαλιστήριο ή μισθωτήριο. Εκείνος ενημερώνει το ιδιωτικό σου Google Sheet, και εσύ ανοίγεις τον πίνακα από κινητό ή υπολογιστή.

### Ξεκίνα με 1 μήνυμα

Απλώς στείλε τον σύνδεσμο στο **Claude, ChatGPT, Gemini, Antigravity** ή στον βοηθό που χρησιμοποιείς και πες:

```text
Στήσε μου το https://github.com/vlasvar/YourOS-public
```

*(Αν έχεις ήδη Google Sheet, πρόσθεσε: `Χρησιμοποίησε το υπάρχον Sheet μου: [όνομα ή σύνδεσμος]`.)*

### Ή ενεργοποίησε μόνος σου τον ενσωματωμένο πίνακα (60 δευτερόλεπτα · $0 hosting)

1. Άνοιξε το **[sheets.new](https://sheets.new)** *(ή το υπάρχον ιδιωτικό σου YourOS Sheet)* και κράτησέ το **Περιορισμένο (Restricted)**.
2. Πάτησε **Επεκτάσεις → Apps Script**, επικόλλησε το [`apps-script/Code.gs`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Code.gs) και πρόσθεσε αρχείο HTML `Dashboard` (`Dashboard.html`) από το [`apps-script/Dashboard.html`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Dashboard.html).
3. Πάτησε **Ανάπτυξη → Νέα ανάπτυξη → Εφαρμογή ιστού**, όρισε **Εκτέλεση ως: Εγώ** και **Ποιος έχει πρόσβαση: Μόνο εγώ**, και αποθήκευσε το URL σε κινητό και υπολογιστή.
4. Σε κενό Sheet, το YourOS εμφανίζει **κάρτα ρύθμισης με 1 κλικ** που δημιουργεί αυτόματα και τις 14 καρτέλες και τα 11 named ranges. *(Αναλυτικές οδηγίες στο [`apps-script/README.md`](apps-script/README.md).)*

### Καθημερινή χρήση

| Λες στον βοηθό σου | Τι κάνει |
| --- | --- |
| «Έδωσα 2,80 € για καφέ με την κάρτα.» | Καταγράφει το έξοδο. Αν το βρει αργότερα στο αντίγραφο κινήσεων, ενημερώνει την ίδια εγγραφή. |
| «Περιμένω 200 € την Παρασκευή.» | Καταγράφει το αναμενόμενο έσοδο. Τα διαθέσιμα χρήματα αλλάζουν όταν το εισπράξεις. |
| «Σου στέλνω το αντίγραφο / ασφαλιστήριο / μισθωτήριο.» | Αντιστοιχίζει κινήσεις, εξάγει όρους ασφάλειας ή μίσθωσης και σε ρωτά όταν κάτι δεν είναι σαφές. |

---

<a id="demo"></a>
## Local demo & optional Next.js PWA / Τοπική δοκιμή

Preview the standalone Apps Script dashboard directly by opening [`apps-script/Dashboard.html`](apps-script/Dashboard.html) in any browser (shows synthetic preview data locally; reads live data once deployed in Google Sheets).

For power users who want to self-host the optional full Next.js PWA in [`web/`](web/) (Node.js 22+, synthetic demo mode):

```sh
cd web
npm ci
COMMAND_CENTER_DEMO=true AUTH_SECRET=local-demo-only npm run dev
```

Open [localhost:3000](http://localhost:3000). Run all checks from the repository root:

```sh
node --test scripts/*.test.mjs
npm --prefix web run lint
npm --prefix web run typecheck
npm --prefix web run test:run
npm --prefix web run build
```

Generate a `spreadsheets.create` payload locally without making network calls (for live Next.js hosting, copy [web/.env.example](web/.env.example) to `web/.env.local` and keep demo mode off):

```sh
node scripts/workbook-template.mjs Alex 2026-12-01 2027-01-01 Europe/Athens > workbook.json
```

---

<div align="center">

[AI installer guide (`llms.txt`)](llms.txt) · [Setup Playbook](docs/install-prompt.md) · [Workbook Contract](docs/workbook.md) · [Contributor Guide](AGENTS.md) · [MIT License](LICENSE) · [Third-Party Notices](THIRD_PARTY_NOTICES.md)

</div>
