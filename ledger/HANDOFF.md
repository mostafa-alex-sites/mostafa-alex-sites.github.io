# Ledger app (دفتر الصيدلية) — handoff

## What it is
A single-page, offline Arabic (Egyptian) ledger for closing a pharmacy's day, in `ledger/`.
One user, on his own phone (installed APK or the home-screen link). No server, no account, nothing paid.

## Live and build
- App: https://mostafa-alex-sites.github.io/ledger/
- APK: https://mostafa-alex-sites.github.io/ledger/ledger.apk
- Source: this folder (`index.html`, `sw.js`, `manifest.webmanifest`, icons). Pushing to `main` publishes the repo root; Pages takes ~30 s.
- The APK is a small WebView wrapper around `assets/www/index.html` + `assets/www/sw.js`.

## Data model, in plain words
- Everything is one JSON blob on the device. Nothing leaves the phone.
- Storage (v3.3+): IndexedDB database `ledger-db` is the primary copy (`kv` store, key `state`, `{json, at}`);
  `localStorage['ledger.v1']` + `ledger.v1.at` stay as a fast mirror and are still the boot path. On boot the
  newer of the two wins, so clearing localStorage alone loses nothing. If the browser has no IndexedDB the
  app keeps working on localStorage alone.
- Backups (v3.3+): same database, `backups` store — last 12 auto snapshots (one per 2 min at most), last 7
  daily snapshots (taken when the app opens), last 3 pre-restore snapshots. Pruned automatically.
- Export/import (v3.3+): settings sheet → «نسخة احتياطية (ملف)» / «استرجاع من ملف». File shape is
  `{app,name,kind:'backup',v,exportedAt,data}`; import accepts that envelope or a bare state object, shows
  what is inside, asks for confirmation, snapshots the current data first, then reloads.
- In the APK the same two buttons go through `AndroidBridge` (SAF create-document / open-document) so the
  file lands where he chooses (Downloads); on the web they use a normal download and a file picker.
- Top level: `shiftNames` (3), `gamOpen` (opening جمعية balance, 11,000), `startHour` (9), `items` (the 33 expense items), `days` keyed `YYYY-MM-DD`, `current`.
- A day is `{start, income[], shifts[3], expenses[], carried, manual}`; a movement is `{id, item, amount, ts}`. فاضل = (start + income) + sum(shifts) − sum(expenses).
- Opening balance carries by itself (v3.3.2): when the app creates a new day, `start` = the previous recorded day's فاضل, `carried` = that day's key, `manual` = false, and the start card shows «مرحّل أوتوماتيك من فاضل …». `syncCarry()` runs inside `save()` so a change to a past day moves the carried balance forward through every later auto-carried day. Typing the opening balance by hand sets `manual: true` and stops the carry for that day. **Days saved before v3.3.2 are marked `manual: true` on load and are never recomputed** — do not weaken that rule.
- Income items (v3.3.3): `state.incItems` is a named list managed from the settings sheet («بنود الإيرادات»), and the income pad shows them as chips with a «+ بند جديد» chip for a typed name. Every income carries an item; an empty name (or the old placeholder «إيراد») is stored as «إيراد عام» so nothing is lost. The income card prints a per-item breakdown when a day has more than one item.
- Transfer from the جمعية (v3.3.3): «⇄ تحويل من الجمعية» writes an income row with `kind: 'transfer'`. It counts once in الفاضل (the cash is in the drawer), is excluded from «إجمالي الإيرادات» (`totals().incOnly`), and is subtracted from the جمعية balance inside `gam3eya()`. «خلّيه تحويل من الجمعية» in the income edit sheet converts an existing income row into a transfer — that is the fix for money recorded as income while it was really taken out of the pool. Transfers never appear in the income item list.
- The transfer pad (v3.3.4) prints the pool balance and what it becomes while typing, and asks before a transfer that would take the pool below zero. The income name field must NOT call enterBrowse() — browse mode hides the keypad, which made the pad look like it closed.
- Income name is optional (v3.3.1): the pad prefills «إيراد» and an empty name falls back to it, so «احفظ» never refuses an income.
- Day boundary is 9 AM: anything logged before 09:00 counts on the previous day, so a close as late as 5 AM still lands on the right day. Editable in settings.
- The three shifts are three plain amounts typed per day. A shift is only a tag, never a gate.
- جمعية works both ways: as an expense it raises the جمعية balance and lowers فاضل; as income (borrowing) it lowers the balance and raises فاضل. Balance = 11,000 opening + expense-جمعية − income-جمعية.
- All 33 items are expense-type by default (the pharmacy pays out). The item list is editable, and a new name typed in the pad persists.

