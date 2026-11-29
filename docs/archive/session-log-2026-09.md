# Session log — Sessions 1–36 (2026-09-24 – 2026-09-30)

Moved out of [`docs/PROGRESS.md`](../PROGRESS.md) on 2026-11-29 (D88): Phases 1–11 and the
releases up to 1.6.0. The entries are unchanged, so paths in them are as they were then — the phase
plans they name (`docs/phases/phase-N-*.md`) are now in [`phases/`](phases/) next to this file.
Newer sessions: `docs/PROGRESS.md` → *Session log*.

## 2026-09-24 — Session 1: research, plan, Phase 1

- Researched existing tools (SlavomirDurej/claude-usage-widget is the closest ready-made option;
  others are single-platform or Python/Qt). User chose to build their own with Electron.
- Inspected the real credentials structure (keys only) and the usage response; discovered the
  modern `limits[]` array and the weekly split by app.
- Researched token refresh ⇒ decision D3 (read-only).
- Implemented Phase 1 end to end, 28 unit tests, mock/screenshot tooling, docs
  (`CLAUDE.md`, `README.md`, this file, `BACKLOG.md`, one plan file per phase in `docs/phases/`).
- Next: Phase 2 — `docs/phases/phase-2-packaging.md`.

## 2026-09-24 — Session 2: Phase 2 (packaging, icon, launch at login, release workflow)

- User decisions: maintainer email `masoudjaafariwork@gmail.com` (D21); macOS ad-hoc signing
  instead of `identity: null` (D16); fix the position-drift bug now (D23).
- Added electron-builder 26.15.3 (dev dependency), the app icon generator, launch at login
  (Windows, macOS, Linux), About / Open settings folder menu items, the NSIS uninstall hook, the
  release workflow and README install docs.
- Verified the Windows installer and portable exe end to end on this machine (install, start from
  the Start menu, real data, tray, launch-at-login sync incl. Task Manager "Disabled", update
  install, portable path, uninstall cleanup). Found and worked around the Electron 44 login-item
  bug with spaces in paths (D18). Found and fixed the Phase 1 position drift (D23).
- The test install was removed again and the user's `settings.json` restored.
- Next: Phase 3 — `docs/phases/phase-3-fallback-source.md`.

## 2026-09-24 — Session 3: Electron learning book

- Wrote edition 1.0 of the Electron book (D24): 38 chapters in 10 parts covering everything built
  in Phases 1–2, with real code, diagrams, quizzes and exercises; published a private artifact copy.
- New standing rules in `CLAUDE.md`: update the book after every phase; always hand the user a
  ready-to-paste commit message when work is left to commit.
- No app code changed.

## 2026-09-24 — Session 4: rename to Claude Usage (v0.2.0)

- Renamed the product to **Claude Usage** (D25): package `claude-usage`, appId
  `com.masoudjaafari.claude-usage`, User-Agent `ClaudeUsage/<version>`, Linux autostart file
  `claude-usage.desktop`; version bumped to 0.2.0 (the v0.1.0 prerelease keeps the old name).
- Verified on Windows: `Claude Usage Setup 0.2.0.exe` installs next to the owner's v0.1.0 (both in
  Settings → Apps), fetches real data with the new User-Agent, registers launch at login under the
  new appId, and its uninstall removes only its own entry.
- Copied the owner's `settings.json` + `last-usage.json` from `%APPDATA%\Claude Usage Overlay` to
  `%APPDATA%\Claude Usage` (one-off; no migration code).
- Electron book v1.1: names updated everywhere, new section "what an app's name controls" in the
  electron-builder chapter; artifact republished.
- Checked that the VS Code extension alone is enough (it runs its own bundled Claude Code, which
  uses `~/.claude`); README requirements and the "Not signed in" banner now mention it.
- Checked Claude Desktop: no usable sign-in (D26), but its `plan-usage-history.json` is a clean
  read-only source → added to the Phase 3 plan (now "Fallback data sources").
- Open: the v0.1.0 prerelease on GitHub (old name) — the owner decides whether to delete it; v0.2.0
  is released by pushing tag `v0.2.0`.

## 2026-09-25 — Session 5: license → MIT

- Relicensed the project from GPL-3.0-only to MIT (D27): `LICENSE` text, `license` in
  `package.json` / `package-lock.json`, README "License" section, About dialog.
- Electron book v1.2: license rows and the About code sample updated; changelog entry added.

## 2026-09-25 — Session 6: Phase 3 (Claude Desktop source, source selection, logs)

- Research: claude.ai's usage endpoint and org lookup (from Claude Desktop's own code), its
  signed-out and Cloudflare answers (probes from Electron), Desktop's sampling rules. Owner chose
  cookie encryption, click-to-verify for Cloudflare and a live sample first.
- While a probe sign-in window was open, the owner asked for sign-in in the normal browser
  instead; checking that led to Anthropic's credential-use rule, which forbids a claude.ai sign-in
  in third-party apps. Stopped, closed the probe (no sign-in happened), deleted its data, asked:
  owner chose to continue without claude.ai (D28). The claude.ai code written so far was removed.
- Built the Claude Desktop source, source selection (Auto / Claude Code / Claude Desktop), the
  redacted rotating log, new banners/footer/tray text and two mock scenarios (D29–D32).
  61 tests pass; screenshots reviewed; verified live on Windows (Claude Code and Desktop numbers
  identical).
- Electron book v1.3: Phase 3 chapters (local only, D24).
- Next: Phase 4 — `docs/phases/phase-4-ux.md`.

## 2026-09-25 — Session 7: compact pill choices and refresh button

- The owner asked why the installed app's compact pill had no Fable ring: the Phase 1 rule showed a
  per-model limit only when it was higher than *All models* (real data: Fable 37 %, all 83 %).
- New menu submenu *Compact mode shows*: *Current session (always)* plus one checkbox per weekly
  limit in the current data, all on by default (D33). `compactMeters()` moved to the pure
  `renderer/format.ts` with a test; `sanitizeSettings` test for `compactHidden`.
- The compact pill got the refresh button (shared `refreshButton()` with the expanded header).
- README: compact screenshot re-rendered, features and menu text updated. 63 tests pass;
  screenshots reviewed. Done in the same working tree while the Phase 3 session was finishing;
  Phase 3 was committed separately first.
- Electron book v1.4: new section on menus built from data + a changelog entry.

## 2026-09-25 — Session 8: "Open Claude Code" button

- The owner asked whether Claude Code itself could renew its token so the overlay keeps working.
  Checked Claude Code 2.1.282: `claude auth status` only reads the file; a session start refreshes
  an expired token (trusted folder) and refreshes are lock-coordinated between processes; the VS
  Code extension's URI `/open` opens a new Claude Code tab.
- Built the **Open Claude Code** banner button + conditional menu item (`claude-code-launcher.ts`:
  pure plan + PATH / extension detection; VS Code → terminal → docs) and a watch on Claude Code's
  `.credentials.json` (`file-watch.ts`, shared with the Desktop history watch) so a renewed token
  is used within seconds (D34). Windows new-window launch verified with a harmless command; plan
  resolution on this machine: VS Code route. 71 tests pass; screenshots reviewed.
