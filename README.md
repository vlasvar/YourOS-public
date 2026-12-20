# YourOS

[English](#english) · [Ελληνικά](#ελληνικά) · [Local demo / Τοπική δοκιμή](#demo)

**For AI agents** · Follow [docs/install-prompt.md](docs/install-prompt.md) when someone asks to set up their own YourOS.

<p align="center">
  <img src="docs/assets/apps-script-desktop.png" alt="YourOS glass dashboard on desktop" width="72%" />
  <img src="docs/assets/apps-script-mobile.png" alt="YourOS glass dashboard on phone" width="24%" />
</p>

---

## English

YourOS is a private, agent-maintained personal hub for your **finances, insurance policies, and properties**—backed by **your own Google Sheet**.

Tell any AI assistant you prefer (**Claude, ChatGPT, Gemini, Antigravity**, etc.) what you spent, send a bank statement, or share an insurance or lease PDF. Your assistant updates your private Google Sheet, and you check your live glass dashboard anytime from your phone or computer.

### Choose the easiest setup for you

#### Option 1 — Zero-hosting built-in dashboard (Recommended · 100% inside Google)

**No Vercel, no GitHub account, no API keys, and \$0 hosting cost.** Google hosts your private dashboard directly inside your own Sheet and locks it to your Google account.

1. **Create your private Sheet:** Import [`templates/your-os-starter.v1.xlsx`](templates/your-os-starter.v1.xlsx) in Google Sheets (**File → Import → Upload → Create new spreadsheet**) and keep sharing set to **Restricted**. Fill in your name and currency on the `Setup` tab.
2. **Enable the built-in glass dashboard (60 seconds):** Follow [`apps-script/README.md`](apps-script/README.md) — paste [`apps-script/Code.gs`](apps-script/Code.gs) and [`apps-script/Dashboard.html`](apps-script/Dashboard.html) into **Extensions → Apps Script**, then click **Deploy → Web app** with **Execute as: Me** and **Who has access: Only myself**. Bookmark the URL on your phone and computer.
3. **Connect your favorite AI assistant:** Connect Google Drive/Sheets in Claude, ChatGPT, Gemini, or Antigravity and paste the prompt below.

#### Option 2 — Ask your AI agent to set everything up

Send one of these messages to an assistant with Google Sheets access:

**Create a new Sheet**

> Set up my own YourOS from this repository (https://github.com/vlasvar/YourOS-public). Read the README and follow docs/install-prompt.md. Create a new private Google Sheet from the starter template, guide me through deploying the built-in Apps Script glass dashboard (or a private dashboard in this workspace), and use the no-execution setup.

**Use my existing Sheet**

> Set up my own YourOS from this repository (https://github.com/vlasvar/YourOS-public). Read the README and follow docs/install-prompt.md. Use my existing Google Sheet: [paste its name or link here]. Help me connect a private, read-only dashboard (using apps-script/ or this workspace's private tools) without executing repo code unless I approve.

The agent checks Sheet sharing before reading any records. The [blank starter workbook](templates/your-os-starter.v1.xlsx), [workbook JSON](templates/workbook-template.v1.json), [built-in Apps Script dashboard](apps-script/), and [design kit](docs/dashboard-design.md) all work without a build step or external host.

#### Option 3 — Self-hosted Next.js PWA (Power users)

The full Next.js reference app lives in [`web/`](web/) for owners who want to host a custom PWA with Google OAuth and a service account. See [Local demo](#demo) below.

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

### Επίλεξε τον πιο εύκολο τρόπο εγκατάστασης

#### Επιλογή 1 — Ενσωματωμένος πίνακας μέσα στο Google Sheet (Προτείνεται · χωρίς hosting)

**Χωρίς Vercel, χωρίς GitHub, χωρίς API keys και χωρίς κόστος.** Η ίδια η Google φιλοξενεί τον ιδιωτικό σου πίνακα μέσα στο Sheet σου, με πρόσβαση μόνο από τον δικό σου Google λογαριασμό.

1. **Δημιούργησε το ιδιωτικό σου Sheet:** Κάνε εισαγωγή του [`templates/your-os-starter.v1.xlsx`](templates/your-os-starter.v1.xlsx) στο Google Sheets (**Αρχείο → Εισαγωγή → Μεταφόρτωση → Δημιουργία νέου υπολογιστικού φύλλου**) και κράτησέ το **Περιορισμένο (Restricted)**. Συμπλήρωσε όνομα και νόμισμα στην καρτέλα `Setup`.
2. **Ενεργοποίησε τον ενσωματωμένο πίνακα (60 δευτερόλεπτα):** Ακολούθησε το [`apps-script/README.md`](apps-script/README.md) — επικόλλησε τα [`apps-script/Code.gs`](apps-script/Code.gs) και [`apps-script/Dashboard.html`](apps-script/Dashboard.html) στο **Επεκτάσεις → Apps Script** και κάνε **Ανάπτυξη → Εφαρμογή ιστού** (*Εκτέλεση ως: Εγώ*, *Πρόσβαση: Μόνο εγώ*). Αποθήκευσε το URL σε κινητό και υπολογιστή.
3. **Σύνδεσε τον AI βοηθό σου:** Σύνδεσε το Google Drive/Sheets στο Claude, ChatGPT, Gemini ή Antigravity και στείλε το παρακάτω μήνυμα.

#### Επιλογή 2 — Ζήτησε από τον AI βοηθό σου να το στήσει

Στείλε ένα από τα παρακάτω μηνύματα σε βοηθό με πρόσβαση στο Google Sheets:

**Για νέο Sheet**

> Στήσε μου το δικό μου YourOS από αυτό το repo (https://github.com/vlasvar/YourOS-public). Διάβασε το README και ακολούθησε το docs/install-prompt.md. Δημιούργησε νέο ιδιωτικό Google Sheet από το πρότυπο, βοήθησέ με να ενεργοποιήσω τον ενσωματωμένο πίνακα Apps Script (ή ιδιωτικό πίνακα εδώ) χωρίς εκτέλεση κώδικα και μίλησέ μου στα ελληνικά.

**Για υπάρχον Sheet**

> Στήσε μου το δικό μου YourOS από αυτό το repo (https://github.com/vlasvar/YourOS-public). Διάβασε το README και ακολούθησε το docs/install-prompt.md. Χρησιμοποίησε το υπάρχον Google Sheet μου: [βάλε εδώ το όνομα ή τον σύνδεσμό του]. Βοήθησέ με να συνδέσω ιδιωτικό πίνακα μόνο για ανάγνωση (με το apps-script/ ή τα ιδιωτικά εργαλεία του χώρου) χωρίς εκτέλεση κώδικα και μίλησέ μου στα ελληνικά.

Ο βοηθός ελέγχει ποιος έχει πρόσβαση στο Sheet πριν διαβάσει εγγραφές. Το [κενό πρότυπο](templates/your-os-starter.v1.xlsx), το [JSON του βιβλίου](templates/workbook-template.v1.json), ο [ενσωματωμένος πίνακας Apps Script](apps-script/) και οι [οδηγίες σχεδίασης](docs/dashboard-design.md) λειτουργούν χωρίς build και χωρίς εξωτερικό server.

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
## Local demo / Τοπική δοκιμή

Preview the standalone Apps Script dashboard directly by opening [`apps-script/Dashboard.html`](apps-script/Dashboard.html) in any browser (shows synthetic preview data locally; reads live data once deployed in Google Sheets).

To run the optional Next.js reference app locally (Node.js 22+, synthetic demo mode):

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

[Contributor guide / Οδηγίες συνεισφοράς](AGENTS.md) · [Third-party notices / Άδειες τρίτων](THIRD_PARTY_NOTICES.md) · [Geist](web/src/app/fonts/LICENSE.txt)
