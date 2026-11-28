# מעקב קלוריות — Calorie Tracker

A Hebrew (RTL) app for tracking calories and macros. It has no backend: all data is stored in the browser's `localStorage`.

## Run
Open `index.html` in a browser (double-click is fine), or serve the folder:
```
python3 -m http.server 8000   # then open http://localhost:8000
```
Logic tests: `node test.js`

## Files
- `index.html` – markup (home, calendar, add-meal and settings dialogs)
- `style.css` – dark, mobile-first theme
- `app.js` – logic + UI (pure functions at the top are shared with `test.js`)

## Goal rule
A day is **green** when calories are within ±tolerance% of the target (default ±10%) **and**, if enabled, protein ≥ the protein target. A day with entries that misses this is **red**. A day with no entries stays neutral. You can change the tolerance and the protein requirement in הגדרות (Settings).

## Storage keys
`calories_tracker.targets`, `calories_tracker.meals`. If either holds corrupt JSON, the app falls back to the defaults (2900 kcal / 150 g protein / 75 g fat / 405 g carbs).