- Done in the same working tree as session 7's uncommitted compact-view change.
- Electron book v1.5: new chapter on opening other programs.

## 2026-09-26 — Session 9: Phase 4 (notifications, lock, shortcuts, size, forecast, theme)

- Implemented the whole phase plan in the order notifications → lock → shortcuts → size →
  forecast → theme. New pure modules with tests: `notifications-core.ts`, `pace.ts`,
  `shortcuts-core.ts`; Electron wrappers `notifications.ts`, `shortcuts.ts`; `format.ts` moved to
  `src/shared/`. Decisions D35–D40. Tests 71 → 102.
- Deviations from the plan, with reasons: loose window matching instead of the exact
  "id + `resetsAt`" key (D35); a second shortcut for lock/unlock (D37); `Ctrl` `+` / `-` / `0` and
  `Ctrl`+wheel mapped to the Size options (D38); forecast lookback of 1 h / 24 h (D39).
- Found and fixed: Chromium persists per-page zoom in `userData/Preferences`, which overrode
  `webPreferences.zoomFactor` in the next run (re-applied on `did-navigate`, D38); `fitToContent`
  now keeps the top-left visible when the card is bigger than the display.
- Verified on Windows 11 with mock runs, automated where possible: notifications read back from
  Windows' notification database; click-through checked via the window's ex-style and
  `WindowFromPoint`; shortcuts via synthesized key presses (incl. one held by another program);
  size steps via the main-process inspector with captures; runtime theme switch; the menu with
  its shortcut labels. Dark screenshots pixel-identical to before except clock times; light and
  size variants reviewed. macOS/Linux untested (caveats under Known issues).
- A parallel session added an account indicator in the same working tree at the same time
  (shared files: `types.ts`, `settings.ts`, `menu.ts`, `main.ts`, `mock.ts`, `renderer.ts`,
  `styles.css`).
- Electron book v1.6: Phase 4 chapters.

## 2026-09-26 — Session 10: account indicator

- The owner asked to see which account the overlay is connected to, in both views.
- Source: Claude Code's `.claude.json` → `oauthAccount` (key names checked; the owner's personal
  org is named "<email>'s Organization"). `readClaudeCodeOrgUuid` became `readClaudeCodeAccount`
  with the pure `parseClaudeCodeAccount` / `accountInfo`; `ClaudeCodeSource` labels its snapshot,
  `DesktopSource` takes the account instead of the org and labels samples of the same org;
  `snapshot-cache.ts` keeps the account (D41).
- UI: account line under the title (team org on a second line), menu → *Show account*;
  `shortenEmail()` / `initials()` in `shared/format.ts`. The compact pill first got an account chip
  beside the rings; the owner asked instead for only the e-mail, small, on a new line under the
  rings — done (the pill gets ~16 px taller, a smaller corner radius). Mock
  accounts (`critical` = long e-mail in a team org, `desktop-unavailable` = unknown Desktop
  account). README features, screenshots and "How it works" updated.
- 108 tests pass (6 new); screenshots reviewed (dark / light, 150 %, team org, unknown Desktop
  account, stale). The real `.claude.json` checked with a masked read (e-mail found, personal org
  hidden, org id present). The real app wasn't restarted: another session's dev instance was running.
- Done in the same working tree while the Phase 4 session was finishing (shared files, see there).
- Electron book v1.7: a new chapter on the account indicator.

## 2026-09-26 — Session 12: README screenshots

- The owner said the README images looked older than the app. Locally they matched the last
  commit, but that commit wasn't pushed, so GitHub showed images without the account line.
- New `npm run screenshot:readme` (`--readme` in `scripts/screenshots.mjs`, list `README_IMAGES`):
  `forecast` expanded → `overlay-expanded.png`, `expired` expanded → `overlay-stale.png`, `normal`
  compact → `overlay-compact.png`. The script now exits non-zero when a render fails or writes no
  image — found while the other session's screenshot run held the shared mock single-instance
  lock, which made renders quit silently with exit 0 (new gotcha in `CLAUDE.md`).
- Standing rule (D43) in `CLAUDE.md` → Finish, the BACKLOG "Change or bug" prompt and
  `phases/_TEMPLATE.md`: changes that show in the README images re-render them.
- Rendered while a parallel session was removing the card's transparent margin and shadow (D42,
  unfinished) — owner's choice to render with it. The images therefore show the card without
  margin/shadow (transparent corners); README widths set to the CSS size (312 / 336). **If D42
  changes further, run `npm run screenshot:readme` again.**
- Electron book v1.8: `c-mock` updated with the README mode.

## 2026-09-26 — Session 13: card flush with the screen edges (no margin)

- The owner couldn't park the overlay against the top of the screen: there was always a gap. Cause:
  `#app` had a transparent 12 / 16 / 20 px padding (room for the card's drop shadow), and Windows
  stops a dragged window at the screen's top edge — so the card stayed ≥ 12 px below it.
- Removed the padding and the outer shadow; the card's edge is now drawn inside it (D42).
  `INITIAL_SIZE` 344 × 280 → 312 × 248.
- Without the margin, the size rounding became visible: the renderer and main both rounded up,
  and float noise (312.00003) cost a whole DIP — a 1–4 px transparent strip at the right and
  bottom. Now the renderer reports the exact size (`fitWindow()`), main rounds once with a 0.01
  tolerance, and the card is stretched over the remaining < 1 DIP. Measured on all 34 mock
  screenshots (125 % display scaling, Size 90–150 %): 0 px empty on every side; the edge pixels
  are the card's border (not clipped).
- README images re-rendered after the final change (`npm run screenshot:readme`, D43), 0 px
  empty on every side.
- A synthesized mouse drag to the top edge (PowerShell `mouse_event`) wasn't reliable — the owner
  checks the real drag by hand.
- Done in the same working tree as other sessions (README images, drag fix, Phase 5). The drag
  fix's comments first cited "D43" (the README rule here); it is D44 now (session 14).
- Electron book v1.9: new section on the window = card (no margin, DIP rounding).

## 2026-09-26 — Session 14: dragging across monitors

- The owner (4 monitors: primary 4K at 125 %, laptop, a 1080p and a portrait monitor at 100 %)
  reported: dragged from monitor 1 to monitor 4 and dropped, the overlay jumped to monitor 3 or
  didn't stay under the mouse and stuck to a monitor edge.
- Reproduced with a synthesized drag on a mock run (own `--user-data-dir`, so the shared mock lock
  of other sessions' screenshot runs wasn't touched): dropped on monitor 4, it ended at the
  top-left corner of monitor 3's work area. A temporary trace (window events + every fit) showed
  the cause: crossing from 125 % to 100 % makes the renderer report 393.6 → 394 DIP mid-drag, the
  `fit()` → `setBounds` then took effect when the drag ended, and the old clamp had pulled it onto
  the display it was crossing. Fixed with a drag guard and a clamp that never pulls further in (D44);
  the placement math moved to the pure `window-core.ts` (6 tests).
- Verified afterwards with 7 drags over all four monitors (incl. laptop and a drop across monitors
  3/4): every drop stays under the cursor. The remaining "pulled down to the edge" case is Windows'
  own rule for a top edge on no display (Known issues).
- Synthesized drags are reliable with small steps (≈ 200 `SetCursorPos` moves of ≤ 30 px, 5 ms
  apart, per-monitor-v2 DPI aware); big jumps (≥ 80 px per move) sometimes never start the drag.
- The working tree also held other sessions' unfinished changes (D42 card without margin, Phase 5
  updater); the fix touched only `main.ts` (drag guard) and `window.ts` (uses `resizedBounds`).
