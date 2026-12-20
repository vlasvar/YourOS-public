# YourOS Built-in Glass Dashboard (Google Apps Script)

[English](#english) · [Ελληνικά](#ελληνικά)

## English

Run your private YourOS glass dashboard **directly inside your Google account**—with **zero Vercel, zero GitHub setup, zero API keys, no `.xlsx` download, and \$0 hosting cost**.

It is bound directly to your private Google Sheet and locked to your own Google login. On a brand-new blank Sheet (`sheets.new`), it includes a **1-click Welcome Setup** that builds all 14 YourOS tabs and 11 named ranges automatically. On an existing YourOS Sheet, it opens straight into your read-only dashboard without touching a single cell.

### 60-second setup

1. **Open a private Google Sheet:**
   - **Starting fresh?** Click **[sheets.new](https://sheets.new)** (creates a brand-new private Google Sheet in your Drive—keep sharing **Restricted**).
   - **Already have a YourOS Sheet?** Open your existing private Sheet.
2. **Open Apps Script:**
   In the Sheet's top menu, click **Extensions → Apps Script**.
3. **Add the two dashboard files:**
   - Replace the contents of `Code.gs` with [`Code.gs`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Code.gs).
   - Click **+** next to *Files* → **HTML** → name it exactly `Dashboard` (so it becomes `Dashboard.html`) → paste [`Dashboard.html`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Dashboard.html).
   - Click **Save** (`Ctrl+S` / `Cmd+S`).
4. **Deploy privately:**
   - Click **Deploy → New deployment**.
   - Click the gear icon next to *Select type* → choose **Web app**.
   - Set **Execute as:** `Me`.
   - Set **Who has access:** `Only myself` *(important — keeps your data completely private!)*.
   - Click **Deploy** and authorize your own script *(if Google shows "This app isn't verified", click **Advanced → Go to ... (unsafe)** because it is your own private copy)*.
5. **Open & bookmark your Web App URL** on your phone's home screen and desktop browser!
   - If you started from a blank `sheets.new` Sheet, fill in your name, currency, and pay cycle on the welcome card and click **Create my YourOS Sheet**—done!

---

## Ελληνικά

Τρέξε τον ιδιωτικό σου πίνακα YourOS **απευθείας μέσα από τον Google λογαριασμό σου** — **χωρίς Vercel, χωρίς GitHub, χωρίς API keys, χωρίς κατέβασμα `.xlsx` και χωρίς κόστος**.

Συνδέεται απευθείας με το ιδιωτικό σου Google Sheet και κλειδώνει στον δικό σου Google λογαριασμό. Σε ένα νέο κενό Sheet (`sheets.new`), εμφανίζει **εγκατάσταση με 1 κλικ** που δημιουργεί αυτόματα και τις 14 καρτέλες YourOS και τα 11 named ranges. Σε υπάρχον YourOS Sheet, ανοίγει απευθείας μόνο για ανάγνωση χωρίς να αλλάξει κανένα κελί.

### Εγκατάσταση σε 60 δευτερόλεπτα

1. **Άνοιξε ένα ιδιωτικό Google Sheet:**
   - **Ξεκινάς από την αρχή;** Άνοιξε το **[sheets.new](https://sheets.new)** (δημιουργεί νέο ιδιωτικό Sheet στο Drive σου — κράτησέ το **Περιορισμένο**).
   - **Έχεις ήδη YourOS Sheet;** Άνοιξε το υπάρχον ιδιωτικό σου Sheet.
2. **Άνοιξε το Apps Script:**
   Από το μενού του Sheet, πάτησε **Επεκτάσεις → Apps Script**.
3. **Πρόσθεσε τα δύο αρχεία:**
   - Αντικατάστησε το περιεχόμενο του `Code.gs` με το [`Code.gs`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Code.gs).
   - Πάτησε **+** δίπλα στο *Αρχεία* → **HTML** → ονόμασέ το ακριβώς `Dashboard` (ώστε να γίνει `Dashboard.html`) → επικόλλησε το [`Dashboard.html`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Dashboard.html).
   - Πάτησε **Αποθήκευση** (`Ctrl+S` / `Cmd+S`).
4. **Δημοσίευσε ιδιωτικά:**
   - Πάτησε **Ανάπτυξη → Νέα ανάπτυξη** (*Deploy → New deployment*).
   - Πάτησε το γρανάζι δίπλα στον τύπο → επέλεξε **Εφαρμογή ιστού** (*Web app*).
   - **Εκτέλεση ως:** `Εγώ` (*Me*).
   - **Ποιος έχει πρόσβαση:** `Μόνο εγώ` (*Only myself* — απαραίτητο για να παραμείνουν τα δεδομένα σου ιδιωτικά!).
   - Πάτησε **Ανάπτυξη** και δώσε άδεια στο δικό σου script *(αν η Google εμφανίσει «Η εφαρμογή δεν έχει επαληθευτεί», πάτησε **Σύνθετες ρυθμίσεις → Μετάβαση...** επειδή είναι το δικό σου ιδιωτικό αντίγραφο)*.
5. **Άνοιξε & αποθήκευσε το URL** στην αρχική οθόνη του κινητού και στον browser σου!
   - Αν ξεκίνησες από κενό `sheets.new`, βάλε όνομα, νόμισμα και κύκλο πληρωμής στην κάρτα καλωσορίσματος και πάτησε **Create my YourOS Sheet** — έτοιμο!
