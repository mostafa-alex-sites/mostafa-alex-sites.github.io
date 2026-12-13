# Ledger app (دفتر الصيدلية) — handoff

## What it is
A single-page, offline Arabic (Egyptian) ledger for closing a pharmacy's day, in `ledger/`.
One user (Mostafa), on his own phone (installed APK or the home-screen link). No server, no account, nothing paid.
He uses it during his shift, on the phone, with one hand, sometimes at 2 AM.

## Live and build
- App: https://mostafa-alex-sites.github.io/ledger/
- APK: https://mostafa-alex-sites.github.io/ledger/ledger.apk
- Source: this folder (`index.html`, `sw.js`, `manifest.webmanifest`, icons). Pushing to `main` publishes the repo
  root; GitHub Pages takes ~30–60 s.
- The APK is a small WebView wrapper around `assets/www/index.html` + `assets/www/sw.js`.
- Current version: **3.3.6** (APK `versionCode 22`). `CACHE` in `sw.js` is `ledger-v21`.

## Storage on the device (v3.3+)
- Everything is one JSON blob on the device. Nothing leaves the phone.
- IndexedDB database `ledger-db` is the primary copy (`kv` store, key `state`, value `{json, at}`);
  `localStorage['ledger.v1']` + `ledger.v1.at` stay as a fast mirror and are still the boot path.
  `storeInit()` compares `at` on boot and the newer copy wins, so clearing localStorage alone loses nothing.
  No IndexedDB → the app keeps working on localStorage alone.
- On every boot `storeInit()` writes the live state into IndexedDB even if the app did not save at boot, so a
  phone that already had data in localStorage (before v3.3) migrates on the first open and gets a daily backup.
- Backups: same database, `backups` store — last 12 auto snapshots (one per 2 min at most), last 7 daily
  snapshots (taken when the app opens), last 3 pre-restore snapshots. Pruned automatically in `appDbPrune()`.
- Export/import: settings sheet → «نسخة احتياطية (ملف)» / «استرجاع من ملف». File shape
  `{app,name,kind:'backup',v,exportedAt,data}`; import accepts that envelope or a bare state object, shows what
  is inside («1 يوم · 1 مصروف · 0 إيراد»), confirms in-app, snapshots the current data first, then reloads.
- In the APK the same two buttons go through `AndroidBridge` (SAF `ACTION_CREATE_DOCUMENT` / `ACTION_OPEN_DOCUMENT`)
  so the file lands where he chooses; on the web they use a normal download and a file picker.
- Uninstalling the app (or Android "Clear storage") still wipes everything, backups included. The exported file
  is the only recovery path for a reinstall. Updating the APK keeps the data (same package, same key).

## Data model
- Top level: `v`, `shiftNames` (3), `gamOpen` (opening جمعية balance), `startHour` (9), `items` (33 expense items,
  `{name,type}`), `incItems` (income item names), `days` keyed `YYYY-MM-DD`, `current`.
- A day: `{date, start, income[], shifts[3], expenses[], carried, manual}`.
- A movement: `{id, item, amount, ts}`; an income row may also carry `kind: 'transfer'`.
- An **expense** row may carry `shf: 0 | 1 | 2` — the shift index it belongs to (v3.3.6). Nothing else
  stores a shift. An expense without a valid `shf` is «بدون شفت» (all rows written before v3.3.6, and any
  row he never tagged). The old `sh` field that v3.0 attendance left on some rows is **not** read as a
  shift; only `shf` is, and only when it is exactly 0, 1 or 2.
- Unknown keys are preserved (`keepExtra` in `load()`/`save()`): never strip fields from his stored JSON, and never
  rewrite his data on load.

## The arithmetic — exact, do not "improve" it
Per day `d`, with `totals(d)`:

- `inc` = Σ `d.income[].amount` — **everything that came into the drawer**, transfers included.
- `tr` = Σ amounts of rows with `kind === 'transfer'`.
- `incOnly` = `inc − tr` — this is what the card calls **«إجمالي الإيرادات»** (revenue only, no transfers).
- `left` = `d.start + inc` — «إجمالي اللي على الشمال».
- `net` = `left + Σd.shifts − Σd.expenses` — **الفاضل** (the bottom bar).
- `gam3eya(d)` = Σ `expenses` with item «جمعية» − Σ `income` with item «جمعية» **or** `kind === 'transfer'`.
- `gamTotal()` = Σ `gam3eya(d)` over every day.
- **رصيد الجمعية** = `gamOpen + gamTotal()` (shown in the bottom bar; can go negative, see below).