- With the same script, a drag to the primary display's top edge ends at y = 0 (Windows pulls the
  top back onto the screen): the card now sits flush with the top edge (D42's goal).

## 2026-09-26 — Session 15: Phase 5 (app auto-update)

- Owner's answers: `electron-updater` approved after an explanation (standard for electron-builder
  apps; "if everyone does it, do it here too"); the repo stays public; no Apple Developer ID.
- Built `update-core.ts` (pure, 11 tests) and `updater.ts`, the menu item (top of the menu when
  actionable), update notifications, `build.publish`, release file names without spaces, CI upload
  of `latest*.yml`, README *Updates* + release procedure + troubleshooting (D45–D48). Found in
  electron-updater's code: the GitHub provider maps spaces in file names to dashes (a `gh` upload
  maps them to dots), ignores pre-releases, and deletes the old AppImage on update.
- Verified on Windows 11 with a separate test identity ("Claude Usage UpdTest") built as 0.3.0 and
  0.3.1 and served from a local HTTP server: download + "ready" notification + *Restart to update*
  (restarted as 0.3.1 in 13 s, a position changed 450 ms before the click was saved), install on a
  normal quit, *Check for updates* → up to date / connection error, and notify mode in the portable
  exe (no download, nothing installed). Menu clicks through the main-process inspector. The test
  app and its data were removed afterwards; the owner's installed app wasn't touched.
- The first test against GitHub is the owner's release of 0.3.0 and then 0.3.1 (steps in the phase
  file and README). 125 tests pass (with other sessions' new ones).
- Done in the same working tree as sessions 12–14 (shared files: `main.ts`, `README.md`, this file,
  `package.json`); decision numbers started at D45 because D42–D44 were taken meanwhile.
- Electron book v2.0: Phase 5 chapters (auto-update).

## 2026-09-26 — Session 15 (continued): version 1.0.0

- The owner asked why the app isn't 1.0 with all phases done. Explained Semantic Versioning (1.0 =
  "stable, for everyone") and recommended testing the updater with 0.3.0 → 0.3.1 first; the owner
  chose 1.0.0 now (D49).
- `package.json` / `package-lock.json` → 1.0.0 (`npm version 1.0.0 --no-git-tag-version`; no tag).
  README: first updater version 1.0.0, release example 1.0.1, a "Tested on Windows 11" note under
  *Install*. Phase 5 test is now 1.0.0 → 1.0.1.
- Electron book v2.1: a section on version numbers and 1.0.0 in the release chapter.

## 2026-09-26 — Session 16: Phase 6 (several Claude Code accounts), version 1.1.0

- The owner runs several Claude Code accounts, each in its own VS Code started from a `.bat` that
  sets `CLAUDE_CONFIG_DIR`, and asked for a way to point the overlay at another folder. Answered
  first (the overlay already honoured its own `CLAUDE_CONFIG_DIR`, one account per run), then
  planned Phase 6 (`phases/phase-6-accounts.md`) and built it: the owner said "do it" without
  picking between switching and showing all accounts at once — switching was chosen (one request
  per interval, D50).
- Read Claude Code 2.1.283's code for where a config folder keeps its sign-in (Keychain name with a
  hash of the folder on macOS, `.claude.json` inside the folder) and noticed an opt-in Windows
  Credential Manager store (Usage API notes).
- New pure `claude-accounts.ts` (locations, folder comparison, state key, menu labels,
  `--claude-config-dir`; 7 tests); `credentials.ts` reads a given location; settings
  `claudeCodeDirs` / `claudeCodeDir`; menu → *Claude Code account*; per-account state and a
  generation guard in `UsageService` (D52); `second-instance` switching; *Open Claude Code* with the
  folder (D53); the selected account on the card before any data (D54); mock scenario
  `other-account`. Tests 125 → 137.
- First real run with `D:\Revaal\claude-config`: its token had expired two days earlier, so Auto
  showed Claude Desktop's sample — of the default account's org. The owner raised the same point
  at the same time ("the source should always be Claude Code"); agreed in part and applied an org
  match instead (D51): on this machine Desktop's history has only the default account's org, so the
  default account keeps its gap-filler and Revaal shows "sign-in expired".
- Verified on Windows 11 with real data in a separate `--user-data-dir` (the installed app wasn't
  touched): start on the Revaal folder → "sign-in expired" with its e-mail on the card; a second
  launch with `--claude-config-dir=default` switched the running copy (HTTP 200, default account);
  one with `d:\revaal\CLAUDE-config\` switched back to the stored folder without adding a
  duplicate; per-account files landed where planned. `start` passing `CLAUDE_CONFIG_DIR` to the new
  console checked with a hidden run. All 36 mock screenshots reviewed; the README images are
  unaffected (their scenarios render as before).
- Version 1.1.0 (D55) — also the owner's first real updater test (1.0.0 → 1.1.0).
- The first `v1.1.0` release run failed on the macOS runner in `npm run check` (Windows and Linux
  passed; job logs need admin rights, so not read here; all tests pass locally, also with
  `process.platform` faked as `darwin`). Likely cause: the `watchDesktopHistory` test waited a fixed
  400 ms for an `fs.watch` event, and macOS (FSEvents) reports late or in batches — it now waits
  for the call (up to 5 s) with a 300 ms debounce. The owner re-ran the failed job; it passed on the
  third attempt (a flaky test, not a real failure), and 1.1.0 was published.
- Electron book v2.2: a chapter on several accounts (single-instance `second-instance` argv,
  per-account state, the generation guard).

## 2026-09-26 — Session 16 (continued): release 1.1.0, "update ready" dot

- The first `v1.1.0` run failed on macOS (see above); re-runs passed on the third attempt. The
  `watchDesktopHistory` test now waits for the event (not committed with 1.1.0).
- The owner wrote the release notes from a draft given here and published 1.1.0; the installed
  1.0.0 found and downloaded it through *Check for updates* — the first real updater run.
- The owner then asked for a clearer signal: a coral dot on the ⋯ button and beside *Restart to
  update*. Built both, plus the compact pill's expand button, the lock badge and the tray icon
  (D56): `renderDot` / `badge` in `tray-icon.ts` (a source-over dot with a transparent gap, 1 test),
  `.has-dot` in the renderer, `AppState.updateReady`, mock scenario `update-ready`. Screenshots and
  the tray PNG reviewed; the native menu with its icon was built without errors in a mock run but
  not seen on screen. 138 tests.
- Electron book v2.3: the dot in the auto-update chapter (menu item icons, badges drawn into PNGs).

## 2026-09-26 — Session 17: opaque on hover

- The owner asked for a see-through overlay (Opacity < 100 %) to turn fully opaque while the mouse
  is over it, preferably with a smooth change.
- `:hover` can't work on Windows (the drag region swallows mouse events), so the main process polls
  the cursor against the window bounds while it matters — new pure `hover.ts` (`HoverWatch`,
  4 tests) — and pushes `hover:changed`; the page fades `#app` with CSS transitions (D57). The
  opacity moved from the card (rebuilt on every render, which cut transitions off) to `#app`, so a
  new value from the menu fades in too.