## Rules that must not break
- The ledger stays free of gating. No shift, no attendance, nothing may block logging money or add a tap.
- The bottom bar auto-hides after 4 s (6 s when it carries an undo) and a tap dismisses it.
- The pad stays usable with the keyboard open: item strip height-capped and scrollable, keypad fixed, sheet and save button above the keyboard.
- Hardware back pops one sheet at a time (WebView `onBackPressed` → `history.back()` + `popOverlay`).
- Typing an item filters the list live (diacritics and همزة-insensitive substring) and offers «+ بند جديد: <typed>».
- In-app confirm dialogs only, never `window.confirm` / `window.prompt`.

## Cancelled — do not rebuild
- An employees/salaries section and an attendance-per-shift section were both cancelled by the user on Dec 11, 2026 («الغى الفكرة و رجعيلى الداتا زى ماهى»). v3.0/v3.1 shipped a «تسجيل حضور» card and v3.2 removed it. Do not bring it back unless he asks again.
- v3.2 preserves legacy fields in the stored JSON (an old `sh` on a movement, an old `attendance` key) and simply does not show them. `keepExtra` in `load()` / `save()` does that: never strip unknown keys, and never rewrite his stored data.

## Version history
1.0 first ledger with the big keypad · 1.1 the 33 items · 1.2 income list, fixed keypad · 1.3 item search · 1.4 جمعية totals · 1.5 جمعية opening 11,000 + balance · 1.6 9 AM day start · 1.7 جمعية in both directions · 1.8 edit/delete any movement, رجوع in every sheet · 1.9 clean edit pad + hardware back · 2.0 live item suggestions, all-items list, keyboard-aware sheet · 3.0 attendance section added · 3.1 bottom bar auto-hides and dismisses · 3.2 attendance removed again: the 2.0 ledger plus the 3.1 bar. (A v4.0 employees build existed locally and was never published.)

## Building the APK
- Needs build-tools r34 + platform-33 `android.jar` (no full SDK), `ecj` instead of javac, and the signing key.
- Java: `src/com/mostafa/ledger/MainActivity.java` — WebView wrapper, `assets/www/*` served through
  `shouldInterceptRequest` for `https://ledger.local/*`, `onBackPressed` → `history.back()`, and an
  `AndroidBridge` (`saveFile`, `pickFile`) for the backup/restore file dialogs. Keep the bridge defensive:
  every handler is wrapped in try/catch so a failure can only break the file dialog, never the app.
- Signing key: `dawaya.jks`, alias `dawaya`, certificate SHA-256 `F4:28:4A:42:09:EB:23:C2:62:C7:AC:32:91:49:3F:DB:CF:1D:54:D6:00:76:7D:E4:2B:E1:FB:42:8B:E5:FE:AF`.
- Where the key is kept: the user's own Google Drive, in a private folder named `Ledger app signing key` (owner-only, not shared). The keystore password is in his vault. Neither the key nor its password belongs in this repo.
- Keep that key: without it a new APK will not install over the installed one, and the user would have to uninstall and lose his ledger data.
- Bump `versionCode` and `versionName` in `AndroidManifest.xml` and `CACHE` in `sw.js` on every release, copy `index.html` and `sw.js` into `assets/www/`, build, then confirm the packaged `assets/www/index.html` md5 matches the repo file.

## Before shipping a change
- Serve the folder and drive it at 720x1600 with the keyboard open: suggestions appear while typing, the sheet and its save button stay above the keyboard, the pad never scrolls out of view.
- Check the numbers: seed a known state, then compare before and after — expense count and total, income count and total, opening balance, shift totals, جمعية balance, فاضل. They must be identical except for what you deliberately changed.
- Confirm the packaged APK's `index.html` md5 equals the repo file, and poll the live URL for a marker string until the new file is served.