So a transfer of X counts **exactly once**: `+X` in الفاضل (the cash is in the drawer) and `−X` in رصيد الجمعية,
and it never touches «إجمالي الإيرادات». A deposit into the pool is an ordinary **expense** with item «جمعية»:
`−X` in الفاضل and `+X` in رصيد الجمعية, again once. Borrowing from the pool the old way (an income with item
«جمعية») still works and behaves like a transfer.

- v3.3.5 gives that deposit its own button, «＋ إيداع في الجمعية», directly under «⇄ تحويل من الجمعية» in the income
  card (`pad.mode === 'deposit'`). It only writes `{item:'جمعية', amount, ts}` into `expenses` — the same row the
  documented rule already counts — and prints the pool before → after while typing. It changes no formula and no
  existing row: totals of days recorded before v3.3.5 stay exactly as they were.

- A transfer is **not blocked** when it exceeds the pool: the pad shows «رصيد الجمعية: 13,000 → 8,000» live and a
  confirm appears before the pool would go below zero («الجمعية فيها 12,000 وهنسحب 20,000 يعني هتبقى -8,000»).
  A negative pool is legitimate when the app's number is behind reality.
- If the same money was recorded twice (a transfer plus a converted row), the fix is deleting one row by hand —
  there is no automatic de-duplication.

## المصاريف على الشفتات (v3.3.6)
- The shifts have **no times**. He said it plainly: «الشفتات ملهاش مواعيد». Nothing is derived from the
  clock or from `startHour` — `startHour` only decides where the day starts. The three names
  (`shiftNames`) are labels, nothing more.
- Every expense carries a shift, chosen by him: three chips (مورنينج / إيفنينج / نايت) sit above the item
  strip in the expense pad and in the deposit pad, one tap changes it. The pad's default is **the last
  shift he used today** (the `shf` of the newest tagged expense in that day), and شفت مورنينج for the first
  movement of a day. Nothing is auto-assigned by time.
- The chips print the name without the leading «شفت » so all three fit on one row on a 390 px screen;
  the stored name is untouched.
- Editing an expense shows its own tag; a row that has none opens with **nothing selected** and stays
  untagged unless he picks a shift. Tagging a legacy row changes no total.
- The shifts card now prints, under each shift: its sales (`d.shifts[i]`, unchanged), **مصاريف الشفت**
  (the sum of that shift's tagged expenses) and **صافي الشفت** (sales − that shift's expenses). Under the
  total it prints «مصاريف من غير شفت (قديمة)» when untagged expenses exist, so the numbers reconcile with
  إجمالي المصاريف. Nothing in `totals()` changed: الفاضل, إجمالي الإيرادات, إجمالي المصاريف and the جمعية
  rule are exactly as they were, and the day total is not the sum of the shift nets.
- A جمعية deposit is an ordinary expense, so it is tagged like any other expense and counts in its
  shift's expenses. Transfers are income and carry no shift.
- Shift names migrate once: if the stored names are still exactly the old defaults (شيفت 1/2/3) they are
  replaced by شفت مورنينج/شفت إيفنينج/شفت نايت on load; a name he typed himself is never overwritten.
  Rows store the shift **index**, not its name, so renaming a shift relabels every row and breaks nothing.

## Day boundary and the carried opening balance
- The day starts at 9 AM (`startHour`): anything logged before 09:00 counts on the previous day, so a close as late
  as 5 AM still lands on the right day. Editable in settings.
- v3.3.2+: when the app creates a new day, `start` = the previous recorded day's `net` (فاضل), `carried` = that day's
  key, `manual = false`, and the start card prints «مرحّل أوتوماتيك من فاضل …».
- `syncCarry()` runs inside `save()` and walks the days in date order, so a change to a past day moves every later
  auto-carried day forward. Typing the opening balance by hand sets `manual: true` and freezes that day.