- Found while measuring the start: a see-through overlay appeared opaque and then faded to its
  opacity (the page lays out `#app` before the first state arrives). Transitions now start one
  frame after the first render (`.fades`); measured again: straight to its opacity.
- Verified on Windows 11 in a mock run with its own `--user-data-dir` and Opacity 50 %: cursor moved
  onto the overlay by a script, the overlay's mean brightness sampled every ~50 ms — 34.2 → 40.2
  within ~0.3 s of entering (poll + fade), held 0.3 s after leaving, then back to 34.2 in ~0.4 s
  through in-between values. Screenshots (`normal`, `locked`, `forecast`) unchanged; the README
  images are unaffected (the look at rest is the same). 142 tests.
- Electron book v2.4: a section on hover without mouse events (cursor polling, main → renderer
  push, CSS transitions).

## 2026-09-26 — Session 18: findability (GitHub About, social preview)

- The owner asked how to make the repo better known and found on Google. Findings: the repo had no
  description, website or topics (1 star, a handful of downloads); 10+ similar open-source Claude
  usage trackers exist, most single-OS tray / menu-bar apps; "claude usage" alone is Anthropic's
  own search territory, so the aim is longer phrases (tracker / monitor / widget / overlay +
  Windows / Claude Code). Advice given: About text and topics first, then README top, a GitHub
  Pages landing page, links (r/ClaudeAI, Show HN, awesome lists, winget / Scoop), code signing
  (BACKLOG → Ideas).
- A rename to "Claude Usage Widget" was weighed and dropped (D59); the owner sets the About text
  and topics by hand.
