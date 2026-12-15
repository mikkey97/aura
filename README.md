# AURA: how it works and how to keep it running

AURA runs entirely on your own free accounts. **Nothing here depends on Claude.** This page explains each moving part, what to do when Today shows a warning, and how to change AURA with any AI assistant.

- **App:** https://mikkey97.github.io/aura/ (installed as an app in Chrome on the Mac and on the iPhone home screen)
- **Code:** this repo, `mikkey97/aura` (public). Your data is **not** in here.
- **Data:** Supabase project **"AURA"** (`moxdmsustizcbbuaszvn`, free plan, no daily read limit), table `docs`, signed in with your AURA email and password. Row-level security means only your account can read or write it. Each device keeps its own copy, so AURA opens instantly and works offline (saving needs a connection).
  - Storage code: `aura-cloud-sb.js` (app) and `supa.mjs` (GitHub jobs). Settings: `supabase-config.js` (the publishable key is meant to be public).
  - Moved from Firebase on Dec 15, 2026. The old Firebase project and code (`aura-cloud.js`, `firebase-config.js`, branch `pre-supabase`) are kept as a fallback: to go back, point the two storage script tags in `index.html` at them again.
  - New sign-ups are turned off in Supabase (Authentication → Sign In / Providers), so nobody else can create an account.
- **Backups:** the private repo **`mikkey97/aura-backups`**. Only you can see it.

---

## The moving parts

| Part | Where it lives | What it does | What it needs |
|---|---|---|---|
| **The app** | GitHub Pages (this repo) | Every tab: Today, Looking Ahead, Assignments, Workout, Money, Ask Money, Books, Habits, News | Nothing. A commit goes live in about a minute. |
| **Your data** | Firebase Firestore | Saves everything and syncs phone and laptop. Works offline and syncs later. | Your AURA email and password |
| **Daily news + Stoic quote** | `news-job.mjs`, run by **GitHub Actions** (Actions tab → *AURA daily news*) | Every morning around 6 AM ET: Google News searches (`news-sources.json`), your Google Alerts feeds, Torsten Slok, Morning Brew, short Gemini summaries, and one quote from `quotes-library.json` | Repo secrets `AURA_EMAIL`, `AURA_PASSWORD`, `GEMINI_API_KEY` |
| **The 6 AM trigger** | **cron-job.org** (your account) | Starts the news job at exactly 6:00 AM ET. GitHub's own schedule (6, 7, 8 and 10 AM) is the backup if it's late. | GitHub token **"AURA 6am"**, which expires about Dec 2027. GitHub emails you before it does. |
| **Weekly backup** | private repo `aura-backups`, run by **GitHub Actions** | Every Sunday around 3 AM ET it saves *everything* into `backups/AURA backup YYYY-MM-DD.json` and keeps the newest 12. | Secrets `AURA_EMAIL`, `AURA_PASSWORD` in **that** repo |
| **Gemini (AI)** | Your own free Google AI Studio key | The syllabus reader and Ask Money in the app, plus the news summaries | The key, saved in AURA (Ask Money) and as the `GEMINI_API_KEY` secret here |
| **iPhone notifications** | `notify-job.mjs`, run by **GitHub Actions** every 10 minutes (Actions tab → *AURA notifications*) | Morning summary, event alerts, midday reminder/bill nudges and internship alerts, sent to the devices you turned on at the bottom of **Today → Notifications** | The same `AURA_EMAIL` / `AURA_PASSWORD` secrets. Push keys are made on your phone and kept in your Firebase (`config/vapid`). |
| **Health check** | `health.js` | Shows a **Needs a fix** card at the top of Today when one of the parts above breaks. It shows nothing when all is well. | Nothing |
| **Keep-alive** | last step of the news job | GitHub turns off scheduled jobs in a public repo after 60 days without a commit. If nothing has been committed for 45 days, the job adds an empty commit so the news never stops. | Nothing |

---

## If Today shows a warning

Each warning has **Hide for today**. If the problem is still there tomorrow, it comes back.