- **Days saved before v3.3.2 are marked `manual: true` on load and are never recomputed.** Do not weaken this: he was
  burned by a data rollback once and every closed day must stay exactly as he recorded it.

## Income items (v3.3.3+)
- `state.incItems` is his list of named income items, managed from the settings sheet («بنود الإيرادات» — add/remove),
  exactly like «بنود المصاريف».
- The income pad shows the items as chips (plus «جمعية» and any name found in history); typing a new name shows
  «＋ بند جديد: <typed>», and saving registers it in `incItems`.
- Every income carries an item. An empty name, or the old placeholder «إيراد», is stored as **«إيراد عام»** so old
  rows are never lost. `incomeNames()` skips «تحويل من الجمعية» — a transfer is not an item.
- The income card prints a per-item breakdown under the total when a day has more than one item.

- Overlay stacking (v3.3.6): `pushOverlay` sets `z-index: 40 + stack.length` on the sheet it opens, so the
  number pad opened from «الأيام → تعديل» sits above the sheet that opened it (before this it rendered
  underneath and the keypad was unreachable). Confirm dialogs (`askConfirm`, `bkConfirm`) are pinned at 70.

## Rules that must not break
- The ledger stays free of gating. No shift, no attendance, nothing may block logging money or add a tap.
- The bottom bar auto-hides after 4 s (6 s when it carries an undo) and a tap dismisses it.
- The pad stays usable with the keyboard open: item strip height-capped and scrollable, keypad fixed, sheet and save
  button above the keyboard.
- **The income name field must not call `enterBrowse()`** — browse mode hides the keypad
  (`.padsheet.browse #padKeys{display:none}`), which made the pad look like it closed while he was typing. That was
  the v3.3.4 bug.
- Hardware back pops one sheet at a time (WebView `onBackPressed` → `history.back()` + `popOverlay`).
- Typing an item filters the list live (diacritics and همزة-insensitive substring) and offers «+ بند جديد: <typed>».
- In-app confirm dialogs only, never `window.confirm` / `window.prompt`.
- Money is always EGP, Arabic-Indic digits only where he already sees them (`num()` uses `en-US` grouping).

## Cancelled — do not rebuild
- An employees/salaries section and an attendance-per-shift section were both cancelled by the user on Dec 11, 2026
  («الغى الفكرة و رجعيلى الداتا زى ماهى»). v3.0/v3.1 shipped a «تسجيل حضور» card and v3.2 removed it. Do not bring it
  back unless he asks again.
- v3.2 preserves legacy fields in the stored JSON (an old `sh` on a movement, an old `attendance` key) and simply does
  not show them. `keepExtra` in `load()` / `save()` does that: never strip unknown keys, never rewrite his data.

## Version history
- **1.0** first ledger with the big keypad · **1.1** the 33 expense items · **1.2** income list, fixed keypad ·
  **1.3** item search · **1.4** جمعية totals · **1.5** جمعية opening 11,000 + balance · **1.6** 9 AM day start ·
  **1.7** جمعية in both directions · **1.8** edit/delete any movement, رجوع in every sheet · **1.9** clean edit pad +
  hardware back · **2.0** live item suggestions, all-items list, keyboard-aware sheet · **3.0** attendance section
  added · **3.1** bottom bar auto-hides and dismisses · **3.2** attendance removed again (the 2.0 ledger plus the 3.1
  bar). A v4.0 employees build existed locally and was never published.
- **3.3** durable on-device storage: IndexedDB primary + localStorage mirror, rolling on-device backups
  (12 auto / 7 daily / 3 pre-restore), «نسخة احتياطية» / «استرجاع» sheet with a pre-restore snapshot, and the
  `AndroidBridge` SAF file dialogs inside the APK. (The APK was rebuilt for the first time with the bridge.)
- **3.3.1** income no longer refuses to save when the item name is empty. Before this, «احفظ» did nothing and only a
  snack said «اكتب اسم الإيراد الأول», so an income silently vanished.
- **3.3.2** the opening balance carries from the previous day automatically (`carried` / `manual`, `syncCarry()`),
  works with «يوم جديد» and the 9 AM boundary, and never recomputes a day recorded before this version.
