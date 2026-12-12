# How AURA is built — guide for making changes

Paste this file into any AI assistant (ChatGPT, Gemini, Claude, Copilot) **before** asking it to change AURA, then paste only the file you want changed.

## The basics

- AURA is a plain website: HTML, CSS and JavaScript. No build step, no framework install.
- Scripts are **classic scripts** loaded in order by `index.html` (not modules). Top-level `const`/`let`/functions in one file are visible to the files loaded after it.
- Every change you commit on GitHub goes live in about a minute. If the installed app shows an old version, close and reopen it (or reload).

## Files

| File | What it does |
|---|---|
| `index.html` | All the page layout: header, tabs and every panel (Today, Looking Ahead, Workout, Studio, …). Loads everything else in order. |
| `css/aura.css` | All of AURA's styles (colors, cards, tabs, layout, phone sizes). |
| `firebase-config.js` | Your Firebase project settings. |
| `aura-cloud.js` | Connects AURA to Firebase: sign-in screen, data storage, backup import, offline mode, app install. **Rarely needs changes.** |
| `js/aura-core.js` | The main AURA app: Today, reminders/inbox, assignments, calendar & events (Looking Ahead), habits, books, quotes, search, tabs. |
| `js/workout.js` | The Workout tab (weekly plan). |
| `js/syllabus.js` | Syllabus upload box (needs AI, inactive in this version). |
| `js/money-engine.js` | Money math only: balances, commitments, buckets, budgets, available balance. Amounts are integer **cents**. |
| `js/money-storage.js` | How Money data is saved (in chunks, synced). |
| `js/money-app.js` | Money tab screens: the account bubbles, forms, buckets, history, settings. Uses Preact + `htm` templates. |
| `js/money-glue.js` | Puts the Money app inside AURA's Money tab and the money card on Today. |
| `js/money-excel-import.js`, `js/money-demo-data.js` | Excel import and demo data for Money. |
| `js/studio.js` | The 3D Studio office (Three.js): rooms, agents, walking, budget keeper. |
| `js/event-times.js`, `js/event-endhint.js` | Time pickers for events. |
| `js/refresh.js` | Pull-to-refresh. |
| `js/backup.js` | The "Back up all data" button. |
| `sw.js`, `manifest.webmanifest`, `icons/` | Makes AURA installable and work offline. |

## How data is saved

AURA code talks to storage through `window.claude.use("db")` (the name stayed from the Claude version). `aura-cloud.js` turns it into **Firebase Firestore**, stored under `u/<your user id>/…`. The API:

```js
const DB = await window.claude.use("db");
DB.collection("inbox").add({ title: "Call mom", date: "2026-12-20" });   // new item
DB.doc("inbox/" + id).update({ done: true });                             // change fields
DB.doc("inbox/" + id).delete();                                           // remove
DB.collection("inbox").onSnapshot(s => s.docs.map(d => ({ id: d.id, ...d.data() }))); // live list
```

Collections in use: `inbox` (reminders), `assignments`, `events`, `books`, `quotes`, `habits/…`, `prefs/tabs` (tab order), `caledits/main`, `state/…`, and `data/users/<id>/…` (Money records and the monthly budget).

## Recipes

**Add a new section to Today**
1. In `index.html`, find `<section class="panel" id="v-today"` and add your HTML (copy the structure of an existing `card`).
2. In `js/aura-core.js`, add a `renderMyThing()` function and call it where the others are called (e.g. inside the `live(...)` callbacks), or once at startup.

**Add a new tab**
1. In `index.html`, add a button next to the others: `<button role="tab" data-v="mytab" aria-selected="false">My tab</button>`.
2. Add a panel: `<section class="panel" id="v-mytab" hidden> … </section>`.
3. The existing `show(v)` function switches tabs by these names.

**Store something new**
Use a new collection name, e.g. `DB.collection("goals")`. No setup needed: Firestore creates it on first write. Add the name to the `COLS` list in `js/backup.js` so backups include it.

**Change colors or spacing**
Edit `css/aura.css`. Colors are CSS variables at the top (`:root { --… }`).

## Testing a change before going live (optional)

On your computer, in the AURA folder: `python3 -m http.server 8000`, then open `http://localhost:8000`. It uses your real Firebase data, so be careful with deletes.
