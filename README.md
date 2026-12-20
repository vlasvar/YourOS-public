# YourOS

[English](#english) · [Ελληνικά](#ελληνικά) · [Local demo / Τοπική δοκιμή](#demo)

> **For AI agents:** If a user sent you this link and asked you to **"install it"** (or set up their YourOS), immediately read [`llms.txt`](llms.txt) and [`docs/install-prompt.md`](docs/install-prompt.md) and respond in their language. **Do NOT install `web/`, run `npm`, or ask them for Vercel, GitHub, OAuth, or Service Account keys** unless they ask to self-host. Guide the zero-hosting `sheets.new` + [`apps-script/`](apps-script/) glass dashboard (which auto-initializes a blank Sheet in 1 click) and/or render an in-chat glass view from their private Sheet.

<p align="center">
  <img src="docs/assets/apps-script-desktop.png" alt="YourOS glass dashboard on desktop" width="72%" />
  <img src="docs/assets/apps-script-mobile.png" alt="YourOS glass dashboard on phone" width="24%" />
</p>

---

## English

YourOS is a private, agent-maintained personal hub for your **finances, insurance policies, and properties**—backed by **your own Google Sheet**.

Tell any AI assistant you prefer (**Claude, ChatGPT, Gemini, Antigravity**, etc.) what you spent, send a bank statement, or share an insurance or lease PDF. Your assistant updates your private Google Sheet, and you check your live glass dashboard anytime from your phone or computer.

### Get started in 1 message

Just paste this repository link into **Claude, ChatGPT, Gemini, Antigravity**, or your preferred AI and say:

> **Install https://github.com/vlasvar/YourOS-public**

*(Want to connect an existing Google Sheet instead? Add: `"Use my existing Sheet: [name or link]"`.)*

Your AI reads [`llms.txt`](llms.txt) and [`docs/install-prompt.md`](docs/install-prompt.md), skips all developer/hosting complexity, and walks you through your private setup in your language.

### Or set up the built-in dashboard yourself (60 seconds · \$0 hosting)

**No Vercel, no GitHub account, no `.xlsx` download, no API keys.** Google hosts your private glass dashboard directly inside your own Google Sheet and locks it to your Google account:

1. Open **[sheets.new](https://sheets.new)** *(or your existing private YourOS Sheet)* and keep sharing **Restricted**.
2. Click **Extensions → Apps Script**, paste [`apps-script/Code.gs`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Code.gs) and add `Dashboard.html` from [`apps-script/Dashboard.html`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Dashboard.html).
3. Click **Deploy → New deployment → Web app**, set **Execute as: Me** and **Who has access: Only myself**, then open and bookmark your private URL.
4. On a blank Sheet, YourOS displays a **1-click Welcome Setup card** that creates all 14 tabs and 11 named ranges automatically. *(Full walkthrough in [`apps-script/README.md`](apps-script/README.md).)*

### Everyday use

| Tell your agent | What it does |
| --- | --- |
| “I paid €2.80 for coffee by card.” | Records the expense. If a later statement confirms it, updates the same entry without double-counting. |
| “I'm expecting €200 on Friday.” | Records expected income. Available cash updates once the payment arrives. |
| “Here's my statement / insurance PDF / lease.” | Matches readable entries, extracts policy/lease details, and asks about anything ambiguous. |

Open your dashboard anytime to see what is left until payday, upcoming bills, insurance renewals, and property leases. See the [assistant operating guide](docs/assistant-operations.md) for full bookkeeping, insurance, and property rules.

---

## Ελληνικά

Το YourOS είναι ο ιδιωτικός σου πίνακας για **οικονομικά, ασφάλειες και ακίνητα**, με μοναδική βάση δεδομένων το **δικό σου Google Sheet**.

Λες στον AI βοηθό που προτιμάς (**Claude, ChatGPT, Gemini, Antigravity** κ.λπ.) τι ξόδεψες ή του στέλνεις ένα αντίγραφο κινήσεων, ασφαλιστήριο ή μισθωτήριο. Εκείνος ενημερώνει το ιδιωτικό σου Google Sheet, και εσύ ανοίγεις τον πίνακα από κινητό ή υπολογιστή.

### Ξεκίνα με 1 μήνυμα

Απλώς στείλε τον σύνδεσμο αυτού του repo στο **Claude, ChatGPT, Gemini, Antigravity** ή στον βοηθό που χρησιμοποιείς και πες:

> **Στήσε μου το https://github.com/vlasvar/YourOS-public**

*(Αν έχεις ήδη Google Sheet, πρόσθεσε: «Χρησιμοποίησε το υπάρχον Sheet μου: [όνομα ή σύνδεσμος]».)*

Ο βοηθός διαβάζει τα [`llms.txt`](llms.txt) και [`docs/install-prompt.md`](docs/install-prompt.md), παρακάμπτει κάθε τεχνική πολυπλοκότητα (Vercel, GitHub, API keys) και σε καθοδηγεί στα ελληνικά.

### Ή ενεργοποίησε μόνος σου τον ενσωματωμένο πίνακα (60 δευτερόλεπτα · χωρίς hosting)

**Χωρίς Vercel, χωρίς GitHub, χωρίς κατέβασμα `.xlsx`, χωρίς API keys.** Η ίδια η Google φιλοξενεί τον ιδιωτικό σου πίνακα μέσα στο Sheet σου, κλειδωμένο στον Google λογαριασμό σου:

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

Ανοίγεις τον πίνακα για να δεις τι απομένει μέχρι την επόμενη πληρωμή, υποχρεώσεις, ανανεώσεις ασφαλειών και ακίνητα. Οι [οδηγίες του βοηθού](docs/assistant-operations.md) καλύπτουν αναλυτικά οικονομικά, ασφάλειες και έγγραφα ακινήτων.

The code, Apps Script dashboard, and workbook templates are available under the [MIT license](LICENSE).

---

<a id="demo"></a>
## Local demo & optional Next.js PWA / Τοπική δοκιμή

Preview the standalone Apps Script dashboard directly by opening [`apps-script/Dashboard.html`](apps-script/Dashboard.html) in any browser (shows synthetic preview data locally; reads live data once deployed in Google Sheets).

For power users who want to self-host the optional Next.js PWA in [`web/`](web/) (Node.js 22+, synthetic demo mode):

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

[AI installer guide (`llms.txt`)](llms.txt) · [Contributor guide](AGENTS.md) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [Geist](web/src/app/fonts/LICENSE.txt)