- **3.3.3** two features in one release:
  - «⇄ تحويل من الجمعية» — an internal transfer (`kind: 'transfer'`): lowers رصيد الجمعية, raises الفاضل, excluded from
    «إجمالي الإيرادات», shown in blue with a ⇄. «خلّيه تحويل من الجمعية» in the income edit sheet converts an existing
    income row into a transfer (that is how he fixed the 12,000 he had recorded as «تحصيل فارماكير»).
  - income items: `incItems`, settings list, chips in the pad, «＋ بند جديد», per-item breakdown, legacy unnamed rows
    folded into «إيراد عام».
- **3.3.4** fixes from his first hands-on test:
  - the income item field put the pad into browse mode → keypad hidden → the pad looked closed. Removed.
  - «＋ بند جديد» now appears even when the typed name matches no item.
  - the transfer pad prints the pool balance and what it becomes while typing, and confirms before the pool goes
    below zero.
  - no more prefill of the income name (empty → «إيراد عام»).
- **3.3.6** expenses split by shift (see the section above), plus two bugs the shift work uncovered:
  - every expense can be tagged with one of the three shifts, the pad defaults to the last shift used
    today, the shifts card shows each shift's expenses and net, and rows print their tag; formulas and the
    day total are untouched, legacy rows stay «بدون شفت»;
  - the default shift names became شفت مورنينج / شفت إيفنينج / شفت نايت (one-time migration, see above);
  - saving a transfer no longer jumps the page back: `savePad` fell through to its own `save/closePad`
    after `doSaveTransfer` had already done both, so `closePad` ran twice and the second `history.back()`
    left the app (this was live in 3.3.5 and would hit him on the next transfer he saved);
  - the number pad opened from a nested sheet (الأيام → تعديل) now stacks above it.
- **3.3.5** the جمعية confusion he hit on Dec 13: he put 12,000 back into the pool as an expense with a new item
  «مردود من الجمعية», the pool stayed at 1,000 because the rule reads the item name literally.
  - «＋ إيداع في الجمعية» button next to the transfer button; same pad, same confirm style, no confirm needed
    (a deposit cannot overdraw).
  - typing an expense item that contains «جمعية» and is not «جمعية» shows a green inline hint and a one-tap chip
    that switches the item to «جمعية»; «＋ بند جديد» still works, nothing is blocked.
  - saving such an item shows a snack «حوّله لإيداع» that converts that row to «جمعية» in one tap.
  - «جمعية» expense rows are tinted green in the expense list and in the day's movements, like transfers are blue.

## Building and shipping the APK
- Toolchain (no full Android SDK needed, no javac — the box has a JRE only):
  - build-tools r34: `https://dl.google.com/android/repository/build-tools_r34-linux.zip` (extracts to `android-14/`)
  - platform 33: `https://dl.google.com/android/repository/platform-33-ext3_r03.zip` (`android.jar` at `android-13/android.jar`)
  - compiler: `https://repo1.maven.org/maven2/org/eclipse/jdt/ecj/3.33.0/ecj-3.33.0.jar`
- Project layout: `AndroidManifest.xml` (`package com.mostafa.ledger`, `minSdk 21`, `targetSdk 33`, `allowBackup true`,
  launcher activity `.MainActivity`, `windowSoftInputMode=adjustResize`), `res/values/strings.xml`,
  `res/mipmap-*/ic_launcher.png`, `assets/www/{index.html,sw.js,manifest.webmanifest,icon-192.png,icon-512.png}`,
  `src/com/mostafa/ledger/MainActivity.java`.
- Build: `aapt2 compile --dir res -o res.zip` → `aapt2 link -o base.apk -I android.jar --manifest AndroidManifest.xml -A assets --java gen res.zip --auto-add-overlay`
  → `java -jar ecj.jar -source 8 -target 8 -cp android.jar -d obj $(find src gen -name '*.java')`
  → `d8 --lib android.jar --min-api 21 --output dex $(find obj -name '*.class')`
  → `zip -j base.apk dex/classes.dex` → `zipalign -f -p 4 base.apk aligned.apk`
  → `apksigner sign --ks dawaya.jks --ks-pass pass:<vault> --key-pass pass:<vault> --out ledger.apk aligned.apk`.