### "News hasn't updated today" or "This morning's news update failed"
1. Open this repo → **Actions** → **AURA daily news** → click the newest run. The red step shows the error.
2. Match the error:
   - **`Sign-in failed` / `INVALID_PASSWORD`**: you changed your AURA password. Go to **Settings → Secrets and variables → Actions**, edit `AURA_PASSWORD`, and paste the new one. Do the same in `aura-backups`.
   - **No run at all today**: the cron-job.org job or its GitHub token may have stopped. Log in to cron-job.org and check the job's history. If it says 401, make a new token (github.com/settings/personal-access-tokens → *Only select repositories*: `aura` → *Actions: Read and write*) and paste it into the job's `Authorization` header as `Bearer <token>`.
   - **The workflow says "disabled"**: press **Enable workflow** on the Actions page.
3. To test, press **Run workflow** on the same page. Reopen AURA after a minute or two.

### "Gemini key isn't working…"
Your key was deleted, expired, or hit a permanent block. (When Gemini is only *busy*, AURA doesn't warn you. Wait a minute instead.)
1. Go to **aistudio.google.com → Get API key** and create a new free key.
2. **In the app:** open **Ask Money** and ask anything. A *Paste your Gemini key* box appears. Paste the key and press **Save key**.
3. **For the news summaries:** in this repo, go to **Settings → Secrets and variables → Actions** and update `GEMINI_API_KEY`.

### "Notifications haven't run" or "Notifications failed to send"
1. Open this repo → **Actions** → **AURA notifications** and look at the newest run. If it says "disabled", press **Enable workflow**.
2. `Sign-in failed` means the `AURA_PASSWORD` secret is out of date (see above).
3. If alerts stopped only on your iPhone: open AURA from the Home Screen → bottom of **Today** → **Notifications** → **Turn off on this device**, then **Turn on for this iPhone** again. Also check **Settings → Notifications → AURA** is allowed.

### "Weekly backups aren't running yet", "the last backup failed" or "your last backup was N days ago"
1. Open **`mikkey97/aura-backups` → Actions → AURA weekly backup** and look at the newest run.
2. The usual causes are a changed password (update `AURA_PASSWORD` there) or a workflow GitHub disabled (press **Enable workflow**).
3. Press **Run workflow** to back up now. The warning clears when it finishes.

---

## Restoring from a backup

Use this if data goes missing, something gets overwritten, or you move AURA to a new Firebase project.

1. Open **`mikkey97/aura-backups` → `backups`** and click the newest file (or the last one from before the problem).
2. Click **Download raw file** (the download icon).
3. In AURA, scroll to the bottom of **Today** → **Import backup**, and choose that file.

Importing **adds back and overwrites** items with what's in the file. It doesn't delete anything you've added since. For a manual copy any time, use **Back up all data** at the bottom of Today. It uses the same format.

---

## Changing AURA without Claude

1. Open **GUIDE.md** in this repo and paste it into any AI assistant (ChatGPT, Gemini, Claude's free plan, Copilot).
2. Say what you want changed, then paste the one file it asks for.
3. On GitHub, open that file → pencil icon ✏️ → replace the text → **Commit changes**.
4. Wait about a minute, then close and reopen AURA.

**Easy changes you can make by hand:**
- **Add or remove a news search:** edit `news-sources.json`. Each entry has a `name` and a Google News `q` search.
- **Add Google Alerts:** in AURA, use **Today → Manage alerts** and paste the alert's RSS link.
- **Add Stoic quotes:** add entries to `quotes-library.json` in the same shape as the others.
- **Undo a bad change:** open the file → **History** → open the last good version → copy it back. Or ask an AI for help with `git revert`.

---

## Rebuilding from scratch (only if Firebase or GitHub is ever lost)

1. **Firebase:** console.firebase.google.com → create a project → **Authentication**: turn on Email/Password → **Firestore**: create the database → paste `firestore.rules` into Rules and publish → **Project settings → Your apps → Web** → copy the settings into `firebase-config.js`.
2. **GitHub Pages:** repo **Settings → Pages** → Deploy from branch **main** / **(root)**.
3. Open AURA, create your account with the same email, then **Import backup** with your newest file from `aura-backups`.
4. Re-add the repo secrets (`AURA_EMAIL`, `AURA_PASSWORD`, `GEMINI_API_KEY`), and update `FIREBASE_API_KEY` and `FIREBASE_PROJECT_ID` in both workflow files.
