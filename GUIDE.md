# How AURA is built — guide for making changes

Paste this file into any AI assistant (ChatGPT, Gemini, Claude, Copilot) **before** asking it to change AURA, then paste only the file you want changed.
For how the pieces run day to day (news job, backups, warnings, keys), see **README.md**.

## The basics

- AURA is a plain website: HTML, CSS and JavaScript. No build step, no framework install.
- Scripts are **classic scripts** loaded in order by `index.html` (not modules). Top-level `const`/`let`/functions in one file are visible to the files loaded after it.
- Every change you commit on GitHub goes live in about a minute. If the installed app shows an old version, close and reopen it (or reload).

## Files

All files sit side by side in the top folder of the repo.

| File | What it does |
|---|---|
| `index.html` | All the page layout: header, tabs and every panel (Today, Looking Ahead, Workout, …). Loads everything else in order. |
| `aura.css` | All of AURA's styles (colors, cards, tabs, layout, phone sizes). |
| `firebase-config.js` | Your Firebase project settings. |
| `aura-cloud.js` | Connects AURA to Firebase: sign-in screen, data storage, backup import, offline mode, app install, and Gemini calls (`use("mcp")`, key at `config/gemini`). **Rarely needs changes.** |
| `health.js` | The **Needs a fix** card on Today: reads `state/health` (written by the news and backup jobs) and records whether the app's Gemini calls work. |
| `aura-core.js` | The main AURA app: Today, reminders/inbox, assignments, calendar & events (Looking Ahead), habits, books, quotes, search, tabs. |
| `workout.js` | The Workout tab: weekly plan, today's sets/reps, check-offs, weights and "last time" hints (saved in `workouts`). |
| `syllabus.js` | Syllabus drop box: Gemini reads a syllabus and proposes assignments. |
| `buffer.js` | The optional 0/1/2-day "finish early" buffer for non-exam assignments. |
| `budget-ai.js` | The **Ask Money** tab (Gemini chat about your money, history in `askmoney/chat`; shows the key box when the key is missing or rejected). |
| `internship.js` | The **Internship** tab: *Before* (Houlihan Lokey prep plan: courses, module check-offs, study hours, pace) and *During* (tasks, networking, weekly log, deals), plus its Today card and Reminders rows. Data in `intern/plan`, `studylog`, `itasks`, `contacts`, `weeklog`, `deals`. |
| `notify.js` | The **Notifications** card at the bottom of Today: turns iPhone alerts on/off for a device (`push/<id>`), makes the push keys (`config/vapid`), saves your choices (`config/notify`) and the test button (`config/notifytest`). `sw.js` shows the alerts. |
| `quote-fallback.js` | Shows a Stoic quote even if the morning job hasn't added today's yet. |
| `money-engine.js` | Money math only: balances, commitments, buckets, budgets, available balance. Amounts are integer **cents**. |
| `money-storage.js` | How Money data is saved (in chunks, synced). |
| `money-app.js` | Money tab screens: the account bubbles, forms, buckets, history, settings. Uses Preact + `htm` templates. |
| `money-glue.js` | Puts the Money app inside AURA's Money tab and the money card on Today. |
| `money-excel-import.js`, `money-demo-data.js` | Excel import and demo data for Money. |
| `studio.js` | The old 3D Studio office. **Not loaded any more** (the tab was removed); kept only in case it comes back. |
| `event-times.js`, `event-endhint.js` | Time pickers for events. |
| `refresh.js` | Pull-to-refresh. |
| `backup.js` | The "Back up all data" button. |
| `news-job.mjs`, `news-sources.json`, `quotes-library.json` | The daily 6 AM GitHub Actions job (news, alerts, summaries, quote) and its settings. Runs on GitHub, not in the app. |
| `notify-job.mjs`, `.github/workflows/notify.yml` | The every-10-minutes GitHub job that sends iPhone notifications. Remembers what it sent in `state/notified`. |
| `.github/workflows/news.yml` | When the news job runs, plus the keep-alive step. |
| `sw.js`, `manifest.webmanifest`, `icon-*.png` | Makes AURA installable and work offline. |

## How data is saved

AURA code talks to storage through `window.claude.use("db")` (the name stayed from the Claude version). `aura-cloud.js` turns it into **Firebase Firestore**, stored under `u/<your user id>/…`. The API:

```js
const DB = await window.claude.use("db");
DB.collection("inbox").add({ title: "Call mom", date: "2026-12-20" });   // new item
DB.doc("inbox/" + id).update({ done: true });                             // change fields
DB.doc("inbox/" + id).delete();                                           // remove
DB.collection("inbox").onSnapshot(s => s.docs.map(d => ({ id: d.id, ...d.data() }))); // live list
```

Collections in use: `inbox` (reminders), `assignments`, `events`, `books`, `quotes`, `stories` and `alerts` (news), `workouts`, `askmoney`, `networth`, `intern`, `studylog`, `itasks`, `contacts`, `weeklog`, `deals`, `push`, `config/notify`, `config/vapid`, `habits/…`, `prefs/tabs` (tab order), `caledits/main`, `config/gemini` (your Gemini key), `state/…` (`state/brief`, `state/health`, `state/alertfeeds`, …), and `data/users/<id>/…` (Money records and the monthly budget).

The weekly backup in the private `aura-backups` repo finds every collection by itself, so new ones are backed up automatically.

## Recipes

**Add a new section to Today**
1. In `index.html`, find `<section class="panel" id="v-today"` and add your HTML (copy the structure of an existing `card`).
2. In `aura-core.js`, add a `renderMyThing()` function and call it where the others are called (e.g. inside the `live(...)` callbacks), or once at startup.

**Add a new tab**
1. In `index.html`, add a button next to the others: `<button role="tab" data-v="mytab" aria-selected="false">My tab</button>`.
2. Add a panel: `<section class="panel" id="v-mytab" hidden> … </section>`.
3. The existing `show(v)` function switches tabs by these names.

**Store something new**
Use a new collection name, e.g. `DB.collection("goals")`. No setup needed: Firestore creates it on first write. Add the name to the `COLS` list in `backup.js` so the manual backup button includes it (the weekly backup picks it up on its own).

**Change colors or spacing**
Edit `aura.css`. Colors are CSS variables at the top (`:root { --… }`).

## Testing a change before going live (optional)

On your computer, in the AURA folder: `python3 -m http.server 8000`, then open `http://localhost:8000`. It uses your real Firebase data, so be careful with deletes.
