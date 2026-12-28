# Claude Usage — project guide for Claude

Always-on-top desktop overlay (Electron + TypeScript, Windows/macOS/Linux) that shows the user's
Claude plan usage limits — current session, weekly, per-model weekly, weekly split by app — i.e. the
same numbers as Claude → Settings → Usage, refreshed automatically. Since Phase 12 also a ChatGPT
plan's Codex limits (5-hour, weekly, per-model, banked resets) in windows of their own, read through
the user's own Codex.

## Every session

1. **Start:** read `docs/PROGRESS.md` (status, decisions, known issues, session log) and
   `docs/BACKLOG.md` (phase index, general prompts, ideas). When working on a phase, read its plan
   in `docs/phases/phase-N-*.md` (finished phases and older session logs: `docs/archive/`, D88).
   Don't re-decide what is recorded there without telling the user why.
2. **Language:** talk to the user in **Persian (Farsi)**. Code, comments, commit messages and
   everything in `docs/` stay in English. (Exceptions: the Electron book below and the website's Persian page, `scripts/site-fa.mjs`.)
3. **Finish:** run `npm run check`; for UI changes also run `npm run screenshot` and *look* at the
   PNGs. **README images:** if the change alters anything the README screenshots show (card,
   compact pill, banners, colours, fonts, spacing, mock data of their scenarios — see
   `README_IMAGES` in `scripts/screenshots.mjs`), run `npm run screenshot:readme`, look at
   `docs/images/*.png` and ship them with the change (D43); README text that describes the UI and
   the images' `width` attributes (the overlay's CSS width) must match too. The GitHub social
   preview shows the same card and pill: re-render it too (`npm run social-preview`), look at
   `docs/images/social-preview.png` and tell the owner to upload it again (D58). **Website:** the
   site (`site/`) shows overlay renders too (`SITE_IMAGES` in `scripts/site.mjs`) — when they change,
   run `npm run site:images`, then `npm run site:shot` and look at the captures; a new or changed
   feature is also shown on the site (`site/index.html`), which must stay as true as the README (D76):
   **every new user-visible feature gets an explanation *and* a picture of it there** (an overlay
   render added to `SITE_IMAGES`; a big feature a section of its own, like *Groups*), in the same
   session it is built — a line in the feature list alone is not enough (owner, 2026-12-23). Every text changed or added in
   `site/index.html` gets its Persian in `scripts/site-fa.mjs` too (D124; the build fails without it). Then update `docs/PROGRESS.md` (status, session-log entry, new decisions as D-numbers,
   known issues), the phase file (tick Scope items, set Status, fill in **Result**; a phase that is
   now done: `git mv` its plan to `docs/archive/phases/` and point the PROGRESS / BACKLOG links
   there, D88) and the phase table in `docs/BACKLOG.md`, and update the **Electron book** (next section).
   After checking each completed task, commit its changes using Conventional Commits in English
   and push the task branch to origin unless the user asks otherwise. Verify the remote commit
   and report the branch and commit hash. Merges and releases require a separate request.
4. **New larger features** get their own plan file created from `docs/phases/_TEMPLATE.md` and a
   row in `docs/BACKLOG.md` before implementation starts.

## Electron book (the owner is learning Electron with this project)

`D:\Clade usage\electron-book.html` — outside the repo, one self-contained HTML file, **Persian (RTL)**,
teacher-style for someone who knows no Electron. After every phase (and any notable change), add or
extend chapters so nothing that was built goes unexplained: why → Electron concept → real code from
the repo → pitfalls/OS differences → recap → quiz → exercise. Then update its changelog chapter
(`c-changelog`), the phase list and `data-version`/`data-updated` on `#home`. Authoring conventions are
in the comment at the top of the file (code in `<pre><code>` must be HTML-escaped).

