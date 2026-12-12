# AURA — standalone version

Your AURA dashboard, running on your own free accounts: **GitHub Pages** hosts the app and **Firebase** stores your data and syncs it between your phone and laptop. Nothing here depends on Claude.

Setup takes about 20 minutes, once.

---

## Step 1 — Back up your data from the old AURA (do this before your Claude plan ends)

1. Open the old AURA on Claude.
2. On **Today**, scroll to the bottom and press **Back up all data**.
3. Keep the downloaded file (`AURA backup YYYY-MM-DD.json`). You'll import it in step 5.

Tip: do this again right before you switch, so the backup has your latest entries.

## Step 2 — Create your Firebase project (free)

1. Go to **console.firebase.google.com** → **Create a project** → name it `aura` → you can turn off Google Analytics → **Create**.
2. **Turn on sign-in:** left menu **Build → Authentication → Get started → Email/Password → Enable → Save**.
3. **Create the database:** left menu **Build → Firestore Database → Create database** → pick a location near you (e.g. `nam5 (United States)`) → **Start in production mode** → **Create**.
4. **Paste the security rules:** in Firestore, open the **Rules** tab, replace everything with the contents of `firestore.rules` from this folder, change `YOUR_EMAIL` to the email you'll sign in with (lowercase), and press **Publish**.
5. **Get your settings:** gear icon ⚙ → **Project settings** → under *Your apps* press the **</>** (Web) button → nickname `aura` → **Register app**. Firebase shows a `firebaseConfig = { ... }` block.
6. Open `firebase-config.js` in this folder and replace each `PASTE_...` value with the matching value from that block.

These settings are not secret. Your data is protected by the rules from step 4: only you, signed in with your email, can read or write it.

## Step 3 — Put AURA on GitHub Pages (free)

1. On **github.com**, create a new **public** repository named `aura` (no README).
2. Upload every file and folder from this folder (on the repo page: **Add file → Upload files**, drag everything in, then **Commit changes**).
3. Repo **Settings → Pages** → *Source*: **Deploy from a branch** → Branch: **main** / **(root)** → **Save**.
4. After a minute your app is live at **`https://YOUR-GITHUB-NAME.github.io/aura/`**.

## Step 4 — Create your AURA account

Open your new link → type your email (the same one you put in the rules) and a password → **Create account**.
On every other device you'll press **Sign in** with the same email and password.

Optional, for extra safety: after creating your account, in Firebase go to **Authentication → Settings → User actions** and turn off **Enable create (sign-up)**, so nobody can make new accounts.

## Step 5 — Import your data

Right after creating your account AURA asks for your backup file. Choose the file from step 1 → **Import backup**. Everything comes over: money (including buckets and budgets), assignments, events, reminders, habits, books and settings.

(Later you can import again from **Today → bottom → Import backup**.)

## Step 6 — Install it as an app

- **Mac / Windows (Chrome or Edge):** open your AURA link → the **Install** icon at the right end of the address bar (or menu ⋮ → *Cast, save and share → Install page as app*). AURA opens in its own window with its icon, like the old AURA app.
- **Mac (Safari):** **File → Add to Dock**.
- **iPhone (Safari):** **Share → Add to Home Screen**.
- **Android (Chrome):** menu ⋮ → **Add to Home screen / Install app**.

Once the new app works, you can remove the old Claude AURA app from your computer.

---

## What's different from the Claude version

- **Same:** Today, Money (balances, buckets, budgets, upcoming expenses), Workout, Studio, Looking Ahead, assignments, habits, reminders, books, search.
- **Not included:** things that needed Claude or AI — the morning brief, Claude-written summaries, automatic news and markets updates, and reading syllabi automatically (add assignments by hand instead).
- **Works offline:** you can open AURA and see your data without internet; changes sync when you're back online.

## Backups

Every so often, press **Back up all data** on Today and keep the file somewhere safe (Google Drive, iCloud).

## Changing or adding things

See **GUIDE.md**.