- New `npm run social-preview` (D58): 1280×640, 451 KB, checked by eye — name, tagline, four
  features, platform chips, card and pill from the `forecast` scenario at 115 %. Two pitfalls found
  while building it: a top-level `await` of a function that waits for `app.whenReady()` deadlocks an
  Electron entry module (fixed with `void compose()`), and Chromium switches go on the command line
  because code after a dynamic `import('electron')` isn't guaranteed to run before `ready`.
  `%APPDATA%\Electron` stayed untouched (the composer's userData goes to the temp folder).
- CLAUDE.md: command, scripts / images lines, and the Finish rule (re-render + tell the owner to
  re-upload). README development table.
- Electron book v2.5: a social-preview section in the mock / screenshot chapter (two roles in one
  file, the deadlock, offscreen rendering, forced scale factor), one quiz question, one exercise.

## 2026-09-26 — Session 19: social preview replaces README screenshots

- README: replaced the three individual overlay screenshots (overlay-expanded.png,
  overlay-stale.png, overlay-compact.png) with the social-preview.png at width="800".
  The social preview shows both the expanded card and compact pill together; single image,
  cleaner top section.

## 2026-09-26 — Session 20: the overlay that vanished (blank window after a screenshot)

- Owner's report: after a screenshot the overlay disappears and nothing shows it again (tray
  click, menu, shortcut); only a restart helps. It happened twice today (04:25 and 14:35 local,
  Snipping Tool both times); the second time the stuck app was inspected live: main, renderer and
  GPU processes alive, window `WS_VISIBLE` + topmost + not cloaked, in place on monitor 4, nothing
  drawn; Compact (resize), Reset position, Size and Lock/unlock changed nothing (owner's test).
  The log had nothing — show/hide weren't logged.
- Ruled out first: renderer crash, GPU crash / driver reset (Event Log clean), off-screen
  position, lock (click-through), opacity, cloaking, virtual desktops. Then read Chromium's
  `native_window_occlusion_tracker_win.cc`: a covered window (or the whole session on lock /
  display-off) is marked OCCLUDED, the page goes `hidden` and stops producing frames; recovery
  needs a WinEvent (foreground, location, show/hide of a thumbnail window) to trigger a
  recalculation. Electron's docs claim Windows doesn't do this — outdated.
- Reproduction on a mock with `--remote-debugging-port` and a `Runtime.evaluate` frame counter:
  two attempts showed nothing because the covering window was a WinForms tool window / borderless
  popup (the tracker ignores `WS_EX_TOOLWINDOW` and `WS_POPUP`); a bordered topmost form gave
  62 → 0 frames/s and `visibilityState` hidden, 62 again when removed. With the tracker off
  (`disable-features=CalculateNativeWinOcclusion`) 62 frames/s while covered. The lock screen
  didn't occlude a mock started *after* the lock (the flag is set by the WTS lock notification).
- Built: the flag (D60), a Windows-only watchdog (page hidden 5 s while shown → rebuild the window
  → restart the app), reload after a renderer crash, rebuild after a GPU death, `let win` +
  `attachWindowHandlers()` / `recreateWindow()` in `main.ts`, `createOverlayWindow(settings,
  previous?)`, menu → *Restart Claude Usage* (pending update → `quitAndInstall`; portable exe /
  AppImage via their outer file), `showWindow()` (ensureOnScreen, re-assert always-on-top,
  invalidate), logging of show/hide, lock/unlock, displays, process deaths. New pure
  `recovery-core.ts` (`AttemptBudget`, `describeProcessGone`, `relaunchOptions`; 5 tests,
  147 total). `--keep-occlusion` for testing.
- Verified on mock runs: renderer killed → page reloaded; GPU process killed → window rebuilt (new
  HWND, same bounds, page back); tracker off → covered page stays visible at 62 frames/s;
  `--keep-occlusion` → "hidden while shown" logged after 5 s and the window rebuilt (the new
  topmost window came up above the cover, so the restart step wasn't reached). GDI
  `CopyFromScreen` doesn't capture DirectComposition windows (blank in every capture), so the
  visual checks used the page's own frame counter.
- Dead end recorded: `kApplyNativeOcclusionToCompositor` is off by default in Chromium 152, which
  suggested the tracker was inactive for Electron — the frame counter proved otherwise.
- README: troubleshooting entry. CLAUDE.md: flag, module. Electron book v2.6: new chapter
  `c-blank-window` in the Phase 4 part.

## 2026-09-26 — Session 21: competitor analysis and growth strategy (no code change)

- Research session only; nothing in `src/` changed. Six sourced research notes (our own audit,
  CLI/terminal tools, desktop menu-bar/tray/overlay apps, browser/IDE extensions, Anthropic's
  first-party usage UI and policy, adoption drivers and demand) were written to
  `D:\Clade usage\research_notes\تحلیل رقبای Claude Usage\`, and the Persian report to
  `D:\Clade usage\reports\تحلیل رقبای Claude Usage.md` + `D:\Clade usage\competitor-analysis.html`
  (all outside the repo, per the owner's request; not published).
- Headline: the category leader is CodexBar (steipete; macOS; ~21.9 k stars on 2026-09-26; Windows
  "not planned"). Our edges: the by-app weekly split, the Claude Desktop fallback source, a
  read-only / no-login / no-telemetry cross-platform overlay. Our gaps: discoverability, unsigned
  installers, macOS/Linux never run, no winget/Homebrew, no token-free sources (status line, WSL).
- The report's roadmap (P0 discoverability + distinct brand → P1 Windows leadership → P2 mac/Linux
  credibility → P3 depth → P4 Codex opt-in) marks each item as "in backlog", "new" or "revisit a
  decision"; future phases should be cut from that table rather than re-derived.

## 2026-09-27 — Session 22: always on top lost behind the taskbar

- Owner's report (1.2.0, Windows 11): *Always on top* is on, yet clicking another window that
  overlaps the overlay puts that window over it. The log showed repeated hide/show, which didn't help.
- Inspected the installed app live (`EnumWindows` + `GetWindowLongPtr(GWL_EXSTYLE)` from
  PowerShell): the overlay window was visible, `alwaysOnTop: true` in `settings.json`, but without
  `WS_EX_TOPMOST`, and the next window above it in the z-order was `Shell_TrayWnd` — the primary
  taskbar, itself not topmost at that moment (the secondary taskbars were).
- Cause: Electron on Windows places a window of level `floating` … `status` behind the taskbar
  (`SetWindowPos(hwnd, taskbar)`) in `setAlwaysOnTop` and on every activation; Win32 drops the
  topmost status of a window placed after a non-topmost one. `showWindow()`'s re-assert (D60) went
  through the same path, hence no help from hide/show.
- Standalone Electron test (scratch script, one small window per level, state read through
  `GW_HWNDPREV` / `GWL_EXSTYLE`): `floating` → not topmost after show, after `focus()` and after a
  re-assert; `pop-up-menu` and `screen-saver` → topmost in all three. A second test made a
  `floating` window topmost from outside and then called `focus()`: topmost lost again
  (`pop-up-menu` kept it) — activation alone is enough.
- Fix (D61): `applyAlwaysOnTop()` uses `'pop-up-menu'` on Windows, `'floating'` on macOS/Linux.
  Verified on a mock run of the fixed build: topmost after start and after activation, taskbar
  still not topmost. `npm run check`: 147 tests pass. No UI change, so no screenshots.
- README: troubleshooting entry. CLAUDE.md: gotcha. Electron book v2.7: new chapter
  `c-always-on-top` after `c-blank-window`; the level section of `c-window` updated.

## 2026-09-28 — Session 23: Phase 7 (a window per Claude Code account)

- Owner's request: "when I have several accounts, a separate dedicated window for each, and each
  one can be closed separately". Planned as Phase 7 (`phases/phase-7-account-windows.md`) and
  built in the same session; it changes D50 ("one account at a time") on the owner's request and
  keeps hard rule 2 (one request per open account per interval, D62).
- New `overlay.ts` (class `Overlay`): everything that was per window or per account in `main.ts` —
  usage service, history, forecast, notifier records, credentials watch, fit / drag guard / hover /
  rebuild / blank watchdog. `main.ts` keeps the global wiring and a list of windows; IPC is routed to
  the sending window. `settings.windows` replaces `position` / `compact` / `claudeCodeDir` (old files
  become the first window). Menus scoped to a window or to all windows (D63); `freeSpot()` placement,
  tray over all windows, account in notifications, `[account]` log prefix (D64). × button in the
  renderer (`closeWindow()` / `window:close`). Mock scenario `several-accounts`; screenshot runs save
  every window (`<file>-2.png`). Tests 147 → 151 (plus updated ones).
- Verified on Windows 11: a mock run (`other-account`) driven through the main-process inspector
  (`Menu.prototype.popup` patched to capture the menu, items clicked with `MenuItem.click()`): *Open
  in its own window* → a second window 8 px left of the first, both saved in `settings.windows`; the
  second window's menu (the first window's account greyed out, *Close this window*); the tray menu
  with checkboxes and one *Open Claude Code — …* per account; compact on one window only; × → closed,
  the other lost its ×; Alt+F4 closes the second window and only hides the last; *Show overlay*,
  *Hide overlays* / *Show overlays*. A real run in a separate `--user-data-dir` (installed app not
  touched): started on `D:\Revaal\claude-config`, opened the default account beside it — each
  window with its own e-mail and numbers (HTTP 200 each); restarted: both windows back at their
  places, each polled once, the folder's files in `accounts/<key>/`. All mock screenshots reviewed;
  the README and social-preview images are unaffected (one window in their scenarios).
- Electron book v2.8: a chapter on several windows (one class per window, IPC routed by sender,
  a window's menu vs the tray's).

## 2026-09-28 — Session 24: release 1.3.0

- The owner asked for a new release. Since v1.2.0: Phase 7 (a window per account) and the
  always-on-top fix (D61) → 1.3.0 (D65). `npm run check` passed (151 tests); `npm version 1.3.0
  --no-git-tag-version`; commit, `main` pushed, tag `v1.3.0` pushed → the release workflow builds
  the draft; the owner publishes it by hand (README → *Releasing a new version*). Release notes
  drafted for the owner.
- The macOS job failed in `npm run check` on the first attempt (Windows and Linux passed; the step
  took 7 s against 2–3 s elsewhere — the 5 s wait of the `watchDesktopHistory` test, i.e. no
  FSEvents call at all). The owner re-ran it and it passed. The likely cause: libuv starts the
  FSEvents stream asynchronously and drops changes made before it runs, and the test wrote right
  after starting the watch. The test now waits 500 ms before writing (after the tag, so not part
  of 1.3.0; only the test changed). The app is unaffected: its watchers run for hours.
- Docs: phase 7 marked "released as 1.3.0" (PROGRESS, BACKLOG, phase file); the known issue of
  D61 now names 1.3.0; the release-workflow line no longer says "not run yet".
- Electron book v2.9: changelog entry and roadmap (phase 7 released as 1.3.0).
- README brought up to date on the owner's request: the intro says it needs no sign-in of its own
  (read-only, no claude.ai login, no telemetry — D59's selling points); Features gained the System
  theme, `Ctrl` + wheel sizing, refresh on wake / unlock, the tray tooltip (and the macOS title),
  notification click, flush-to-edge dragging and *Open Claude Code*. The usage notes (move,
  buttons, menu, keyboard, tray) moved from *Run from source* into a new *Using it* section, which
  now also holds *Launch at login*, *Several Claude Code accounts* and *Updates*; the menu list
  matches `menu.ts` (restart, about, launch at login, test notification, *Open Claude Code*,
  *Restart to update*). Troubleshooting names 1.2.0 / 1.3.0 for the two Windows fixes and ends with
  *Anything else*. No UI change, so no image re-render.

## 2026-09-28 — Session 25: how competitors sign in; Phase 8 planned (no code change)

- The owner asked whether the app should sign in like some competitors ("open the browser, log in
  to Claude, and the app is signed in") to make first use simpler. Researched competitors' source
  code (10 apps), Anthropic's docs and Claude Code 2.1.283's own code; findings and sources in the
  Background of `phases/phase-8-sign-in.md`. In short: the requested browser sign-in exists in
  three competitors only by impersonating Claude Code's OAuth client and keeping their own tokens,
  which the legal page forbids (text unchanged, D28 stands); the compliant way to get the same
  experience is to let Claude Code sign in (`claude auth login`), as CodexBar does. The data after
  it is identical to today's (same flow as `/login`, same files).
- Found in Claude Code's code and tried once on the owner's default account:
  `claude -p "/usage" --no-session-persistence` is a local command (no model request, 6 s) whose
  usage fetch lets Claude Code renew its own expired token — a way to keep an unused account
  signed in without breaking D3. This changes the reason recorded in D34 for rejecting `claude -p`.
- Mistake during the research: the first try ran from Git Bash, which rewrote `/usage` into a
  Windows path, so Claude Code sent it to the model as a real prompt (one small request on the
  default account). The plan requires spawning Claude Code directly and checking its output.
- Phase 8 planned (sign in, install help, *Add account (sign in)…*, background renewal); BACKLOG
  row added. Nothing implemented.

## 2026-09-28 — Session 26: Phase 8 (sign in through Claude Code, background renewal)

- Read Claude Code 2.1.283's code first, as the plan required: the non-interactive `/usage` is a
  local command enabled exactly in `-p` runs; the only path to the model is an unknown command, or a
  built-in one when `/usage` exists as a file at the drive root (now checked before each run). No
  question left for the owner there. One attempt to extract the `/usage` module's source was blocked
  by the session's safety classifier; its output was taken from real runs instead.
- Asked the owner two things: the folder of *Add account (sign in)…* — "the app decides, simplest
  for the user" → `~/.claude-account-N` (D69); the legal reading of the plan — confirmed (D66).
- Built everything in the plan's scope (details and deviations in `phases/phase-8-sign-in.md` →
  Result): binary lookup without shells, sign-in / install terminals per OS, *Add account (sign
  in)…*, background renewal with its guards and schedule, *Renew sign-in automatically*, statuses
  with reasons, banners / compact texts / tray / menu items, mock scenarios `first-run`, `renewing`,
  `sign-in-again`. Decisions D66–D70. Tests 151 → 173.
- Found on the way (with a fake expired sign-in in a scratch folder): when Claude Code can't renew a
  sign-in it prints only its cost block and **empties both tokens** in `.credentials.json`; "Not
  logged in" never appears in `/usage` output. So an emptied sign-in means "Sign in again" (D68).
  The cost block's token counter ("Usage: 0 input, 0 output") also proves that no model request was
  made — any other count stops renewal.
- Verified: the Windows terminal launch with a harmless script (`&`, `Ä`, spaces, window-closed
  signal); hidden `/usage` on an empty folder (`no-usage`), the owner's default account (`renewed`,
  4.2 s, no session file — the empty `projects/…/memory` folder it left was removed) and a fake
  expired folder; the real app (own `--user-data-dir`) on that folder, card text read through
  DevTools and the ⋯ menu captured through the main-process inspector. All screenshots reviewed;
  README images and the social preview unaffected.
- Not verified here: a browser sign-in, the install, *Add account (sign in)…* end to end, renewal of
  a really expired token; macOS / Linux — the owner's manual tests.
- README (*Signing in* section, features, requirements, troubleshooting), CLAUDE.md (modules, mock
  scenarios, hard rules 1 and 7, two gotchas), BACKLOG. Electron book v3.0: chapter on child
  processes without a shell.

## 2026-09-28 — Session 27: release 1.4.0

- The owner asked for a new release right after Phase 8 (before the manual tests). Since v1.3.0:
  Phase 8 and the FSEvents test fix → 1.4.0 (D71). `npm run check` passed (173 tests); `npm version
  1.4.0 --no-git-tag-version`; commit, `main` pushed, tag `v1.4.0` pushed → the release workflow
  builds the draft; the owner publishes it by hand (README → *Releasing a new version*). Release
  notes drafted for the owner.
- Docs: phase 8 marked "released as 1.4.0" (PROGRESS, BACKLOG, phase file). Electron book v3.1:
  changelog entry and roadmap.

## 2026-09-28 — Session 28: first real test of 1.4.0 — Install when Claude Code is missing (D72)

- The owner installed 1.4.0 on another computer. First the card said "sign-in expired" and *Open
  Claude Code* opened only the setup page: an old `.claude` folder with an expired sign-in was on
  that computer, but no Claude Code. After deleting the folder: "Claude Code isn't installed" →
  *Install Claude Code* → installer in cmd → browser sign-in → numbers. Checked the published
  1.4.0 package (the `.deb` from the same CI run) contains the Phase 8 UI.
- Fixed (D72): without a Claude Code to run, an expired or refused sign-in offers *Install Claude
  Code* too (new banner text); Claude Code inside Cursor, Windsurf or VSCodium counts as installed.
  Mock scenario `leftover-sign-in`. Verified with the real app in the owner's situation (fake home
  with an expired made-up sign-in, Claude Code hidden from PATH / AppData): "Claude Code isn't
  installed … Install Claude Code". Tests 173 → 174.
- The owner's other question: after the install, `claude` wasn't found in a new cmd. Anthropic's
  installer (`install.ps1` → `claude install`) puts it in `%USERPROFILE%\.local\bin`; Claude Code's
  own setup check has a "… is not in your PATH" note for Windows, so the folder is probably not
  added to PATH — the owner didn't see that note, so it isn't confirmed. README troubleshooting
  entry; the overlay doesn't need PATH. Adding the folder to the user PATH automatically was
  offered and is the owner's call.
- Electron book v3.2: a section on "a data folder vs. an installed program" in the sign-in chapter.

## 2026-09-28 — Session 29: release 1.4.1

- The owner asked for a new release with the D72 fix → 1.4.1 (D73).
- Found before releasing: the fix had already been committed and pushed (not by this session) as
  `2bcc674` with another project's task prompt as its commit message, on the public `main`. With the
  owner's approval the message was replaced (content unchanged, same tree) and `main` force-pushed
  with a lease on that exact commit → `d47dfed`. GitHub may still show the old commit by its full
  SHA for a while.
- `npm run check` passed (174 tests); `npm version 1.4.1 --no-git-tag-version`; commit, `main`
  pushed, tag `v1.4.1` pushed → the release workflow builds the draft; the owner publishes it.
- Docs: phase 8 "fix in 1.4.1" (PROGRESS, BACKLOG, phase file). Electron book v3.3: changelog.

## 2026-09-29 — Session 30: Phase 9 (project website on GitHub Pages)

- The owner asked for a complete introduction site on GitHub Pages. Planned as Phase 9
  (`phases/phase-9-website.md`) and built in the same session (D74–D77). Checked first: the
  repository is public, Pages was off, v1.4.1 is `releases/latest` with six installers.
- `site/`: one English page — hero (OS-aware download button, the card and the pill over a
  stylised editor), what the card shows, the three alert levels, twelve features, a gallery of
  eight states, privacy with a diagram of every read and request, getting started + shortcuts,
  downloads per OS with the SmartScreen / Gatekeeper / FUSE notes and copy buttons, ten FAQ
  entries, closing call to action, footer with the Anthropic notice. `404.html`, `sitemap.xml`,
  Open Graph + JSON-LD. Every claim was taken from the README and the decisions.
- `scripts/site.mjs` (`site`, `site:build`, `site:images`, `site:shot`) and
  `.github/workflows/pages.yml`. Pitfalls found while building `--shot`: Electron exits with -1
  and no message when an `http://` URL is on its command line (the port is passed instead);
  `img.decode()` never settles for off-screen lazy images (all set to eager first); one
  `capturePage()` of a 10 000 px window fails with `UnknownVizError` (captured per window height,
  raw rows joined with `nativeImage.createFromBitmap`); a second offscreen window failed to load
  with `ERR_FAILED` (one window reused).
- Verified: captures at 1280 and 390 px in both themes looked at section by section (hero layout,
  kicker colour, file-size wrapping and the phone layout of the privacy diagram fixed after the
  first look); no console errors and no 4xx; JSON-LD parses; every `#anchor` exists; every image
  has `alt` and a size; the local server's 404 page; the build's fallback without release data and
  its failure in CI mode. `npm run check`: 174 tests pass (no app code changed). The workflow
  itself runs only on GitHub (YAML parsed locally).
- README (website link, dev table, release step 5), CLAUDE.md (commands, architecture, Finish rule,
  gotchas). Electron book: chapter on the website.
- Owner's review: on a narrower desktop window the hero card sat off-centre in the frame behind it
  (it was pinned right with padding on that side only, so a narrow column pushed it against the
  frame's left edge). The stage now hugs the card (`width: fit-content`) with the same margin on
  both sides, the pill is centred under it, the editor window peeks out at the top left; `site:shot`
  also captures 1024 px (checked at 1280, 1024 and 390 px).

## 2026-09-29 — Session 31: virtual desktops researched; Phase 10 planned (no code change)

- The owner asked for a menu that lists the OS's virtual desktops and shows the overlay on only the
  chosen one (one monitor: park the overlay on a desktop of its own), default all desktops. Asked to
  check first whether it is possible, then plan the phase.
- Found on this machine (Windows 11 23H2, three, later four desktops; throw-away off-screen test
  windows only, the owner's desktop never switched): the installed 1.4.1 overlay belongs to no
  desktop (`GetWindowDesktopId` = `GUID_NULL`) and is therefore on all of them — because it has no
  taskbar button. `ITaskbarList::AddTab` puts a window on the current desktop and `DeleteTab` takes
  it off again; `MoveWindowToDesktop` does nothing for a window without a button and returns
  `E_ACCESSDENIED` for another process's window; after hide → show a window lands on the current
  desktop until it is moved again. The registry (`VirtualDesktopIDs`, `CurrentVirtualDesktop`)
  followed the owner's switches and a new desktop live; `Desktops\` held a stale GUID.
- Spike in Electron 44.4.5 with koffi 3.3.2 in the scratchpad (not the repo): registry read in
  1 ms, `CoCreateInstance` fine on Electron's main thread, `setSkipTaskbar(false)` + an immediate
  `MoveWindowToDesktop` placed the window on desktop 2, re-applied after hide/show,
  `setSkipTaskbar(true)` put it back on all desktops.
- Web research (a subagent): no public API lists desktops on Windows or Spaces on macOS; the
  undocumented Windows interfaces change IIDs even in monthly updates; Electron's
  `setVisibleOnAllWorkspaces` is macOS / Linux only (X11 `false` pins to the current workspace,
  Wayland no-op); Node 24 in Electron 44 has no FFI; Notezilla solved the same problem by giving
  its notes top-level windows.
- The owner chose real placement with `koffi` over a dependency-free "mimic" (D78). Phase 10
  planned (`phases/phase-10-virtual-desktops.md`), BACKLOG row added. Nothing implemented; the
  Electron book gets its chapter with the implementation.

## 2026-09-30 — Session 32: Phase 10 (show the overlay on one virtual desktop)

- Implemented `phases/phase-10-virtual-desktops.md` (D79–D82): `virtual-desktops-core.ts` (pure, 16
  tests), `virtual-desktops.ts` (koffi 3.3.2: registry, `IVirtualDesktopManager`, four user32 calls;
  `setVisibleOnAllWorkspaces` on macOS / Linux), `WindowSettings.desktop`, one placement helper in
  `overlay.ts`, adoption of the real desktop, "visible here" show / hide with activation, watchdog
  and hover changes, the *Show on desktop* submenu, tray menu rebuilt on `mouse-move`.
- Checked in mock runs driven through the main-process inspector, the window probed read-only from
  another process (the owner's desktop never switched without asking): listing, moving, restart,
  hide → show, a GPU-kill rebuild, adoption of a move made behind the app's back, all desktops,
  two windows and the tray menu, koffi missing, `--keep-occlusion` on another desktop (page hidden,
  no rebuild), no flash in 15 hide → show cycles. A first flash test looked alarming (730 ms
  exposed) — the owner had switched to the mock's desktop; the poller then counted only moments
  the window was visible and not yet on its target.
- The experiment the plan asked for, with the owner's OK twice: a tray/shortcut activation takes
  Windows to the overlay's desktop — except when the overlay already is the foreground window (found
  and fixed: via the taskbar) and when Windows refuses the foreground (flash stopped). Details in the
  phase file's Result.
- `npm run dist:win`: `win-unpacked` (not installed over the owner's copy) and the portable exe load
  koffi and move the window. Reading koffi's package files was blocked by the session's permission
  classifier; the documented API from the session 31 spike was enough.
- README (feature, *Virtual desktops*, Troubleshooting), site (feature line, FAQ), CLAUDE.md
  (modules, hard rule 6, gotchas). Electron book 3.5: part 17 with two chapters (virtual desktops;
  Win32 / COM with koffi). `npm run check`: 190 tests; `npm run screenshot`: no visual change.

## 2026-09-30 — Session 33: a `/release` skill for new versions (D83)

- The owner asked for a project skill that releases a new version following every release rule.
  Built `.claude/skills/release/SKILL.md` (11 steps: preflight, SemVer version, local checks and —
  when packaging inputs changed — a local `dist:win`, bump + docs, commit / annotated tag / push by
  name, CI, release notes, the owner's publish checklist, Electron book, post-publish check and
  report) and `scripts/release-check.mjs` (`npm run release:check -- pre | ci | post`).
- Found while adding it: `.gitignore`'s unanchored `release/` also ignored `.claude/skills/release/`;
  now `/release/` (only electron-builder's output folder).
- Verified: `pre 1.5.0` on this tree suggests 1.5.0 (minor, from the Phase 10 `feat`; `feat(site)`
  and `docs` don't count), warns that packaging inputs changed (koffi, `scripts/build.mjs` → local
  `dist:win` before tagging), lists the three docs lines that wait for the version, and fails only
  on the uncommitted work of this session. `ci 1.4.1` reports the v1.4.1 run (four jobs, success);
  `post 1.4.1` passes (Latest, 9 files, each `latest*.yml` → attached files, the website links to
  v1.4.1); `post 1.3.0` fails as it should (not Latest). No release made.
- README (*Releasing a new version*: check first, annotated tag, `ci` / `post` checks, the skill;
  dev table), CLAUDE.md (command, "Releasing" line, tree). Electron book: a section on the release
  checklist in the release chapter.
- Noticed, not changed: `rel.json` in the repo root is a GitHub API rate-limit error that was
  committed by accident in `8c06922` (a commit whose message is a shell command); the owner decides
  whether to delete it.

## 2026-09-30 — Session 34: release 1.5.0

- The owner asked for a new release (`/release`, the skill's first run, D83). Since v1.4.1: Phase 10
  (D78–D82) → 1.5.0 (D84); the website (Phase 9) and the release skill are in the range but don't
  change the app.
- `release:check pre`: everything ok, one warning — packaging inputs changed (koffi,
  `scripts/build.mjs`). `npm run check` passed (190 tests), `npm run build`; `npm version 1.5.0
  --no-git-tag-version`; `npm run dist:win`: `Claude-Usage-Setup-1.5.0.exe`,
  `Claude-Usage-1.5.0-Portable.exe`, `latest.yml` with `version: 1.5.0`; koffi in `app.asar`, its
  `.node` file in `app.asar.unpacked/node_modules/@koromix/koffi-win32-x64` (koffi 3.3.2 ships the
  binary in a per-platform package; the lock has the darwin / linux ones for CI). The packaged app
  wasn't started (it shares userData with the installed copy).
- Commit, `main` pushed, annotated tag `v1.5.0` pushed → the release workflow builds the draft; the
  owner publishes it by hand. Release notes drafted for the owner.
- Docs: phase 10 marked "released as 1.5.0" (PROGRESS, BACKLOG, phase file).
- CI (`release:check ci 1.5.0 --wait`): the release run passed — Windows, macOS and Linux builds
  (the first with koffi on macOS / Linux) and *Draft GitHub Release*.
- The owner published it (08:21 UTC). `release:check post 1.5.0` passed: `releases/latest` = v1.5.0,
  9 files, the three `latest*.yml` point at attached files, the website links to v1.5.0 (the
  *Website* run on `main` deployed ~30 s after publishing; Pages sends `Cache-Control: max-age=600`,
  so a browser may show the old page for up to 10 minutes).
- The skill's example of the unpacked native file (`app.asar.unpacked/node_modules/koffi`) was
  wrong for koffi 3.x; corrected in `.claude/skills/release/SKILL.md`. Electron book 3.7:
  changelog, phase list, a section on this first run in the release chapter.

## 2026-09-30 — Session 35: Phase 11 (several desktops per window, desktop picker)

- The owner asked for checkboxes instead of radio items in *Show on desktop*, so one account's
  window can be on desktops 1 and 2 and another's only on 3. Windows has no "some desktops" (a
  window is on one or on all), so a window of several desktops follows the user (D85). Planned as
  Phase 11 and built in the same session.
- Measured before building (no desktop switched by the app): a move onto the current desktop shows
  the window in ~2 ms (off-screen test window, 20 rounds); an invisible logger during the owner's
  own switches saw the `CurrentVirtualDesktop` change notification 0–12 ms after the switch starts.
  With the built follower (mock run, desktops 1, 3, 4) the overlay was on each of its desktops
  20–35 ms after the notification and never on desktop 2.
- The menu: checkboxes in the submenu closed on every click; a list that reopened itself after each
  click was rejected by the owner ("nothing may close"). Offered the picker window or an HTML rebuild
  of the whole menu; the owner chose the picker (D86). Built, rendered offscreen (dark, light, 150 %),
  the ticked-but-locked checkbox redrawn in CSS (Chromium greys it out); the owner tested it with two
  account windows and desktop switches: "everything was right".
- Bug found by the new tests: a click on a desktop that no longer exists counted as *All desktops*
  (`pickDesktop`), fixed. Checks: `npm run check` (195 tests), `npm run screenshot` (overlay
  unchanged), `npm run site:build`.
- Mistake: four questions to the owner were asked in English (the question boxes), although every
  message must be Persian; the owner had to insist. Memory note sharpened.
- README (Virtual desktops, FAQ), site (feature line, FAQ), CLAUDE.md (modules, gotcha), D85–D86,
  phase file, BACKLOG. Electron book: a chapter on this phase. Released as 1.6.0 (session 36).

## 2026-09-30 — Session 36: release 1.6.0

- The owner asked for a new release (`/release`). Since v1.5.0: Phase 11 (D85–D86) → 1.6.0 (D87);
  the other two commits only record the 1.5.0 release.
- `release:check pre`: everything ok, one warning — packaging inputs changed (`scripts/build.mjs`:
  the picker's page and preload). `npm run check` passed (195 tests), `npm run build`; `npm version
  1.6.0 --no-git-tag-version`; `npm run dist:win`: `Claude-Usage-Setup-1.6.0.exe`,
  `Claude-Usage-1.6.0-Portable.exe`, `latest.yml` with `version: 1.6.0`; `app.asar` holds
  `dist/renderer/picker.{html,css,js}` and `dist/preload/picker-preload.js`, koffi's `.node` file is
  in `app.asar.unpacked`. The packaged app wasn't started (it shares userData with the installed
  copy).
- Commit, `main` pushed, annotated tag `v1.6.0` pushed → the release workflow builds the draft; the
  owner publishes it by hand. Release notes drafted for the owner.
- Docs: phase 11 marked "released as 1.6.0" (PROGRESS, BACKLOG, phase file).
- CI: the release run passed — Windows, macOS and Linux builds and *Draft GitHub Release*.
- `release:check ci --wait` stopped on `fetch failed` (a network error while the run was going; it
  only retried on the rate limit), and piping it into `tail` reported exit 0. Fixed: in `--wait`
  mode a network error (fetch's `TypeError`) is retried after 90 s (tested with a fetch that fails
  once); the skill says not to pipe the watch and to run `ci <v>` once if it still ends without a
  result.