- `MainActivity` is a WebView wrapper: `assets/www/*` served through `shouldInterceptRequest` for
  `https://ledger.local/*`, `setDomStorageEnabled(true)` (required for localStorage/IndexedDB), `onBackPressed` →
  `history.back()`, and an `AndroidBridge` (`saveFile`, `pickFile`) for the backup/restore dialogs. Keep every bridge
  handler wrapped in try/catch so a failure can only break the file dialog, never the app.
- Signing key: `dawaya.jks`, alias `dawaya`, certificate SHA-256
  `F4:28:4A:42:09:EB:23:C2:62:C7:AC:32:91:49:3F:DB:CF:1D:54:D6:00:76:7D:E4:2B:E1:FB:42:8B:E5:FE:AF`.
  The keystore is in the user's own Google Drive, in the private folder `Ledger app signing key`
  (owner-only, not shared; file id `1gXpe4JLVlzrI1QW87atGwM59bSHZwqFH`). **The password is in Instinct's vault** under
  the login item `Ledger APK signing key (dawaya.jks)` — `tools vault write-file` copies it into the sandbox when you
  need it for `apksigner`. Never commit the key or the password, and never print the password.
- Keep that key: a different key cannot install over the installed APK, and he would have to uninstall and lose his
  ledger data. Bump `versionCode` + `versionName` in the manifest and `CACHE` in `sw.js` on every release.

## How to verify on the live app (the method that found the real bugs)
The phone is not available; verification runs in a real Chrome (the cloud browser), which is the same engine as the
APK's WebView. Scripts live in `/tmp` during a run and are throwaway.

1. Acquire a cloud-browser lease at `https://mostafa-alex-sites.github.io/ledger/` and set the viewport to `mobile`
   (390×844). Report the site outcome and release the lease when done.
2. Seed a known state: open a same-origin non-app URL (`/ledger/sw.js?x=<ts>`), then
   `localStorage.clear(); localStorage.setItem('ledger.v1', JSON.stringify(seed)); indexedDB.deleteDatabase('ledger-db')`.
   Navigate back to the app — the app then boots from that seed.
3. **Cache-bust every time**: Pages serves `cache-control: max-age=600`, so a plain reload can serve the previous
   build. Navigate with `?v=<timestamp>` after each deploy and first confirm the served HTML contains a marker from
   the new build (`curl … | grep -c <marker>`).
4. Drive the **real UI** (click the buttons, tap the keypad, use the sheets) — not the internal functions — and read
   back both the stored JSON (`localStorage['ledger.v1']`) and the on-screen numbers after each step.
5. Check numbers before/after for every change: expense count and total, income count and total, transfers, جمعية
   balance, الفاضل, opening balance, shift totals. Only what you deliberately changed may move.
6. Test the flows that bit him: type a new item name in the income pad (the pad must stay open with the keypad),
   convert an income row to a transfer, overdraw the pool (the confirm must appear), delete a movement, reload.
7. APK: `apksigner verify --print-certs`, compare the packaged `assets/www/index.html` md5 with the repo file, push,
   then download the **live** APK and compare its md5 with the built file.
8. Clean up: clear the test origin's localStorage/IndexedDB in the cloud browser and release the lease.

## Open / known gaps
- The APK's SAF file dialog (export/import) has never run on his hardware — there is no device in the sandbox. The web
  path is verified end to end; the bridge is defensive so a failure cannot break the app, only the dialog.
- No automated tests. Everything is verified by the scripted live run above; re-run it after any change to money math.
- A transfer can leave رصيد الجمعية negative (by design, it asks first). If his pool number disagrees with reality he
  fixes it by deleting a duplicate transfer row or by editing «الرصيد الافتتاحي للجمعية» in settings.
- `incomeNames()` also lists names found in history, so an item removed from the settings list reappears if an old row
  still uses it. Intentional (nothing should disappear from his records), but it can surprise.
- Days that existed before v3.3.2 stay `manual` forever; the carry only applies to days created after the update.
- `meds/` and `tasks/` share the same storage module and backup UI, but each has its own data shape and no handoff
  note yet.
