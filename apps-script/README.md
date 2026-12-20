# YourOS Built-in Glass Dashboard (Google Apps Script)

[English](#english) · [Ελληνικά](#ελληνικά)

## English

Run your private YourOS glass dashboard **directly inside your Google account**—with **zero Vercel, zero GitHub setup, zero API keys, and zero hosting cost**.

It is **read-only**, bound directly to your private Google Sheet, and automatically protected by your own Google login. Your preferred AI assistant (Claude, ChatGPT, Gemini, Antigravity, etc.) updates the Sheet in conversation, and this web app displays live balances, spending, bills, insurance, and properties on your phone or computer.

### 60-second setup

1. **Open your private YourOS Google Sheet.**
   *(If you don't have one yet, import [`templates/your-os-starter.v1.xlsx`](../templates/your-os-starter.v1.xlsx) in Google Sheets via **File → Import → Upload → Create new spreadsheet**.)*
2. **Open Apps Script.**
   In your Sheet's top menu, click **Extensions → Apps Script**.
3. **Add the two dashboard files:**
   - Replace the contents of `Code.gs` with [`Code.gs`](Code.gs).
   - Click **+** next to *Files* → **HTML** → name it exactly `Dashboard` (so it becomes `Dashboard.html`) → paste the contents of [`Dashboard.html`](Dashboard.html).
   - Click **Save** (`Ctrl+S` / `Cmd+S`).
4. **Deploy privately:**
   - Click **Deploy → New deployment**.
   - Click the gear icon next to *Select type* → choose **Web app**.
   - Set **Execute as:** `Me`.
   - Set **Who has access:** `Only myself` *(important — keeps your data completely private!)*.
   - Click **Deploy** and authorize your own script *(if Google shows "This app isn't verified", click **Advanced → Go to ... (unsafe)** because it is your own private copy)*.
5. **Bookmark the Web App URL** on your phone's home screen and desktop browser!

> **Tip:** Fill in your Display name, Base currency (e.g. `EUR`, `USD`, `GBP`), and Owner key on the `Setup` tab of your Sheet—the dashboard reads them automatically.

---

## Ελληνικά

Τρέξε τον ιδιωτικό σου πίνακα YourOS **απευθείας μέσα από τον Google λογαριασμό σου** — **χωρίς Vercel, χωρίς GitHub, χωρίς API keys και χωρίς κόστος φιλοξενίας**.

Είναι **μόνο για ανάγνωση**, συνδεδεμένος απευθείας με το ιδιωτικό σου Google Sheet και προστατευμένος από τη δική σου σύνδεση Google. Ο AI βοηθός που προτιμάς (Claude, ChatGPT, Gemini, Antigravity κ.λπ.) ενημερώνει το Sheet στη συζήτηση και ο πίνακας δείχνει ζωντανά υπόλοιπα, έξοδα, υποχρεώσεις, ασφάλειες και ακίνητα σε κινητό και υπολογιστή.

### Εγκατάσταση σε 60 δευτερόλεπτα

1. **Άνοιξε το ιδιωτικό σου YourOS Google Sheet.**
   *(Αν δεν έχεις ακόμα, κάνε εισαγωγή του [`templates/your-os-starter.v1.xlsx`](../templates/your-os-starter.v1.xlsx) στο Google Sheets από **Αρχείο → Εισαγωγή → Μεταφόρτωση → Δημιουργία νέου υπολογιστικού φύλλου**.)*
2. **Άνοιξε το Apps Script.**
   Από το μενού του Sheet, πάτησε **Επεκτάσεις → Apps Script**.
3. **Πρόσθεσε τα δύο αρχεία:**
   - Αντικατάστησε το περιεχόμενο του `Code.gs` με το [`Code.gs`](Code.gs).
   - Πάτησε **+** δίπλα στο *Αρχεία* → **HTML** → ονόμασέ το ακριβώς `Dashboard` (ώστε να γίνει `Dashboard.html`) → επικόλλησε το [`Dashboard.html`](Dashboard.html).
   - Πάτησε **Αποθήκευση** (`Ctrl+S` / `Cmd+S`).
4. **Δημοσίευσε ιδιωτικά:**
   - Πάτησε **Ανάπτυξη → Νέα ανάπτυξη** (*Deploy → New deployment*).
   - Πάτησε το γρανάζι δίπλα στον τύπο → επέλεξε **Εφαρμογή ιστού** (*Web app*).
   - **Εκτέλεση ως:** `Εγώ` (*Me*).
   - **Ποιος έχει πρόσβαση:** `Μόνο εγώ` (*Only myself* — απαραίτητο για να παραμείνουν τα δεδομένα σου ιδιωτικά!).
   - Πάτησε **Ανάπτυξη** και δώσε άδεια στο δικό σου script *(αν η Google εμφανίσει «Η εφαρμογή δεν έχει επαληθευτεί», πάτησε **Σύνθετες ρυθμίσεις → Μετάβαση...** επειδή είναι το δικό σου ιδιωτικό αντίγραφο)*.
5. **Αποθήκευσε το URL** στην αρχική οθόνη του κινητού και στον browser σου!