The book is local only: do **not** publish or republish it to claude.ai (owner's decision, 2026-09-25).

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Build and run the real app |
| `npm run start:mock` | Run with fake data (`node scripts/start.mjs --mock=<scenario>` for others) |
| `npm run screenshot -- [outDir] [scenario…]` | Render mock scenarios (expanded + compact, and the tray card of some — of every named one) to PNGs (default `./screenshots/`) |
| `npm run screenshot:readme` | Re-render the README images in `docs/images/` (committed) |
| `npm run social-preview` | Render the 1280×640 GitHub social preview to `docs/images/social-preview.png` (committed; uploaded by hand in the repo's Settings) |
| `npm run site` | Build the website into `_site/` and serve it at `http://localhost:4173/Claude-usage/` (rebuilds on changes in `site/`) |
| `npm run site:build` | Only build `_site/` (what `.github/workflows/pages.yml` deploys to GitHub Pages) |
| `npm run site:images [-- <file.png>…]` | Re-render the site's overlay images (2× density) and icons into `site/images/` (committed); with names only those images |
| `npm run site:shot -- [outDir]` | Capture English and Persian at 1280 and 390 px in dark and light, plus English at 1024 px dark (default `./screenshots/site-*.png`). Fails on console errors or 4xx |
| `npm run check` | Typecheck (main + renderer configs) and unit tests |
| `npm run build` / `npm run watch` | esbuild bundle to `dist/` |
| `npm run dist` / `dist:win` / `dist:mac` / `dist:linux` | Build + electron-builder installers into `release/` (never publishes) |
| `npm run make-icon` | Regenerate `build/icon.png` (committed) |
| `npm run release:check -- pre [x.y.z]` / `ci x.y.z [--wait]` / `post x.y.z` | Release checks: before tagging (git state, tag free, SemVer suggestion, release config), the tag's CI run, the published release (files, `latest*.yml`, website) |

**Releasing:** always through the `/release` skill ([.claude/skills/release/SKILL.md](.claude/skills/release/SKILL.md), D83) —
SemVer, checks, docs, commit, annotated tag, CI, release notes; the owner publishes the draft by hand.

To exercise Phase 15.3, run `npm run build` then `node scripts/start.mjs --mock=custom-groups`.
The five fake accounts start in two frames (Work across, Personal stacked) and one free window.
This fixture starts with clean in-memory settings and ignores previous mock settings. Close the mock
before running `npm run screenshot -- screenshots custom-groups custom-groups-light group-stacked group-side-by-side group-light`.
For each custom view the first PNG is Work, `-2.png` is Personal and `-3.png` is the free card.
Named scenarios also render the tray card. For the editor and single-card header run
`npm run screenshot -- screenshots group-create group-rename group-rename-light group-invalid group-single`.
Each of these writes just `<name>.png`. The last has a long Persian name and an empty second group.
With `--mock=custom-groups --screenshot=<file>`, `--group-shot=work` or `--group-shot=personal`
selects one frame for the README and website. A restart test needs a separate scratch settings
file and a harness that bypasses fixture initialization.

For 15.4 use `node scripts/start.mjs --mock=custom-grid` after a build. Five accounts share two
columns. Leave off `--compact` and `--expanded` to keep the mix. All Custom fixtures start clean.
`npm run screenshot -- screenshots/target custom-grid custom-grid-light custom-grid-3 custom-grid-four custom-grid-single`
writes one PNG per name. The light variant runs `custom-grid --theme=light`. The three-column
fixture leaves one empty cell, the four-member fixture also writes Research (`-2`) and a free card
(`-3`), and the single compact card has a long Persian title and four configured columns.

For 15.5 build, then run `node scripts/start.mjs --mock=custom-drag`. Work starts with two
expanded cards in Grid, Personal with two compact cards stacked. Drag Study to Work and fill
the empty cell with Free. Close the interactive mock first, then run
`npm run screenshot -- screenshots/target custom-drag custom-drag-transfer custom-drag-joined custom-drag-detached custom-drag-light`.
Each writes Work, Personal (`-2`) and, where present, a free card (`-3`). Light is a screenshot
variant. Use `--group-shot=work` or `--group-shot=personal` for one frame. These renders illustrate
placement. Exercise native movement separately.

For 15.6 use `node scripts/start.mjs --mock=custom-controls`. Work starts locked, teal,
90% opaque and compact. Personal is collapsed. Archive is hidden. Recover them in the tray
under Custom Groups. `--mock=custom-folded` starts with only two headers and a long Persian name.
Close the mock before `npm run screenshot -- screenshots/target custom-controls custom-controls-light custom-folded custom-folded-light`.
Each pair is Work and Personal (`-2`). Light uses Size 115%. Hidden Archive produces no PNG.

Mock scenarios: the Custom fixtures above, `normal`, `warning`, `critical`, `expired`, `no-credentials`, `rate-limited`,
`offline`, `loading`, `via-desktop`, `desktop-unavailable`, `forecast`, `locked`, `other-account`, `update-ready`,
`several-accounts` (two windows), `first-run` (no Claude Code installed), `renewing`, `renew-offline` (the renewal can't reach Anthropic), `sign-in-again`, `leftover-sign-in` (expired sign-in, no Claude Code),
`chatgpt` (ChatGPT Pro through Codex, per-model limit, banked reset, pace), `claude-and-chatgpt` (two windows), `chatgpt-sign-in`, `chatgpt-no-codex`, `chatgpt-logs`,
`many-accounts` (six windows: the tray card's list scrolls; default screenshot runs render only its tray card)
(defined in `src/main/mock.ts`). Mock runs never start Claude Code or Codex (sign-in, install, renewal only log).
Extra flags: `--compact`, `--expanded`, `--theme=<system|dark|light>`, `--scale=<0.9|1|1.15|1.3|1.5>`,
`--group=<vertical|horizontal>` (mock runs: every company's windows — two or more — packed into a group, Phase 14; without it ordinary mocks place them freely, unlike the real app, where groups are the default, D122; a screenshot shows a group as one picture),
`--screenshot=<file>` (render, save PNG, quit; more windows → `<file>-2.png` …), `--tray-card` (with `--screenshot`: the tray card instead), `--keep-occlusion` (Windows: leave Chromium's window
occlusion tracker on, to test the blank-overlay watchdog, D60). Mock runs use a separate userData dir and keep
notification records and usage history in memory; screenshot runs never notify or grab shortcuts.

Custom mocks seed their groups on every launch. For a restart test, keep fake sources, choose
a disposable userData path, use a disk-backed SettingsStore there and seed only the first launch.
Disable desktop activation, shortcuts and notifications. Compare the saved state after fits settle.
See the [Phase 15 verification and manual steps](docs/archive/phases/phase-15-custom-groups.md#2026-12-28--157-complete).

## Architecture

```
src/
  shared/types.ts        Type-only contracts between main, preload, renderer (no runtime values)
  shared/format.ts       Time/text formatting for the renderer and notification text          [pure]
  main/                  Electron main process
    main.ts              Wiring: settings, the window list, tray, menu, IPC (routed per window), power/display events, CLI flags
    overlay.ts           One window + its account: usage service, cache, history, notifier, credentials watch, fit/drag/hover/rebuild/watchdog (Phase 7)
    credentials.ts       READ-ONLY access to Claude Code's OAuth token (file / macOS Keychain)   [pure]
    claude-accounts.ts   Several accounts: config folder → sign-in / .claude.json / Keychain name, menu, --claude-config-dir [pure]
    usage-api.ts         net.fetch GET api.anthropic.com/api/oauth/usage
    usage-errors.ts      UsageHttpError, Retry-After parsing                                       [pure]
    usage-parse.ts       Raw JSON → UsageSnapshot (tolerant; limits[] first, legacy keys fallback) [pure]
    usage-source.ts      UsageSource contract, SourceUnavailableError, ClaudeCodeSource           [pure]
    desktop-source.ts    Claude Desktop's plan-usage-history.json: read, parse, watch (no network) [pure]
    file-watch.ts        Debounced folder watch for one file name (survives atomic renames)       [pure]
    hover.ts             Opaque on hover: polls cursor vs window bounds while see-through (D57)   [pure]
    recovery-core.ts     Crash-loop budget, relaunch target (portable exe / AppImage), process-gone text (D60) [pure]
    claude-code-launcher.ts  Finds a directly runnable Claude Code; "Open Claude Code" (D34, D53); sign-in / install terminals (Phase 8) [pure]
    claude-code-renewal.ts   Background renewal: hidden `claude -p /usage`, output check, schedule (Phase 8) [pure]
    codex-accounts.ts    ChatGPT accounts (Phase 12): `codex:` account keys, CODEX_HOME folders, labels, findCodexBinary [pure]
    codex-app-server.ts  The user's Codex over stdio JSON-RPC: limits read, ChatGPT sign-in, error classes [pure]
    codex-usage.ts       Codex rate limits / session-log records → UsageSnapshot (tolerant; buckets, banked resets) [pure]
    codex-source.ts      CodexSource (app server) and CodexLogsSource (session logs), the log reader [pure]
    codex-port.ts        Port 1455 of Codex's browser sign-in: probe, and freeing it from Windows' reserved ranges (elevated, on the user's click; D115) [pure]
    usage-service.ts     Source selection (Auto/single, per window's provider), polling, backoff, status, emits 'change' [pure]
    notifications-core.ts  75/90/100 % + reset notices: once per limit/threshold/window (D35)   [pure]
    notifications.ts     Shows them (Electron Notification), records in notifications.json
    pace.ts              24 h snapshot history (usage-history.json) + "at this pace" forecast   [pure]
    shortcuts-core.ts    Global shortcut defaults, validation, labels                           [pure]
    shortcuts.ts         globalShortcut registration (show/hide, lock/unlock)
    update-core.ts       Update mode per build, check schedule, menu label, notification texts   [pure]
    updater.ts           electron-updater: check GitHub Releases, download, install on quit/menu
    log.ts               Rotating log in app.getPath('logs'); every line goes through redact()     [pure]
    settings.ts          settings.json in userData (sanitized, atomic writes)                     [pure]
    login-item.ts        Launch at login per OS (Electron API on Win/macOS, XDG autostart on Linux)
    login-item-core.ts   Reconcile setting ↔ OS, Task Manager flag parsing, Linux .desktop entry  [pure]
    snapshot-cache.ts    last-usage.json — last good snapshot, shown as stale on startup
    window.ts            Frameless transparent always-on-top window, fit-to-content, multi-monitor, lock
    groups.ts            One frame per resolved ID, slot placement, stacking, desktops, recovery and capture order
    card-motion.ts       Per-window manual movement, placement guards, cancellation and quiet timer [pure]
    group-drop.ts        Frame containment, overlap fallback and validated drop patch [pure]
    group-lifecycle.ts   Live frame plan, desktop inheritance, visible drops, frame positions and DPI rounding [pure]
    group-core.ts        Auto settings, grid column limits, fitted linear/grid plans and drop targets [pure]
    group-membership.ts  Saved custom groups, membership edits and active groups by mode (Phase 15.1) [pure]
    group-presentation.ts   Palette, saved controls and effective visibility, lock and opacity [pure]
    group-management.ts  Menu targets, labels, validated settings patches and one-shot name edits [pure]
    group-editor.ts      Single sandboxed group name editor, placement and window-scoped IPC
    window-core.ts       Where a resized window goes (edge anchoring, stays on its display); free spot for a new one; a popup at the cursor [pure]
    virtual-desktops-core.ts  Desktop list from the registry values, GUID bytes, saved set ↔ list, target desktop, adoption, checkbox menu entries (Phases 10, 11) [pure]
    virtual-desktops.ts  Windows: koffi → registry (read-only, plus a change watch) + IVirtualDesktopManager + user32 foreground; macOS / Linux: setVisibleOnAllWorkspaces
    desktop-picker.ts    Windows: the "Show on desktops…" window — a checkbox grid (windows × desktops) that stays open (Phase 11)
    tray.ts / tray-icon.ts  One tray icon for the app (D108): the app icon drawn into PNGs at runtime (also build/icon.png) [tray-icon pure]
    tray-card.ts         The tray card: every account's limits and reset times while the cursor is on the tray icon or the card (D108, D109)
    tray-card-core.ts    Its content, Linux's tooltip text, its place next to the icon, its size limits, where it stays open [pure]
    menu.ts              Native tray, account and group frame menus
    mock.ts              Fake data sources for dev and screenshots                                [pure]
    fixtures/            Real API responses used by tests
  preload/preload.ts     contextBridge → window.overlay (OverlayApi); picker-preload.ts → window.picker (DesktopPickerApi);
                         tray-card-preload.ts → window.trayCard (TrayCardApi); group-preload.ts → window.groupFrame (GroupFrameApi)
                         group-editor-preload.ts → window.groupEditor (GroupEditorApi)
  renderer/              Sandboxed UI: index.html, styles.css (dark + light theme vars), renderer.ts (DOM),
                         marks.ts (Claude's and OpenAI's marks before an e-mail, D97);
                         picker.html / picker.css / picker.ts — the desktop picker's page;
                         tray-card.html / tray-card.css / tray-card.ts — the tray card's page (uses styles.css);
                         group.html / group.css / group.ts — a group frame's page (uses styles.css; header height and
                         padding = GROUP_METRICS in group-core.ts)
                         group-editor.html / group-editor.css / group-editor.ts — create and rename form
scripts/                 build.mjs, test.mjs, start.mjs, screenshots.mjs, social-preview.mjs, make-icon.mjs,
                         site.mjs (website: build with release data, serve, images, captures),
                         site-fa.mjs (the website's Persian texts: [English HTML, Persian HTML] pairs, D124),
                         release-check.mjs (release checks before tagging / CI / after publishing)
.claude/skills/release/  The /release skill: the whole release procedure (D83)
site/                    Website (GitHub Pages, Phase 9): index.html, 404.html, styles.css, app.js, sitemap.xml,
                         images/ (overlay renders + icons from `npm run site:images`, committed); {{…}} filled by site.mjs
build/                   icon.png (generated, committed), installer.nsh (NSIS uninstall hook)
.github/workflows/       release.yml — tag v* → build on 3 OSes → draft GitHub Release;
                         pages.yml — site/ changes on main or a published release → build → GitHub Pages
docs/                    PROGRESS.md, BACKLOG.md (phase index), phases/ (_TEMPLATE.md + plans of phases
                         not done yet), archive/ (finished phase plans in phases/, session logs by month),
                         images/ (README screenshots, from `npm run screenshot:readme`; social
                         preview, from `npm run social-preview`)
```

Data flow (per overlay window, `overlay.ts`): its `UsageService` asks the sources in order — Auto: Claude Code (credentials → fetch
→ parse), then Claude Desktop's history — → emits `change` → the window gets its `AppState`
(`state:changed`) and main updates the tray; while Opacity < 100 % it also pushes `hover:changed` (D57). Each fresh `ok` snapshot first goes into the history (pace
forecast in `AppState.forecast`) and through the notification check. A source throws `SourceUnavailableError` to hand over to the
next one; other errors are reported as they are (no fallback on network errors). The renderer sends back
`usage:refresh`, `view:set-compact`, `window:resize` (content size), `menu:show`, `window:close`,
`page:visibility` (blank-overlay watchdog, D60); main routes each to the window whose `webContents`
sent it.
Sign-in is always the user's own Claude Code (Phase 8, D66–D70): *Sign in* / *Install Claude Code* /
*Add account (sign in)…* open a terminal that runs `claude auth login` (after Anthropic's installer);
an expired sign-in makes the window's `Overlay` ask main to run Claude Code hidden with its local
`/usage` command, which renews Claude Code's own token; the credentials watch then loads fresh numbers.
Every window shows one account, never one another window shows (`settings.windows`: account,
position, compact, virtual desktops; the first is the main window, D62). Every account is a folder
of the app's own (D104): a Claude Code config folder (CLAUDE_CONFIG_DIR, `~/.claude-account-N` from
*Add account (sign in)…*) or `codex:<CODEX_HOME>` — never Claude Code's `~/.claude` or Codex's
`~/.codex` (the computer's own sign-in, refused when picked); account null = a window without an
account yet (polls nothing, offers *Sign in to Claude* / *Sign in to ChatGPT*; a new account goes
into it). Switching a window moves its credentials watch, cached snapshot, pace history and
notification records to that account (`userData/accounts/<key>/`) and discards a request still
running for the old one. Custom groups may override global opacity and add a local lock. Size, theme, source, interval and notifications remain global. Claude
Desktop's samples count only for the shown account's org (D51).
Groups (Phases 14–15, D119–D122, D125–D149): `Groups.sync()` in `updateTray()` reconciles frame
windows by resolved ID. Construct all restored overlays before starting services, since a poll
updates the tray synchronously. `framePlan` uses `resolveGroups` with live overlays. Auto groups an
enabled provider from two windows, Custom shows a named frame from one open assignment and Free
shows no frames. The tray and cards offer *Grouping*. Auto keeps provider menus. In Custom,
*Grouping* on a card handles assignments and *Custom Groups* in the tray manages all definitions,
even with one card open. Frame and tray actions share `customItems`. A custom group's saved `order` is
the assignment list, including closed accounts. `reorderGroup` translates the visible destination
before `moveAccount`. Never save a resolved subset as custom membership. Cards defer fitting during
a drag. Route both free and grouped drops through `Groups.dropped`. Keep the last planned frame
size for edge anchoring (D129). Desktop sets live on the windows. A surviving member supplies the destination set to
joiners even at slot zero. `Groups.adoptDesktop` shares a picker or Task View change with peers.
Group commands recheck the original window, mode and saved targets. Compose create + assignment
before one store update. The editor sends only a name or cancel through its own `webContents.ipc`.
Validate the main frame and request again before committing, then `broadcast()` to refresh the
tray, frames, overlays and picker. Never accept a group ID from a renderer.
Only `CustomGroupLayout` includes Grid. Keep `GroupLayout`, `GROUP_LAYOUTS` and `--group` linear.
Every custom definition keeps `columns` (1–40, default 2). The native Grid Columns submenu appears
in Grid only, including for empty definitions. Validate the previous choice again before changing it.
`groupPlan` uses each occupied column's widest card and each row's tallest card. Store the visible
slots on the live frame. `dropIndex` uses those slots in screen DIPs, with gap midpoints going
left/up and a final empty cell going to the last member. For incoming members, use
`insertionIndex` on those original slots and insert before the next visible key or append.
Custom tests the final card centre against visible frame bounds before choosing a slot. Check
`Groups.eligible` and `dragContext` whenever adding a visibility or interaction state. Native
Windows frame order takes precedence on overlaps, then frame activation and saved order.
`CardMotion` consumes one manual move per window. On Windows send `will-move` before changing
bounds and `moved` afterwards in a test. macOS and X11 wait 400 ms. X11 also requires an
unexplained move under the pointer. Keep all overlay placements on `Overlay.moveTo` and fit
using the anchored plan, the one-DIP tolerance and unchanged native readback (D137, D141).
In Custom, compute native and renderer policy with `presentation`. Keep hidden and collapsed
members grouped and polling. `Overlay.requested` records transient global visibility. Only
`applyPresentation` should show cards, including first fit and rebuild. Track hover once on the
frame and distribute it to visible members. Use `Groups.visibleHere` for header-only toggles and
`syncHeaders` for desktop adoption before hiding. Revalidate both ends of a drag against current
settings. Never persist a second compact preference or take group IDs or styles from a renderer.
On release from a folded group, use `unfoldedSlots` before destroying the frame. Use
`releaseBounds` for a covered menu removal or a pending size change, never for a user drop.
Keep the previous logical size for edge anchoring despite two DIPs of native rounding. A minimum
height readback applies only to a collapsed frame until the bounds change. Replay active hover on
frame load. Number colliding menu labels and names that already look numbered (D146–D149).

A ChatGPT window (Phase 12, D89–D95) has an account key `codex:<CODEX_HOME>`; its
service asks `codex` (the user's Codex binary, run hidden: `codex app-server` → `initialize` →
`account/read` → `account/rateLimits/read`, then stdin closed) and falls back to `codex-logs` (the
newest `rate_limits` record in `<CODEX_HOME>/sessions/**/rollout-*.jsonl`, same account only). Its
own source mode is `settings.codexSource`. Sign-in = Codex's `account/login/start` → ChatGPT's page in
the user's browser → `account/login/completed`.

`[pure]` modules must not import `electron`, so `npm test` can run them under plain Node.

## Hard rules

1. **Claude Code credentials are read-only.** Never write, refresh or rotate the OAuth token: refresh
   tokens are single-use, so refreshing would log Claude Code out (decision D3). Never log or print
   the token, never send it anywhere except the `Authorization` header to `api.anthropic.com`,
   never pass it to the renderer. When inspecting the credentials file, print key names only.
   Letting the user's own Claude Code renew its own token (Open Claude Code, the hidden `/usage`
   run, D34 / D67) is allowed — the app itself never touches the refresh token.
2. **The usage endpoint is unofficial and changes.** Keep `usage-parse.ts` tolerant. For any new
   response shape, add a fixture in `src/main/fixtures/` and a test. Poll politely: default 180 s,
   minimum 60 s, honour `Retry-After`, back off on errors; don't add request-heavy features.
3. **Renderer security:** `contextIsolation`, `sandbox`, no `nodeIntegration`, CSP without
   `unsafe-inline`. Build DOM with the `h()`/`s()` helpers and `textContent` — never `innerHTML`
   with data. Styles from script only via CSSOM (`el.style.x = …`).
4. **Network goes through Electron `net.fetch`** so system proxy/VPN settings apply
   (electron-updater's update checks use Electron's `net` too).
5. **Cross-platform by default.** Consider Windows, macOS and Linux for every feature (tray click
   behaviour, Keychain, autostart, transparency, Wayland). Record gaps in `docs/PROGRESS.md`.
6. **Dependencies:** no new runtime dependencies without asking the user; dev deps only if justified.
   The runtime dependencies are `electron-updater` (D45) and `koffi` (D78, exact version, native;
   `require`d lazily on Windows only, D82); runtime deps stay `external` in `scripts/build.mjs` and
   electron-builder packs them into `app.asar` (koffi's `.node` file into `app.asar.unpacked`).
   Through koffi only public, documented Windows APIs — never `IVirtualDesktopManagerInternal`.
7. **No claude.ai sign-in in the app** (D28): Anthropic does not permit third-party apps to offer
   Claude.ai login or to collect/store claude.ai session tokens — no embedded login window, no
   browser-cookie reading, no pasted `sessionKey`, no OAuth flow of our own (not even with Claude
   Code's client id). Signing in = the user's own Claude Code running `claude auth login` in a
   visible terminal (D66). From Claude Desktop's folder read only `plan-usage-history.json`; never
   its sign-in (D26).
8. **Severity colours live in two places** — keep them in sync: CSS vars in
   `renderer/styles.css` (the tray card's page loads it too) and SVG gradients in
   `renderer/index.html`. (The tray icon is the app icon since D108 — no severity colour.) (The card's accent is separate: `--brand-rgb` & co., coral for Claude,
   periwinkle for `.provider-codex`; the update dot stays coral everywhere. The products' marks
   before an e-mail — `src/renderer/marks.ts`, copies in `site/index.html` — keep their own colours,
   D97.)
9. **ChatGPT only through the user's own Codex** (Phase 12, D89): never read Codex's `auth.json` (only
   its existence / time, for the watch), never handle a ChatGPT token, never call chatgpt.com from the
   app, never redeem a banked reset (`account/rateLimitResetCredit/consume`), never start a thread or
   turn (no prompts). Codex is spawned directly (no shell), with the account's `CODEX_HOME`, without
   API-key variables, in `userData/codex-runs`, and ended by closing its stdin (tree kill after a
   timeout). Session logs: read only `session_meta`'s account id and `token_count`'s `rate_limits` —
   never prompts or answers.

## Gotchas

- VS Code / Claude Code terminals set `ELECTRON_RUN_AS_NODE=1`; plain `npx electron .` then runs as
  Node (`app` is undefined). Always use `npm start` / the scripts — they unset it.
- **Never run `claude -p "/usage"` through a shell** (Git Bash / MSYS rewrites a leading `/` into a
  Windows path, and Claude Code then sends it to the model as a real prompt — it happened once in
  the Phase 8 research). The app spawns the binary directly (`runHidden`); to try it by hand, use a
  Node script, not Bash. Only one real `/usage` run on the owner's default account per session, and
  never on an account the owner didn't ask about — use an empty or fake config folder instead.
- Each hidden `/usage` run leaves an empty `projects/<…claude-code-runs>/memory` folder in that
  account's Claude Code config (no session file, thanks to `--no-session-persistence`).
- Windows drag regions (`-webkit-app-region: drag`) swallow mouse events: no `:hover` or
  `contextmenu` on the card; interactive elements need `no-drag`. Right-click on the drag area
  arrives as the window's `system-context-menu` event (handled in `main.ts`).
- The window is sized by the renderer (`fitWindow()` in `renderer.ts` → `window:resize`); `freeBounds` keeps
  the edge nearest the screen border fixed, so a corner-parked overlay grows away from the corner.
  The renderer reports exact (fractional) CSS pixels; the window gets them × the Size zoom factor,
  rounded up once (a zoom change doesn't fire the `ResizeObserver`, so `main.ts` re-fits from the
  last reported size). The window *is* the card — no transparent margin, hence no drop shadow — so
  the card can touch any screen edge (D42); `fitWindow()` stretches the card over the ≤ 2 px left
  by rounding to whole DIPs. Don't add padding to `#app` or an outer `box-shadow` to `.card`.
- Windows: `setAlwaysOnTop(true, 'floating' … 'status')` puts the window behind the taskbar, and it
  loses topmost whenever the taskbar isn't topmost. Always go through `applyAlwaysOnTop()`
  (`'pop-up-menu'` on Windows, D61); check the real state with `GetWindowLongPtr(GWL_EXSTYLE)`
  (`WS_EX_TOPMOST`), not `win.isAlwaysOnTop()`, which only echoes the last call.
- Chromium stores a zoom level per page in `userData/Preferences` and prefers it to
  `webPreferences.zoomFactor`; `main.ts` re-applies the Size setting on `did-navigate` (D38).
- Screenshots are in physical pixels (125 % scaling → 1.25× the CSS size).
- TypeScript 7 (native `tsc`) is used only for type-checking; esbuild does the bundling.
- To stop a test run of the app, kill its own PID tree — not every `electron.exe`.
- All mock runs share `userData/mock-data` and therefore one single-instance lock: while a mock or
  screenshot run is open (e.g. from a parallel session), another one quits at once. The screenshot
  script reports that as "no image written".
- The installed app and `npm start` share userData (`%APPDATA%\Claude Usage`) and therefore
  the single-instance lock: `npm start` exits at once while the installed app runs. Quit it first.
  Mock runs use their own userData and are not affected.
- The packaged exe also runs as plain Node when `ELECTRON_RUN_AS_NODE=1` is inherited; start it via
  `explorer.exe <exe or .lnk>` from these terminals.
- To try the real app (real sources) while the installed one runs: a scratch entry script that calls
  `app.setPath('userData', <scratch>)` and then `require`s `dist/main/main.js`, started with the
  `electron` binary (add `--remote-debugging-port=<port>` to capture the page via DevTools). Never let
  a test copy share the installed app's userData — its `second-instance` would reveal (and may
  activate) the owner's overlay. Kill the test copy by its PID tree (session 38).
- Codex's exact app-server protocol for the installed version: `codex app-server
  generate-json-schema --out <dir>` (into the scratchpad). Probe Codex with a Node script, read-only
  (`account/read`, `account/rateLimits/read`), and print shapes, never e-mails or ids.
- `APP_ID` in `main.ts` = `build.appId` in `package.json` = the Run-key value name that
  `build/installer.nsh` removes (`${APP_ID}`). Change all three together.
- Windows login items: Electron 44's `launchItems` / `executableWillLaunchAtLogin` ignore paths
  with spaces; `login-item.ts` uses `openAtLogin` + the StartupApproved flag instead (D18).
- `npm run dist:win` builds Windows only; the dmg needs macOS and the Linux packages Linux — CI
  (`release.yml`) builds all three.
- Updates (D45–D48): release file names must not contain spaces (electron-updater maps them to
  dashes, GitHub to dots → 404); every release needs its `latest*.yml` attached and must be a
  normal release, not a pre-release (the updater reads `releases/latest`). The updater is off in
  dev, mock and screenshot runs. To test it locally, build two versions under another identity
  (own `appId` / `productName` / `extraMetadata`, `publish` = generic `http://127.0.0.1:<port>/`)
  and serve the newer one's output folder — never test on the owner's installed app.
- Website in two languages (D124): `site/index.html` is the English source; `/fa/` is generated from it at
  build time with the pairs in `scripts/site-fa.mjs` — never write a second HTML page. A pair whose English
  is no longer on the page, or a text without a pair, fails the build (and the deploy). `<em>`, `<code>` and
  `<kbd>` hold the app's own English labels and stay English. Use logical CSS properties (`inset-inline-*`,
  `margin-inline-*`), not left / right. `npm run site` doesn't watch `site-fa.mjs`: restart it.
- Website (Phase 9, D74–D77): the page makes no request to any other site (CSP in a meta tag, no
  inline script / style, no web fonts, no analytics) — keep it that way. Download links come from
  `releases/latest` at build time, so file names must keep matching `ASSETS` in `site.mjs` (D46
  names). `site/index.html` isn't viewable as is (`{{…}}` placeholders): use `npm run site`. The
  site lives under `/Claude-usage/`; `404.html` uses root-relative links for that. Electron quits at
  once when an `http://` URL is on its command line (why `--shot` passes a port), and `img.decode()`
  never settles for off-screen `loading="lazy"` images.
- Virtual desktops (Phase 10, D79–D82): on Windows a window belongs to a desktop only through its
  taskbar button (`skipTaskbar` = on all desktops), and a hidden window loses its desktop — every show
  must go through `Overlay.placeOnDesktop()`, and the real desktop (`syncDesktop()`) must be read
  *before* hiding. `win.isVisible()` is true on another desktop (the window is cloaked): decide
  show / hide with `isVisibleHere()`. `MoveWindowToDesktop` works only inside the app's own process
  (`E_ACCESSDENIED` from a helper; reading the desktop from outside works). Activating a window
  (`focus()`) switches the user's desktop: only on the user's request, and never in a test without the
  owner's OK. Ordinary mock runs keep a chosen desktop in `mock-data/settings.json`, so a mock window may open
  on another desktop. Windows knows only "one desktop" or "all": a window on several desktops (Phase
  11, D85) follows the user — a registry watch (`RegNotifyChangeKeyValue`, waited for with a koffi
  `.async` call) runs while such a window exists and moves it on every switch into its set.
- Groups (Phase 14): never `setPosition` a window in a loop or on every layout — on a 125 % / 150 %
  display the window grows by a pixel per call (D121); use `Overlay.moveTo()` / `setBounds` with the
  wanted size, and treat a one-pixel size difference as rounding. Topmost windows keep the stacking
  order they were last raised in: a card shown after its group's frame was created can lie under
  it — `Groups.raise()` (`moveTop()`, only for shown windows: it also shows a hidden one). To test
  main-process behaviour without a mouse, start a mock run with `--inspect=<port>` before the app
  path and evaluate in the main process (`process.mainModule.require('electron')`); a window's
  `emit('will-move')`, `setBounds(…)`, `emit('moved')` exercise the Windows drag handlers.
- Radio menu items on either side of a separator are two radio groups, and Electron shows the first
  item of a group as checked when none is: never put a separator inside one set of choices (the
  group menu showed *Stacked* and *Off* both checked, session 60).
- Native menus close on every click (Win32; Electron can't keep them open). Anything the user ticks
  several times in a row belongs in a window of its own, like the desktop picker (D86) — not in a
  menu, and not in a menu that reopens itself (the owner rejected that). The portable exe doesn't pass its stderr on: read a test run's inspector URL
  from `http://127.0.0.1:<port>/json`.
