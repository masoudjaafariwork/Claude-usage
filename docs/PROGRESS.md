# Progress

Living record of where the project stands. Update it at the end of every session (see `CLAUDE.md`).

## Current status

| Phase | Status |
| --- | --- |
| [1 — MVP overlay](archive/phases/phase-1-mvp-overlay.md) | ✅ Done (2026-09-24) |
| [2 — Packaging, app icon, launch at login](archive/phases/phase-2-packaging.md) | ✅ Done (2026-09-24) |
| [3 — Fallback data source (Claude Desktop), source selection & diagnostics](archive/phases/phase-3-fallback-source.md) | ✅ Done (2026-09-25) — claude.ai sign-in dropped (D28) |
| [4 — UX: notifications, click-through, shortcut, size, pace forecast, theme](archive/phases/phase-4-ux.md) | ✅ Done (2026-09-26) |
| [5 — App auto-update](archive/phases/phase-5-auto-update.md) | ✅ Done (2026-09-26) — real release test: 1.0.0 found and downloaded 1.1.0 (owner, *Check for updates*) |
| [6 — Several Claude Code accounts (config folders) with a switcher](archive/phases/phase-6-accounts.md) | ✅ Done (2026-09-26) — released as 1.1.0 |
| [7 — A window per Claude Code account](archive/phases/phase-7-account-windows.md) | ✅ Done (2026-09-28) — released as 1.3.0 |
| [8 — Sign in through Claude Code, keep the sign-in fresh](archive/phases/phase-8-sign-in.md) | ✅ Done (2026-09-28) — released as 1.4.0, fix D72 in 1.4.1, fix D111 in 2.1.1; browser sign-in, install and renewal of a really expired token: owner's manual tests |
| [9 — Project website (GitHub Pages)](archive/phases/phase-9-website.md) | ✅ Built (2026-09-29) — goes live when the owner switches Pages to *GitHub Actions* and pushes |
| [10 — Show the overlay on one virtual desktop](archive/phases/phase-10-virtual-desktops.md) | ✅ Done (2026-09-30) — released as 1.5.0; owner's manual tests pending (real tray click on another desktop, Task View drag, removed desktop) |
| [11 — Several desktops per window, and a desktop picker](archive/phases/phase-11-desktop-sets.md) | ✅ Done (2026-09-30) — released as 1.6.0; tray-opened picker, restart and Task View drag with a set: owner's manual tests |
| [12 — ChatGPT limits through the user's own Codex](archive/phases/phase-12-chatgpt-codex.md) | ✅ Done (2026-11-29) — released as 1.7.1 (1.7.0 built, not published); fix D113 (sign-in with a one-time code) in 2.1.2, D115 (free port 1455) in 2.2.0, D117 (a sign-in Codex couldn't check is kept) in 2.2.1; browser sign-in to the end, a second ChatGPT account, macOS / Linux: owner's manual tests |
| [13 — Claude usage through Claude Code's own `/usage`](phases/phase-13-usage-through-claude-code.md) | Planned |
| [14 — Groups: every window of one company in one frame](archive/phases/phase-14-groups.md) | ✅ Done (2026-12-22) — released as 2.3.0, Windows stacking fix in 2.4.1. Manual checks pending for dragging, restart, virtual desktops, macOS and Linux. |
| [15 — Custom account groups](archive/phases/phase-15-custom-groups.md) | ✅ Done (2026-12-28) — released as 2.4.0, Windows stacking fix in 2.4.1. Hardware and platform checks pending. |

Each phase has its own plan file (scope, notes, acceptance criteria, ready-to-paste prompt, result):
planned and running phases in [`phases/`](phases/), finished ones in
[`archive/phases/`](archive/phases/) (D88). Index and general prompts: [`BACKLOG.md`](BACKLOG.md).

## What works today (Phases 1–12, 14 and 15)

- **Custom account groups (Phase 15)** — *Grouping* on a card or in the tray selects Auto, Free
  or Custom. In Custom, the card's *Grouping* menu creates, moves and detaches. *Custom Groups*
  in the tray creates empty groups and manages every saved group. The tray and frame both offer
  rename, layout and ungroup. Each frame has independent positioning and a shared set of desktops.
  *Grid* adds *Grid Columns* (1–40, default two). Drag within a grid to reorder by cell.
  Drop a card's centre in a visible, expanded, unlocked Custom frame to join, transfer or reorder. Drop outside
  all frames to detach at the release position. Try `--mock=custom-drag` after a build.
  Set a header accent, override or inherit opacity, and compact or expand the open cards together.
  A collapsed group keeps its header. A hidden group keeps polling. A group lock adds click-through
  independently of the global lock. Recover from *Custom Groups* in the tray with *Show Group*,
  *Expand Group* and *Unlock Group*. Try `--mock=custom-controls` and `--mock=custom-folded`.
  On menu removal, a covered card looks for a free spot. Ungrouping a collapsed frame uses
  its expanded layout. Configurations survive mode switches. For the
  [five-card fixture and verification](archive/phases/phase-15-custom-groups.md#result) use
  `node scripts/start.mjs --mock=custom-groups` or `--mock=custom-grid` after a build.

- **Auto groups (Phase 14):** two or more windows of one company are packed into one frame — the default,
  stacked (D122); menu → *Group Claude windows* / *Group ChatGPT windows* (shown for a company with
  two windows or more) → *Stacked, one under another* / *Side by side* / *Off — place each window
  freely*. The frame is a window of
  the app's own behind the cards, with a tinted background and a header ("Claude · 2 accounts", ⋯).
  The cards sit in it at fixed slots, 8 px apart (× Size). Dragging the frame moves all of them;
  a card dragged inside its group goes into the slot it is dropped at and can't leave the group; a
  card that changes size re-packs it. New windows of the company join, closed ones leave. The
  frame's menu (⋯, right-click) switches the layout and has *Ungroup*; *Off — place each window
  freely* leaves every window where it is, free as before. Lock, always on top, Size, Opacity (with
  opaque on hover), show / hide, *Move to display*, *Reset position* and virtual desktops (one set
  per group) apply to the frame with its windows. Ordinary mocks group only with
  `--group=<vertical|horizontal>`; screenshots show a group as one picture (D119–D122).
- **Accounts of the app's own, no default account (D104):** every account is a folder the app
  signs in (or one the user adds): Claude Code's `~/.claude` and Codex's `~/.codex` — the computer's
  own sign-in, used by terminals and editors — are never read, never listed and refused in *Add
  folder…* / `--claude-config-dir` / `--codex-home`. A window without an account (the first start,
  or after its account was removed) polls nothing and says *Sign in to see your limits* with **Sign in
  to Claude** (a new `~/.claude-account-N`, `claude auth login` in a terminal, Install first when
  Claude Code is missing) and **Sign in to ChatGPT** (a new `~/.codex-account-N`, Codex's browser
  sign-in); the new account shows in that window. *Remove folder* works for every Claude and
  ChatGPT account: its window closes (the last one stays, without an account) and the app's cached
  data of it goes; the folder stays on disk. Replaces D101 (ChatGPT found at first run).
- **One tray icon and the tray card (D108):** a single tray / menu-bar icon for the app — the app's
  own icon (with the coral update dot while an update waits). While the cursor is on it (Windows,
  macOS), a small card next to it lists every overlay window's account: product mark, e-mail (or
  folder with *Show account* off), plan, a status line when the numbers aren't fresh (faded,
  "updated 2h ago"), and per limit a bar, the percentage, the time left until it resets and the
  clock time of the reset (extra usage with its amounts). On Linux the same list is the icon's
  tooltip. A left click shows or hides all overlays; the tray menu is the window's menu with one
  window and the menu of all windows with several (D63's checkboxes per account, compact / refresh /
  position for all). Replaces D102's icon per account. The card is never taller than 480 px or its
  screen's work area (smaller screens, a larger Size): more accounts scroll, and the card stays open
  while the cursor is on it (D109).

- **ChatGPT limits through the user's own Codex (Phase 12):** *Sign in to ChatGPT* (or *ChatGPT
  account* → an account) gives a window a ChatGPT account: a "ChatGPT Usage" card in
  periwinkle with the plan, e-mail (and workspace), the 5-hour window as the ring, the weekly window,
  per-model limits ("GPT-5.3-Codex-Spark · weekly"), banked resets, credits and workspace notices —
  the numbers of `chatgpt.com/codex/settings/usage`, with the same pill, pace forecast, notifications
  ("ChatGPT · …") and tray ring; OpenAI's mark before the e-mail (D97). Every 3 min the user's own Codex (command-line tool, Codex app or
  editor extension) runs hidden for 2–3 s: `codex app-server` → `account/read` →
  `account/rateLimits/read`; Codex uses and renews its own sign-in, the app never sees it. Fallback:
  the newest limits record in Codex's session logs (same account, ≤ 20 min; *Codex session logs
  only* shows older ones "as of …"). *Sign in* opens ChatGPT's sign-in page through Codex in the
  browser; *Add account (sign in)…* makes `~/.codex-account-N`; *Add Codex folder…*;
  `--codex-home=<folder>`; *Get Codex* when there is none (D89–D95, D104).

- Frameless, transparent, always-on-top overlay; drag anywhere; position remembered; stays reachable
  when monitors change; "Move to display" menu for multi-monitor setups. The window is exactly the
  card, so it can sit flush against any screen edge (D42). A drop stays under the cursor, also across
  monitors with different scaling and across two monitors (D44).
- Expanded card: session ring with reset countdown, weekly limits (all models + per-model) as bars,
  "this week, by app" split, extra-usage row when enabled, status banner, footer freshness.
- Compact pill: session + every weekly limit (all models, per-model) as mini rings; menu →
  *Compact mode shows* hides any weekly one (D33). Under each ring's label, small, the time until
  that limit resets ("in 2h 17m", "in 4d 17h"; red once the limit is reached) (D99). Refresh and
  expand buttons on the right.
- Tray icon (one for the app, D108): the app icon; hovering it shows the tray card with every
  account's limits and reset times; its menu (show/hide, refresh, compact, always-on-top, opacity,
  refresh interval, move to display, reset position, quit) acts on all windows.
- Polling every 3 min (configurable 1–10 min), extra poll ~5 s after the earliest reset, backoff on
  errors, `Retry-After` on 429, refresh on wake/unlock, manual refresh.
- Stale data handling: last snapshot cached to disk and shown (desaturated, with banner) on startup,
  offline, rate-limited or expired sign-in.
- Dev tooling: mock scenarios, screenshot mode (plus light-theme and 90 % / 150 % variants),
  `--theme=` / `--scale=` flags, README images from `npm run screenshot:readme` (D43), 276 unit tests.
- **Data sources (Phase 3):** menu → *Source*: *Auto* (Claude Code; when its sign-in is missing,
  expired or rejected, the newest Claude Desktop sample ≤ 20 min old), *Claude Code only*,
  *Claude Desktop only*. Claude Desktop's `plan-usage-history.json` is read-only, needs no sign-in
  and no network, and is re-read as soon as Desktop rewrites it (folder watch). The footer shows
  "via Claude Code" / "via Claude Desktop · as of HH:MM".
- **Diagnostics:** `claude-usage.log` in Electron's logs folder (`userData/logs` on Windows/Linux,
  `~/Library/Logs/Claude Usage` on macOS; 512 KB + one old file) with start, HTTP
  statuses, status changes, source switches and errors; secrets redacted before writing; menu →
  *Open logs folder*.
- Verified on Windows 11 with real data (Max 20× account). Idle memory ≈ 100 MB per Electron process.
- **Installers** (`npm run dist*`, electron-builder → `release/`): Windows per-user NSIS installer +
  portable exe (x64); macOS dmg x64 + arm64 (ad-hoc signed); Linux AppImage + deb (x64). App icon
  generated by `scripts/make-icon.mjs`. Windows builds verified on this machine.
- **Launch at login** from the menu (installed builds only), reconciled with the OS on startup;
  the Windows uninstaller removes it. The menu also has *Open settings folder* and *About*.
- **Release workflow:** pushing a `v*` tag builds on all three OSes and creates a draft GitHub
  Release; the owner publishes the draft by hand (every release since 1.0.0). The whole procedure
  is the `/release` skill, with `npm run release:check` before tagging, for CI and after
  publishing (D83).
- **Open Claude Code** (a menu item while an account's sign-in is expired; the card itself offers
  *Sign in* once the background renewal didn't help, D106): opens a terminal running `claude` with
  that account's folder (D104). Claude Code renews its own token when it starts; the overlay
  watches `.credentials.json` and recovers within seconds (D34).
- **Notifications (Phase 4):** native notification when a limit reaches 75 %, 90 % or 100 %, once
  per limit, threshold and window, and optionally when such a limit resets (menu → *Notifications*,
  all on by default, plus *Send a test notification*). Clicking one shows the overlay (D35, D36).
- **Lock (click-through):** menu → *Lock (click-through)*; clicks go to the windows underneath, a
  lock icon replaces the buttons; unlock from the tray menu or `Ctrl+Alt+Shift+U` (D37).
- **Global shortcuts:** `Ctrl+Alt+U` show/hide, `Ctrl+Alt+Shift+U` lock/unlock (`⌘⌥U` / `⌘⌥⇧U` on
  macOS); menu → *Keyboard shortcuts* turns them off and says when one is taken by another app;
  editable in `settings.json` (D37).
- **Size:** menu → *Size* 90–150 %, also `Ctrl` `+` / `-` / `0` and `Ctrl`+wheel over the overlay;
  the window always fits the card (D38).
- **Pace forecast:** "At this pace: limit in ~1h 15m" under the session and weekly bars when the
  recent trend reaches 100 % before the reset; from a 24 h snapshot history
  (`userData/usage-history.json`), no extra requests (D39).
- **Theme:** menu → *Theme* → System / Dark (default) / Light (D40).
- **Opaque on hover:** with menu → *Opacity* below 100 %, the overlay fades to fully opaque while
  the cursor is over it (0.2 s) and back 0.3 s after the cursor leaves (0.45 s). Not while locked;
  a new Opacity value shows at once even with the cursor on the overlay (D57).
- **Account:** which account the numbers belong to, in both views — the expanded card has a line
  under the title (the product's mark in a round badge — Claude's spark or OpenAI's knot — + e-mail,
  a team org's name below), the compact pill a small second line with the mark and the e-mail under
  the rings. From Claude Code's `.claude.json` (a ChatGPT account: what Codex says); Claude Desktop
  data shows it only for Claude Code's own org. Menu → *Show account* (on by default) (D41, D97).
- **Updates (Phase 5):** the installed app checks GitHub Releases 30 s after start and every 6 h
  (electron-updater). Windows installer and Linux AppImage download in the background and install
  on quit or via menu → *Restart to update to vX* (top of the menu, one notification when ready);
  macOS, the portable exe and the deb only notify and open the download page. Menu → *Check for
  updates* reports the outcome in a notification. Releases need `latest*.yml` (CI attaches them) and
  must be published as normal releases, not pre-releases (D45–D48). While an update waits, a coral
  dot marks the ⋯ button (the compact pill's expand button, the lock badge), the tray icon and the
  menu item itself (D56).
- **Several Claude Code accounts (Phase 6):** menu → *Claude Code account* lists the account
  folders (one `CLAUDE_CONFIG_DIR` per account, e.g. one VS Code profile each; since D104 no default
  account) as "e-mail — folder"; *Add folder…* (a window of its own, D107) / *Remove folder*. Each account has its own cached
  data, pace history and notification records. `Claude Usage.exe --claude-config-dir=<folder>` picks
  one at start or switches a running copy, so an account's own `.bat` can switch the overlay. *Open
  Claude Code* runs `claude` in a terminal with the account's folder (never VS Code's tab, D104).
  Claude Desktop's samples only count when they are of the shown account's org (D50–D54).
- **A window per account (Phase 7):** menu → *Claude Code account* → *Open in its own window*
  gives an account an overlay of its own, next to the others; each window polls, caches and
  notifies for its own account and keeps its own position and compact mode. While several are open
  each has a × (and *Close this window*, Alt+F4) that closes only it; the last one can only be
  hidden. A window's menu is about that window; the tray menu about all (account checkboxes open
  and close windows). Show/hide, lock and the look are global. Notifications name the account.
  One tray icon again since D108 (D102 had one per window); its menu is D63's menu of all windows,
  and hovering it lists every account's limits. Without a second window everything is as in 1.2
  (D62–D64).
- **Sign in through Claude Code (Phase 8):** always the user's own, unmodified Claude Code — no login
  of the app's own (D28 stands). *Sign in* (banner, menu) opens a terminal running `claude auth
  login` (the account's `CLAUDE_CONFIG_DIR`, `--email` prefilled); Claude Code signs in through the
  browser and the overlay loads within seconds. Without Claude Code, *Install Claude Code* explains
  and then runs Anthropic's official installer in a terminal, followed by the sign-in. *Add account
  (sign in)…* creates `~/.claude-account-N`, signs it in and opens it in its own window. An expired
  sign-in is **renewed in the background**: Claude Code runs hidden with its local `/usage` command
  (no prompt, no session file), renews its own token, and the overlay shows fresh numbers ("Renewing
  sign-in…" meanwhile) — at most every 30 min per account, backing off to 12 h, menu → *Renew sign-in
  automatically*. When renewing can't help, the card says *Sign in again* (D66–D70). When Claude Code
  can't reach Anthropic (offline, after waking, a VPN reconnecting) it says *Can't reach Anthropic*
  and tries again after 2, 4, 8, 16, then every 30 min; a 403 that isn't about the token is shown as
  *Can't reach Anthropic* too, and a refused token is tried again after 5–30 min — nothing needs a
  restart (D111).
- **Website (Phase 9):** `https://masoudjaafariwork.github.io/Claude-usage/` — one static page
  (`site/`): hero with a download button for the visitor's OS, what the card shows, alert levels,
  features, a gallery of states, privacy with a diagram of every read and request, getting started
  and shortcuts, downloads per OS with the first-run warnings, FAQ, the "not affiliated" notice.
  Dark and light, phone width, no requests to other sites. `scripts/site.mjs` fills in the latest
  release's files at build time; `.github/workflows/pages.yml` deploys on site changes and on every
  published release (D74–D77).
- **Several desktops per window, desktop picker (Phase 11):** on Windows menu → *Show on desktops…*
  opens a small panel (the overlay's look, at the cursor): a row per overlay window, a checkbox for
  *All desktops* and for every desktop. It stays open while ticking (Esc, ✕ or a click elsewhere
  close it). A window on several desktops follows the user: when they switch to one of its desktops
  it is moved there (20–35 ms after Windows reports the switch); on a desktop outside its set it
  stays behind. Watched through a registry change notification, only while such a window exists.
  The Phase 10 bullet below still holds for one desktop (D85, D86).
- **A virtual desktop of its own (Phase 10):** menu → *Show on desktop* ▸ — Windows lists *All
  desktops* (default, as before) and every Task View desktop with its name and *(current)*; the
  overlay moves there, gets a taskbar button on that desktop (Windows ties a window to a desktop
  through it), stays there after hide/show, a rebuild and a restart, and follows a drag in Task View
  or a removed desktop. A tray click, the shortcut, *Show overlay* or a notification on another
  desktop never hides an overlay the user can't see: they take Windows to its desktop when Windows
  grants the foreground. Each window has its own choice; the tray menu with several windows moves
  all. macOS *All desktops* / *Only this desktop*, Linux X11 the same with workspaces, Wayland a
  disabled line. Windows calls go through `koffi` (second runtime dependency) (D78–D82).

## Decisions

| # | Decision | Why |
| --- | --- | --- |
| D1 | Electron + TypeScript | User's preference; mature transparent/always-on-top windows on all 3 OSes; pure TS. Tauri was the lighter alternative (less RAM) but needs Rust and has transparency quirks on macOS/Linux. |
| D2 | Data source: Claude Code's OAuth token → `GET https://api.anthropic.com/api/oauth/usage` | Same numbers as Settings → Usage; no extra sign-in because Claude Code is already signed in on this machine. |
| D3 | **Never refresh or write Claude Code's credentials** | Refresh tokens are single-use and rotate; refreshing from this app would silently log Claude Code out (known bug in other tools, e.g. CodexBar #1161). Expired token ⇒ show a banner and re-read the file every 60 s. |
| D4 | esbuild bundling + `tsc --noEmit` (TypeScript 7); zero runtime dependencies | Simple, fast, few moving parts for future sessions. |
| D5 | Network via Electron `net.fetch` | Honours system proxy / VPN settings. |
| D6 | Honest User-Agent `ClaudeUsage/<version> (…)` (`ClaudeUsageOverlay/…` until v0.1.0) | Returned 200 on 2026-09-24 (both). Reports elsewhere say non-`claude-code` UAs can hit stricter rate limits; revisit only if persistent 429s appear. |
| D7 | Poll every 180 s by default (60–3600 s), poll again 5 s after the earliest reset, min gap 30 s, manual refresh throttled to 5 s | Fresh enough; polite to an unofficial, rate-limited endpoint shared with Claude Code. |
| D8 | Parse the `limits[]` array first; fall back to legacy `five_hour` / `seven_day*` keys; ignore unknown codenamed keys | The response contains many codenamed, mostly-null keys that change over time. |
| D9 | Severity = max(server `severity`, derived from %: ≥75 warning, ≥90 critical) | Server severity alone stayed "normal" at 52 %; thresholds give earlier colour cues without ever downgrading the server. |
| D10 | Dark glass design only; mint / amber / red severity colours; Claude-coral brand accents | Must be legible over any wallpaper or app. |
| D11 | Cache the last good snapshot in `userData/last-usage.json` | Shows something useful immediately on startup and while offline or expired. |
| D12 | Tray icon drawn at runtime (PNG encoder + supersampled ring) | Live percentage without shipping image assets. |
| D13 | Mock runs use `userData/mock-data`; screenshot runs don't persist settings | Dev runs never pollute real settings or cache. |
| D14 | Packaging with electron-builder (dev dependency), config in `package.json` → `build`; `publish: null` and `--publish never`; CI creates the draft release with `gh` | One tool for all targets. Parallel CI jobs that publish themselves can create duplicate drafts; a single release job can't. Phase 5 adds a real `publish` config. |
| D15 | Windows: one-click per-user NSIS installer + portable exe, x64 only, unsigned | No admin rights; the portable suits "just run it". x64 also runs on Windows on ARM. |
| D16 | macOS: **ad-hoc signing** (`identity: "-"`, `hardenedRuntime: false`), not `identity: null` | electron-builder 26 skips signing entirely for `null`, and Apple Silicon then says "damaged". Ad-hoc gives the normal "Open Anyway" flow. Real signing + notarization needs an Apple Developer ID (user asked for the best option without one). |
| D17 | `settings.launchAtLogin` mirrors the OS login item; on startup the OS wins when it is on or was switched off there, otherwise the setting is re-applied | Respects Task Manager / Login Items / GNOME toggles; re-registering repairs the path after a portable exe or AppImage moves. |
| D18 | Windows login item state = `openAtLogin` + the Task Manager flag read from `StartupApproved\Run` via `reg.exe` | Electron 44's `launchItems` / `executableWillLaunchAtLogin` never match paths with spaces (verified 2026-09-24). |
| D19 | NSIS `customUnInstall` (`build/installer.nsh`) deletes the Run + StartupApproved values unless `${isUpdated}` | Electron writes them at runtime, so the default uninstaller would leave a dead startup entry. |
| D20 | Linux autostart = `~/.config/autostart/claude-usage.desktop`, `Exec` = `$APPIMAGE` or `execPath`, keeps `--no-sandbox` | XDG standard; AppImages on Ubuntu 24.04+ often need `--no-sandbox`. |
| D21 | Package author / deb maintainer: Masoud Jaafari <masoudjaafariwork@gmail.com> | User's choice (2026-09-24). |
| D22 | Windows file description = product name (`build.extraMetadata.description`); the long text only in `build.linux.description` | Task Manager → Startup apps shows the exe's description as the app name. |
| D23 | The first `fitToContent` after start keeps a restored position's top-left; edge anchoring only for live resizes and the default corner | Anchoring the first fit moved the overlay (content height − 280) px on every start in the lower half of a display. |
| D24 | Keep a Persian, teacher-style Electron book at `D:\Clade usage\electron-book.html` (outside the repo) and update it after every phase; local only — since 2026-09-25 no claude.ai artifact copy (owner's choice) | The owner is learning Electron through this project and wants a complete book by the end. Outside the repo because it is personal learning material, not project documentation (which stays English). |
| D26 | Never read Claude Desktop's own sign-in (`config.json` → `oauth:tokenCache*`, encrypted with Electron safeStorage). Desktop-only users are served by Phase 3 through its non-secret `plan-usage-history.json` (the claude.ai sign-in once planned here was dropped, D28) | Decrypting another app's protected token is what credential stealers do (antivirus flags, a macOS Keychain prompt for Claude's key), breaks whenever Desktop changes its storage, and carries the same rotation risk as D3. |
| D25 | Product renamed **Claude Usage Overlay → Claude Usage** (package `claude-usage`, appId `com.masoudjaafari.claude-usage`, userData `%APPDATA%\Claude Usage`), version 0.2.0 | User's choice: shorter, matches the repo and the in-app title. Done right after the v0.1.0 prerelease (1 download, the owner's). A new appId makes it a separate app — uninstall 0.1.0 first; settings don't carry over (no migration code for a name that lived one day). |
| D27 | License **GPL-3.0-only → MIT** (`LICENSE`, `package.json`, lockfile, README, About dialog) | User's choice (2026-09-25): simplest and most common licence in the JS/Electron ecosystem; the owner accepts closed-source forks. Switched while the owner is still the sole author, so no contributor consent was needed. |
| D28 | **No claude.ai sign-in in the app** — no embedded login window, no sign-in through the user's browser, no browser-cookie reading, no pasted `sessionKey`. Phase 3's claude.ai source was dropped | Anthropic's Claude Code docs (*Legal and compliance → Authentication and credential use*, read 2026-09-25): third-party developers may not "offer Claude.ai login into their own applications" nor "collect, store, or intermediate Claude.ai credentials or session tokens". The owner's alternative (log in via the normal browser) can't hand a session to another app anyway. Owner chose to continue without it (2026-09-25). |
| D29 | Sources: **Auto** = Claude Code, then Claude Desktop's history; plus *Claude Code only* / *Claude Desktop only* (`settings.source`). Auto falls back only when a source is *unavailable* (`SourceUnavailableError`: no sign-in, expired, rejected, no recent sample) — network / 429 / 5xx / parse errors are reported, not hidden. Desktop samples count when ≤ 20 min old and, in Auto, not older than the data shown | Falling back is normal operation, not an error. Desktop can't be fresher than a failing API, and showing older data as "ok" would hide real problems. 20 min ≈ Desktop's 15-min cadence + slack. |
| D30 | Claude Desktop's `xu` (extra-usage utilization) is not shown | Desktop records it even while extra usage is switched off (the owner's history has `xu: 100` with extra usage disabled) and the sample has no `is_enabled`, so a row would mislead. |
| D31 | Log file `claude-usage.log` in `app.getPath('logs')` (after `app.setAppLogsPath()`: `userData/logs` on Windows/Linux, `~/Library/Logs/Claude Usage` on macOS), 512 KB + one rotated file; logs the HTTP status of every request, status/source changes (not identical polls) and errors; every line goes through `redact()` (Bearer, `sk-ant-…`, cookie headers, secret `name=value`, JSON token fields, JWTs, e-mails; UUIDs cut to 8 chars) | Makes problems diagnosable while staying safe to share; ~25 days of history at the default interval. |
| D32 | Desktop org preference: `oauthAccount.organizationUuid` from Claude Code's `.claude.json` (in `CLAUDE_CONFIG_DIR` or home), used only when the history has several orgs (since D41 the file is read on every Desktop poll, to label the data too) | Non-secret config; picks the same account's samples when someone is in a personal and a team org. |
| D33 | Compact pill = session ring (always) + every weekly limit, each of which can be hidden from menu → *Compact mode shows* (`settings.compactHidden`: meter ids, default `[]`). Replaces the Phase 1 rule "per-model weekly only when higher than all models" | The owner missed the Fable ring (37 % < 83 % all models) and asked for a choice, both on by default (2026-09-25). A *hidden* list (not a *shown* list) keeps new per-model limits visible by default. |
| D34 | Expired / missing Claude Code sign-in → **Open Claude Code** button (user's click only). Order: VS Code with the Claude Code extension (`vscode://anthropic.claude-code/open`, also `vscode-insiders`), else a terminal with `claude` (Windows `cmd /c start … cmd /k`, macOS `open -a Terminal`, Linux first of x-terminal-emulator / gnome-terminal / konsole / xfce4-terminal / xterm), else the setup docs. No prompt is sent. The folder of `.credentials.json` is watched so a renewed token is picked up at once (not while rate-limited or offline) | Owner's idea (2026-09-25): let Claude Code renew its own token. Claude Code refreshes an expired token when a session starts in a trusted folder and coordinates refreshes between its processes with a lock (read in its code, v2.1.282), so D3 holds. `claude auth status` does not refresh (it only reads the file); running `claude -p` automatically would send real prompts and was rejected. |
| D35 | Threshold notifications remember each (limit, threshold) crossing with the window's `resetsAt` and when it happened, and forget it when the window is clearly over: reset time moved ≥ 1 h, the recorded reset time has passed (current one unknown), usage fell > 5 points below the threshold, or — with no reset times at all — a whole window length (5 h / 7 d) has passed. Records live in `userData/notifications.json` (mock runs: memory) | The plan's key "limit id + `resetsAt`" breaks in practice: `resets_at` carries microseconds that differ between responses (even between limits of one response), and Claude Desktop samples have no reset time — an exact key would re-notify on every poll or on every source switch. Usage only drops at a reset, so a drop is a reliable reset signal. |
| D36 | Notification policy: 75 / 90 / 100 % and the reset notice are on by default; at most one threshold notice per limit per poll (the highest newly reached); switched-off thresholds are still recorded, so switching one on later doesn't announce an old crossing; the reset notice only follows a limit that reached ≥ 75 % and only once usage is back below it; clicking shows the overlay; screenshot runs never notify | Fewer, more useful notifications. A reset notice after every 5-hour session would be noise; after a high one it tells the user they can continue. |
| D37 | Lock (click-through) = `setIgnoreMouseEvents(true, { forward: true })`, persisted like always-on-top; buttons replaced by a lock icon. Two global shortcuts: `CommandOrControl+Alt+U` (show/hide) and `CommandOrControl+Alt+Shift+U` (lock/unlock), one on/off switch in the menu, accelerators editable in `settings.json` (must contain a modifier); a failed registration is logged and shown in the menu; screenshot runs don't register; unregistered on `will-quit` | A locked overlay can't be clicked, so it needs a keyboard way back besides the tray menu; show/hide alone can't unlock. No shortcut editor UI — menus only in this phase (plan: no settings window). |
| D38 | Size = Chromium zoom (`setZoomFactor`), options 90 / 100 / 115 / 130 / 150 %; the window is the renderer's CSS size × zoom factor; the setting is applied again on `did-navigate`; `Ctrl` `+` / `-` / `0` and `Ctrl`+wheel map to the same options | Chromium persists a per-page zoom level in `userData/Preferences` and prefers it to `webPreferences.zoomFactor` (a 150 % run leaked into the next run). Plain page zoom from the default menu accelerators wouldn't resize the window (the CSS size doesn't change), leaving the card cropped. |
| D39 | Pace forecast: fresh snapshots go into a 24 h history (`userData/usage-history.json`, compact JSON, ≤ 2000 points); per limit, points of the current window (reset time ± 1 h) within a lookback of 1 h (session) or 24 h (weekly / other), ≥ 3 points spanning ≥ 15 min, least-squares slope > 0, projected from the latest point; shown only when 100 % comes before the reset and the data is fresh; rounded to 5 min | "At this pace" should follow the current pace — a burst two hours ago shouldn't predict a session limit now; for weekly limits a day averages nights and breaks in. Claude Desktop data has no reset time, so no forecast there. |
| D40 | Theme: *System* / *Dark* / *Light* through `nativeTheme.themeSource` (the page follows `prefers-color-scheme`); default *Dark*, so D10's look stays the default. Hard-coded colours became CSS variables with identical dark values; the light theme only overrides neutrals and text colours (`--warn-text`, `--crit-text`, `--brand-text`) | No IPC or renderer logic needed, and *System* follows OS changes live. Keeping the severity colours unchanged keeps hard rule 8 (three places in sync) as it is. |
| D41 | **Account indicator.** Whose usage it is comes from Claude Code's `.claude.json` → `oauthAccount` (`emailAddress`, `displayName`, `organizationName`, `organizationUuid`; no secrets, no network), read with the token on every Claude Code poll and stored in the snapshot (`UsageSnapshot.account`, cached too), so stale data keeps its own account. Claude Desktop samples get it only when their org is Claude Code's org, otherwise "Claude Desktop's account" (D26 stays). A personal org's name (`<email>'s Organization`) is hidden, any other org name shown. Expanded: line under the title (avatar with initials, e-mail up to 42 chars, org on a second line); compact: only the e-mail, small and centred on a second line under the rings (up to 32 chars, trimmed before the @ so the domain stays; the line never widens the pill; nothing when unknown). Menu → *Show account*, default on | Owner's request (2026-09-26); the compact form is the owner's design ("a small line under the rings, only the username, minimal") after a first version with an account chip beside the rings. A local file costs no request (hard rule 2); `/api/oauth/profile` would. In the snapshot rather than read live, so a `/login` to another account never relabels the previous account's numbers. Personal org names only repeat the e-mail; a team's name tells a personal and a work account with the same e-mail apart. The switch is for screen sharing — the overlay is always on top. Not in the tray tooltip: Windows cuts it at 127 characters, and the limits matter more there. |
| D42 | **The window is exactly the card** — no transparent margin around it (was 12 / 16 / 20 px for the drop shadow), so no drop shadow. The card's edge is drawn inside it: dark 1 px border outside, light 1 px inset line within (light theme: a darker border only). The renderer reports its exact fractional size (`fitWindow()`), main rounds up once after the zoom factor (with a 0.01 tolerance for float noise), and the card is stretched (`min-width: 100vw` / `min-height: 100vh`) when the window is < 3 CSS px bigger than it — i.e. only over rounding slack, never while the window is still catching up with a new size | Owner's request (2026-09-26): the overlay could never touch the top of the screen — Windows stops a dragged window at the top edge, and the card sat 12 px below the window's top (16 px from the sides, 20 px from the bottom). A shadow needs room outside the card, and any room is a gap at the screen edge; the owner wants no forced gap. Without the margin, rounding to whole DIPs (twice, plus float noise such as 312.00003 → 313) showed as a 1–4 px strip at the right and bottom, hence one rounding and the stretch. The invisible margin also caught clicks meant for windows underneath. |
| D43 | **README screenshots are generated, never hand-made:** `npm run screenshot:readme` renders the fixed list `README_IMAGES` in `scripts/screenshots.mjs` (mock scenario + view → `docs/images/*.png`). Every change that alters what they show re-renders them in the same change (rule in `CLAUDE.md` → Finish, the BACKLOG "Change or bug" prompt and the phase template). README shows them at the overlay's CSS width (`width="312"` / `"336"`). The main image uses the `forecast` scenario | The owner found the README images out of date (2026-09-26): GitHub still showed pre-account images, and a card-frame change was under way. A named command makes a refresh one step and repeatable in any session; the rule makes it part of finishing UI work. `forecast` shows the newest feature (pace line) on the first image. |
| D44 | **No resize while the overlay is being dragged; resizes never pull it further onto one display.** `main.ts` sets `dragging` on `will-move` and clears it on `moved` (Windows: the OS move loop's `WM_MOVING` / `WM_EXITSIZEMOVE`), skips `fit()` meanwhile and fits once after the drop. `resizedBounds()` (pure, `window-core.ts`) keeps a resized window on its display's work area but never moves it further in than it already was | Owner's report (2026-09-26, 4 monitors: primary 125 %, the others 100 %): dropped on monitor 4, the overlay jumped back to monitor 3 or to a display edge. Reproduced with a synthesized drag and traced: crossing onto a display with another scale factor makes the renderer report a slightly different size (393.6 → 394 DIP), the resulting `setBounds` mid-drag was applied when the drag ended (jump to where it crossed), and the old clamp pushed a card lying across two displays fully onto one. |
| D45 | **In-app updates with `electron-updater`** (first runtime dependency, 6.8.9, approved by the owner 2026-09-26), GitHub provider on the public repo `masoudjaafariwork/Claude-usage` (`build.publish`; no token anywhere). Modes (`update-core.ts`): *auto* = Windows NSIS install and Linux AppImage; *notify* = macOS (ad-hoc signed, D16 — Squirrel.Mac needs a Developer ID), the Windows portable exe (`PORTABLE_EXECUTABLE_FILE`; the NSIS installer would install a second copy) and the deb (belongs to the package manager); *off* = dev, mock and screenshot runs. Check 30 s after start, then every 6 h, 1 h after a failed check, scheduled by a 15-min tick against wall-clock time; no checks while downloading or while an update waits. Only full releases count (`allowPrerelease` false); full downloads only (`disableDifferentialDownload`, no blockmaps uploaded); esbuild keeps the module external and electron-builder packs it | The owner asked for the usual practice: electron-updater is the standard updater for electron-builder apps and handles the hard parts (silent NSIS run, AppImage swap, sha512 check, cache, restart). A public repo needs no token, and a token must never ship in the app. Checking every 6 h costs one small github.com request (`releases/latest` + `latest*.yml`, not the rate-limited API); the tick survives sleep. Delta updates were out of scope. |
| D46 | **Release files without spaces:** `Claude-Usage-Setup-<v>.exe`, `Claude-Usage-<v>-Portable.exe`, `Claude-Usage-<v>-<arch>.dmg` (AppImage and deb already had none). CI uploads `release/latest*.yml` with the installers; the draft is published by hand as a **normal** release (not a pre-release). Published files are never replaced — a fix is a new version | electron-updater's GitHub provider turns spaces in `latest.yml` into dashes, but a `gh release upload` turns them into dots (`Claude.Usage.Setup…`): the download would 404. A pre-release is invisible to `releases/latest`, which is what the updater reads (v0.2.0 is one). A replaced installer no longer matches the sha512 in `latest.yml`. |
| D47 | **Update UI = the menu + notifications, no dialogs.** One menu item next to *About* (*Check for updates* / *Checking…* / *— up to date* / *Downloading vX… n %* / *— last check failed*); when there is something to do it moves to the top: *Restart to update to vX* (auto) or *Update available (vX) — open download page* (notify). Scheduled checks notify only "vX is ready" / "vX is available", once per version per run; a check from the menu also notifies "up to date", "downloading" and errors (short reason: no connection / no update information / GitHub limiting / damaged download; details in the log) | The menu closes when *Check for updates* is clicked, so a notification is the only visible answer. The tray app runs all the time and a Windows shutdown may not fire `quit`, so without a "ready" notice (electron-updater's own `checkForUpdatesAndNotify` shows one too) an update could wait for weeks. An actionable item at the top of a long menu is found at once. |
| D48 | **Installing:** *Restart to update* flushes settings, then `quitAndInstall(silent, runAfter)`; otherwise `autoInstallOnAppQuit` installs silently on a normal quit without restarting. electron-updater's info lines aren't logged (our own lines say the same without local paths); its warnings and errors are, one line of ≤ 300 chars. Linux: when the AppImage is replaced by a file with the new version in its name (`appimage-filename-updated`), `APPIMAGE` is pointed at it and launch at login rewritten (`login-item.ts` reads `APPIMAGE` when used) | The settings store writes 400 ms after a change and the installer may start before that. The update uninstaller runs with `--updated`, so D19 keeps the Run key; the per-user install path stays the same. electron-updater deletes the old AppImage, which would leave a dead autostart entry until the next manual start. |
| D50 | **Several Claude Code accounts = config folders, shown one at a time.** Settings `claudeCodeDirs` (added folders, ≤ 20) and `claudeCodeDir` (selected; `null` = default = the app's own `CLAUDE_CONFIG_DIR`, else `~/.claude`). Where a folder keeps its sign-in follows Claude Code 2.1.283 (read in its code): `<dir>/.credentials.json`, `<dir>/.claude.json`, macOS Keychain `Claude Code-credentials-<sha256(dir)[:8]>`; default: `~/.claude/.credentials.json`, `~/.claude.json`, `Claude Code-credentials`. Folders compare resolved, case-insensitive on Windows/macOS; adding the default folder selects the default entry. Switch from the menu or with `--claude-config-dir=<folder>` (or `=default`) at start or into a running copy (`second-instance`); a folder that doesn't exist is ignored (logged). Menu labels "e-mail — folder" (`~` for home, middle cut > 60 chars), e-mails left out while *Show account* is off | Owner's setup (2026-09-26): several accounts, each with its own VS Code started from a `.bat` that sets `CLAUDE_CONFIG_DIR`. Before, the overlay saw one folder per run (its own environment) and the single-instance lock blocked a second copy. One account at a time keeps one request per interval (hard rule 2); showing several at once stays an idea. The command-line switch lets the account's own `.bat` switch the overlay together with VS Code. |
| D51 | **Claude Desktop only counts for its own org.** A Desktop sample names only its org; it is used when that is the shown Claude Code account's `organizationUuid`: always for an added folder (*strict*: an unknown account or org means no Desktop data), and in *Auto* for the default account when its account is known (*if-known*: Desktop-only users, with no Claude Code account, still get Desktop's numbers). *Claude Desktop only* shows any org, labelled as in D41. Replaces D29's "any sample ≤ 20 min" and narrows D41's "Claude Desktop's account" to the Desktop-only mode and unknown accounts | Found in the first real run: Revaal's token had expired, so Auto fell back to Desktop — signed in to another account — and the Revaal selection showed that account's numbers. Owner (2026-09-26) proposed "the source should always be Claude Code"; the org match keeps Phase 3's gap-filler for the account Desktop really belongs to (on the owner's machine Desktop's history has only the default account's org) and drops it everywhere else. *Claude Code only* remains in the menu. In a Team org two members share the org, so the match can't tell them apart there. |
| D52 | **Per-account state.** An added folder keeps `last-usage.json`, `usage-history.json` and `notifications.json` in `userData/accounts/<first 12 hex of sha256(folder)>/`; the default account keeps the existing files in `userData` (no migration). A switch shows the new account's cached snapshot (or nothing) with status *loading* and polls at once; `UsageService` bumps a generation counter so a request still running for the previous account is dropped when it returns. *Remove folder* switches to the default first when needed and deletes that folder's state | Different accounts have different windows: a shared history would mix two paces, shared notification records would repeat or swallow notices. Without the generation guard, a slow request for the old account would briefly show its numbers and enter the new account's history and notifications. |
| D53 | ***Open Claude Code* for an added folder** runs `claude` in a terminal with `CLAUDE_CONFIG_DIR` set (Windows / Linux: in the spawn environment; macOS: a `.command` script in the temp folder, because Terminal doesn't inherit it); the VS Code URI is skipped for it. `claude` = the command-line tool, else the binary bundled in the newest Claude Code extension (`~/.vscode*/extensions/anthropic.claude-code-*/resources/native-binary/claude[.exe]`) | `vscode://anthropic.claude-code/open` opens the default VS Code profile, i.e. the default account — it would renew the wrong token. A terminal with the folder set is what the account's own VS Code does. The bundled binary covers extension-only users. |
| D54 | **Before any data, the card shows the selected account** (`AppState.selectedAccount`, read from its `.claude.json`); a snapshot's own account still wins (D41). For an added folder the "sign-in expired" banner drops the Claude Desktop hint and "not signed in" says to use `/login` in the Claude Code that *Open Claude Code* starts; the compact pill shows the e-mail line under a status message too | The first real screenshot of Revaal (expired, nothing cached) showed a banner but not whose sign-in had expired. |
| D55 | **Version 1.1.0** for Phase 6 (a minor release: new feature, nothing breaks) | Semantic Versioning, as D49. It is also the first real test of the updater (1.0.0 → 1.1.0). |
| D56 | **"Update ready" dot.** While the update item is at the top of the menu (`UpdateMenuItem.prominent`: *Restart to update* or *Update available — open download page*), a coral dot (`--brand`) marks the way to it: top-right on the ⋯ button, on the compact pill's expand button (the pill has no ⋯), on the lock badge (locked: the menu is in the tray), on the tray icon (a corner dot with a transparent gap, drawn into the PNG like the ring), and as the menu item's icon. `AppState.updateReady`; the updater's change now broadcasts to the overlay. It stays until the update is installed (no "seen" state). Mock scenario `update-ready` | Owner's report (2026-09-26): *Check for updates* downloaded 1.1.0, but nothing on the overlay said so; the *Restart to update* line at the top of the menu was only found by looking closely. The owner designed the two dots (⋯ and the menu item); the pill, lock badge and tray icon are the other ways into the same menu. The notification (D47) is easy to miss. A persistent dot matches what it stands for: the update is still waiting. |
| D57 | **Opaque on hover.** While Opacity is below 100 %, the overlay is visible and not locked, the main process compares the cursor with the window's bounds every 100 ms (`hover.ts`; Windows / Linux in physical pixels via `screen.dipToScreenPoint` / `dipToScreenRect`, macOS in points) and sends `hover:changed` to the page on a change. The page puts the opacity on `#app` (it outlives the re-rendered card), and `#app.hovered` is opaque: fade in 0.2 s, fade out 0.45 s after a 0.3 s pause; the transitions start one frame after the first render (`.fades`). A locked (click-through) overlay doesn't react. After an Opacity change the cursor counts as away until it leaves the overlay once. No polling at 100 %, while hidden or in screenshot runs | Owner's request (2026-09-26): read a see-through overlay without changing the setting, with a smooth change. The page can't see the cursor: on Windows the drag region (the whole card) swallows mouse events, so `:hover` and `mouseenter` never fire there (Gotchas). One cursor read per 100 ms is negligible and needs no OS-specific hooks. Physical pixels because on mixed-scale displays (the owner's 125 % + 100 %) a window lying across two displays has DIP bounds scaled by one display's factor, the cursor by the other's. Locked means "work with what's underneath"; turning opaque there would hide what the user is about to click. The menu pops up over the overlay, so without the hold a new Opacity value would only show after moving away. The pause before fading out keeps a cursor that only passes by from making it flicker. Without `.fades` a see-through overlay started opaque and faded (measured) — the page draws `#app` before the first state arrives. |
| D58 | **Social preview from real renders.** `npm run social-preview` (`scripts/social-preview.mjs`) renders the overlay (`forecast` scenario, card + pill, dark theme, Size 115 %, scale factor 1) and lays it out next to the name, tagline, features and platforms in a 1280×640 offscreen Electron window → `docs/images/social-preview.png` (committed, ~450 KB; GitHub's limit is 1 MB). GitHub has no API for it: the owner uploads it in the repo's *Settings → General → Social preview*, again after every re-render (CLAUDE.md → Finish) | Link cards (Reddit, X, Slack, Discord, Telegram) show this image when the repo is shared; without it GitHub shows a generic card. Rendering the real UI keeps it true to the app and lets it follow UI changes like the README images (D43). Scale factor 1 on both steps makes the PNG exactly 1280×640 and the overlay renders 1:1 on any display (the owner's 125 % + 100 %). |
| D59 | **Name stays "Claude Usage"** (D25); findability comes from the repo's About text, topics, README and links instead. About (set by hand): *"Always-on-top desktop widget for your Claude plan usage limits — 5-hour session, weekly and per-model limits with reset countdowns, pace forecast and alerts. Windows, macOS, Linux. Reads Claude Code's existing sign-in (read-only); no claude.ai login."* Topics (20, GitHub's maximum): claude, claude-code, claude-ai, anthropic, claude-usage, usage-tracker, usage-monitor, rate-limit, overlay, widget, desktop-widget, system-tray, menu-bar, always-on-top, electron, typescript, windows, macos, linux, cross-platform | Owner's choice (2026-09-26) after weighing a rename to "Claude Usage Widget": `claude-usage-widget` is already another Windows project's repo name, "widget" also means the OS widget boards, and a product rename moves userData and installer names. Description and topics survive a repo rename, so they didn't need to wait. The field of similar tools is crowded (10+ open-source trackers, mostly single-OS tray / menu-bar apps); what sets this one apart — floating overlay, one app for three OSes, several accounts, pace forecast, Claude Desktop fallback, read-only token — goes into every text. |
| D60 | **Windows: Chromium's native window occlusion tracker is switched off** (`app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')` before `ready`; `--keep-occlusion` keeps it on for tests) **and the app heals itself.** The page reports its Page-Visibility state (`page:visibility`); a page hidden for 5 s while its window is shown, always on top and the screen unlocked means Chromium stopped drawing the overlay → the window is rebuilt in place (`recreateWindow`: a new `BrowserWindow` at the old bounds, shown if the old one was), and if the new one is hidden too within a minute the state is process-wide → the app restarts itself (`app.relaunch`, once per 30 min). Also: a crashed renderer → `webContents.reload()`; a dead GPU process → window rebuilt (3 per 10 min each, `AttemptBudget`); menu → *Restart Claude Usage* (installs a downloaded update on the way; the portable exe and the AppImage relaunch their outer file); *Show overlay* also re-asserts always-on-top and schedules a repaint; show/hide, lock/unlock, display changes and process deaths are logged. Watchdog on Windows only | Owner's bug (2026-09-26, twice in one day): after a Win+Shift+S screenshot the overlay vanished; tray click, Show/Hide, Compact (a resize), Reset position (another display), Size and Lock did nothing; only a restart helped. The stuck app, inspected live: all processes alive, window `WS_VISIBLE` + topmost + not cloaked, nothing drawn. Chromium's tracker (`ui/aura/native_window_occlusion_tracker_win.cc`) marks a window OCCLUDED when a visible, opaque, non-tool, non-popup window covers it, on session lock and on display-off, and then hides the page and stops its frames — measured on a mock with a bordered topmost window over it: 62 → 0 frames/s and `visibilityState` hidden, 62 again when uncovered. The Snipping Tool's capture overlay covers every monitor; when the "uncovered" recalculation goes missing the window stays occluded for the process's lifetime — exactly the symptom — and the same flag is the known workaround in VS Code's and Codex's issue trackers (Electron's docs still say Windows doesn't track occlusion). An always-on-top overlay gains nothing from the tracker. The watchdog is insurance for a cause the flag doesn't cover; macOS hides an occluded page by design, so no watchdog there. Tool and popup windows were the trap in the first two reproduction attempts (the tracker ignores them). |
| D61 | **Always-on-top level: `'pop-up-menu'` on Windows, `'floating'` elsewhere** (`applyAlwaysOnTop()` in `window.ts`, the only place that calls `setAlwaysOnTop`). On Windows the overlay is now a plain `HWND_TOPMOST` window, above the taskbar too | Owner's bug (2026-09-27, 1.2.0): with *Always on top* on, clicking another window put it over the overlay; hide/show didn't help. The live window had lost `WS_EX_TOPMOST` and sat directly behind `Shell_TrayWnd`. Electron on Windows moves a window of level `floating` … `status` behind the taskbar (`SetWindowPos(hwnd, taskbar)`) on every `setAlwaysOnTop` and every activation, and Win32 drops a topmost window's topmost status when it is placed after a non-topmost one. The primary taskbar wasn't topmost at the time (cause unknown; the secondary taskbars were). Measured in a standalone Electron 44 test on this machine: `floating` lost topmost at once (after show, activation and re-assert), `pop-up-menu` and `screen-saver` kept it; on Windows those two are the same. `pop-up-menu` is the lowest level Electron doesn't move behind the taskbar. macOS keeps `floating` (real window levels there; `pop-up-menu` would cover the Dock and menus), Linux ignores the level. |
| D62 | **A window per Claude Code account (Phase 7).** `settings.windows` replaces `position` / `compact` / `claudeCodeDir`: one entry per open overlay window — its account (null = default, else one of `claudeCodeDirs`), position and compact mode; the first entry is the main window; never two windows for one account; at least one window. Old settings become the first entry (in the sanitizer, no separate migration). Each window (`overlay.ts`) owns what Phase 6 switched per account: its `UsageService` (one request per interval), cached snapshot, pace history, notification records and credentials watch; switching a window's account keeps Phase 6's generation guard (D52). Everything else stays global (look, lock, always on top, size, opacity, theme, source, interval, notification choices, shortcuts). Replaces D50's "one account at a time" with "one account per window" | Owner's request (2026-09-28): "a separate, dedicated window for each account, and each one can be closed separately". One window per account keeps hard rule 2: every open account is polled with its own token at the same rate as when it was the one shown, and an account without a window costs nothing; a second window of the same account would double its requests for the same numbers. Keeping the per-account machinery inside the window reuses Phase 6's tested switch instead of a second, shared-session design. Per-window look settings were left out (a longer menu for little gain). |
| D63 | **Menus and closing with several windows.** A window's menu (⋯, right-click) is about that window: the *Claude Code account* radio switches it (accounts shown in another window are greyed out, "(in its own window)"), *Open in its own window ▸* lists the accounts without a window, *Close this window*; compact mode, Move to display, Reset position and Refresh act on it. The tray menu with several windows is about all of them: *Claude Code account* is a checkbox per account (window open / closed), compact mode / Refresh / Move to display / Reset position act on every window (placed side by side), one *Open Claude Code — (account)* per account whose sign-in is gone. With one window the tray menu is that window's menu, i.e. as in 1.2. Show / hide (tray click, shortcut) and lock act on all windows. A × button (card header and compact pill) appears only while several windows are open; Alt+F4 closes that window too; the last window can only be hidden. *Add folder…* switches the window it was opened from (from the tray with several windows: opens a new window). *Remove folder* closes that folder's window (or switches the last window to the default account) | The owner asked to close each window on its own; a visible × is the direct way, the menu item and Alt+F4 the usual ones. Context menus follow the object they are opened from (the common practice); the tray belongs to no window, so it gets the view of all. Keeping the last window means the tray always has something to show, as before (the reason the old Alt+F4 only hid the overlay). |
| D64 | **Placement, tray, notifications, logs with several windows.** A window without a saved position goes to the first free spot along the top of the primary display, right to left from its top-right corner (`freeSpot` in `window-core.ts`; the corner again when the row is full); the tray's *Reset position* / *Move to display* line all windows up that way. Tray ring = the most constrained limit of all windows; tooltip one line per account (`<e-mail>: <n>% <limit>`, a short status when not ok). Notifications put the account (e-mail, or the folder while *Show account* is off) at the start of the body while several windows are open. Log lines of a window's service start with `[default]` or `[folder <6 hex of the state key>]`. `--claude-config-dir`: if that account has a window, the overlay just shows; otherwise the main window switches (Phase 6 behaviour) | A new window on top of the old one would look as if nothing happened. Heights differ (card vs pill, banners), widths hardly — so side by side, not stacked. The tray has one icon, and the fullest limit is the one that needs attention. Windows toasts and the 127-character tooltip are short, so the account goes where it costs least; the folder instead of the e-mail keeps screen sharing private, as *Show account* promises. Folder paths can hold user names, so the log gets a hash instead (D31). |
| D65 | **Version 1.3.0** for Phase 7 (a window per account) together with the always-on-top fix (D61) — the two changes since 1.2.0 | Semantic Versioning, as D49 / D55: a new feature that breaks nothing is a minor version. Settings written by 1.3.0 are read by 1.3.0 only (known issue: going back to 1.2 loses position, compact mode and the selected account), which doesn't make it a major version — a downgrade isn't a supported path. |
| D66 | **Sign-in = the user's own Claude Code, `claude auth login` in a visible terminal** (Phase 8). *Sign in* (banner, menu) for an account that isn't signed in or whose sign-in ended; the default account asks first when Claude Code has an account on record (it is also VS Code's and the terminals' sign-in). No Claude Code found → *Install Claude Code*: a dialog shows Anthropic's official command (`irm https://claude.ai/install.ps1 \| iex` / `curl -fsSL https://claude.ai/install.sh \| bash`), what it does and the plan requirement; on OK a terminal runs it and then `claude auth login` with the installed binary by its full path. Nothing installed silently, nothing bundled. After opening a sign-in terminal the overlay looks at the account's `.credentials.json` / `.claude.json` every 2 s for 15 min (the folder may not exist yet) | The owner asked for a browser sign-in "like the competitors" (session 25). The competitors' own OAuth flows with Claude Code's client id are what Anthropic's legal page forbids (D28); `claude auth login` completes in Anthropic's own flow and stores the sign-in where the overlay already reads it — CodexBar does the same. **Legal reading, confirmed by the owner (2026-09-28):** running the user's own, unmodified Claude Code on the user's machine, for the user's own account, on the user's click or to keep that user's own sign-in fresh, is not "preinstalling or running Claude Code in your products or services (e.g. hosted sandboxes or agent infrastructure)". |
| D67 | **Background renewal:** while an account's Claude Code sign-in is expired or refused (also behind Claude Desktop's numbers in Auto), the overlay runs the found Claude Code hidden and directly (no shell): `claude -p /usage --no-session-persistence --strict-mcp-config --settings {"disableAllHooks":true}`, with the account's `CLAUDE_CONFIG_DIR`, without `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_BASE_URL` / `CLAUDE_CODE_OAUTH_TOKEN` / cloud-provider / parent-session variables, in `userData/claude-code-runs`, 60 s timeout (tree kill). Only Claude Code ≥ 2.1.283; not when a file `usage` exists at the root of that drive; not while offline; at most once per 30 min per account, 1 h / 2 h / 4 h / 8 h / 12 h after runs that didn't bring the account back. Output check: `Current session … %` = renewed; the local cost block (`Usage: 0 input, 0 output`) without plan usage = not renewed; any non-zero model-token count or other text = **unexpected** → renewal stops for that account and that Claude Code version (`settings.renewStopped`, shown in the menu, logged) until Claude Code changes or *Renew sign-in automatically* (`settings.autoRenew`, default on) is switched on again. Revises D34's reason for rejecting `claude -p` | Claude Code's `/usage` usage request refreshes an expired token itself ("401 → refresh → retry"), with its own lock, so D3 holds: the app never touches a token. Read in 2.1.283's code: the non-interactive `/usage` is `type: "local"` with `isEnabled = !isInteractive()`, and `-p` makes the session non-interactive — it runs inside Claude Code; an unknown command would fall back to the model in `-p`, but a built-in name gets "isn't available" instead unless `/usage` exists as a file at the drive root (then it is a prompt). The Git Bash accident of session 25 (MSYS rewrote `/usage`) is why the binary is spawned directly. Seen in real runs: signed in → usage lines, 4 s; no usable sign-in → only the cost block with 0 tokens. MCP servers and hooks would start other programs for nothing. Older versions weren't read, so they don't run; the token count catches a prompt after the fact. |
| D68 | **Why a sign-in can't be used (`Status.reason`) and what the card offers (`claudeCodeAction`):** `expired` / `rejected` → renewal, else *Open Claude Code* (D34); `sign-in-ended` — the credentials' `refreshTokenExpiresAt` has passed, or Claude Code **emptied its tokens** (it signed the account out), or two renewals in a row had no plan usage — → *Sign in again* with *Sign in*; `free-plan` — the API refused a token whose `subscriptionType` is `free` → "No Claude Code on this plan"; nothing found → *Install Claude Code*, not signed in → *Sign in*. After a renewal with usage output, a token the API refused earlier is tried again | Found with a fake expired sign-in (a scratch folder, made-up tokens): Claude Code 2.1.283 couldn't renew it, printed only its cost block and wrote `accessToken: ""`, `refreshToken: ""` into `.credentials.json`. "Not logged in" never appeared in `/usage` output. A free-plan message exists nowhere in Claude Code's strings, so the plan is the only hint (unverified). |
| D69 | ***Add account (sign in)…*** (menu → *Claude Code account*): the app creates `~/.claude-account-2`, `-3`, … (the first number neither on disk nor added), a terminal signs Claude Code in with it, and once `.credentials.json` or an `oauthAccount` appears, the folder is added and opened in a window of its own (D62). Without a sign-in it is removed again — when the terminal window closes (Windows), after 15 min, or when the app quits — but only if it holds no sign-in. One at a time | Owner's choice (2026-09-28): "just *Add account*, the app decides where the files go — the simplest, most direct way for the user". Next to Claude Code's own `~/.claude`, short and without spaces for a `.bat`'s `CLAUDE_CONFIG_DIR`; outside `userData`, so an uninstall doesn't take an account with it. |
| D70 | **Terminals for sign-in and install:** Windows — a plain-ASCII `.cmd` in `%TEMP%` that takes every value from environment variables with delayed expansion (`!CLAUDE_USAGE_CLAUDE!`, `!CLAUDE_USAGE_EMAIL!`, the folder in `CLAUDE_CONFIG_DIR`), started by `cmd /d /v:on /c start "<title>" /wait cmd /d /c call "!CLAUDE_USAGE_SCRIPT!"`; the launcher exits when the window closes. macOS — a `.command` script in Terminal; Linux — a `.sh` script in the first terminal found; both wait for Enter at the end. The e-mail is passed only when it is a plain address. Claude Code itself is found by `findClaudeBinary()` (PATH `claude.exe`, npm's shim resolved to its `bin/claude.exe`, `~/.local/bin`, WinGet `Links`, Homebrew, the VS Code extension's binary), on every use | Batch files are read in the console's code page and cmd interprets `&`, `%`, `^` in anything expanded before parsing — a user name, a folder or an e-mail must never become part of a command line. Checked with a folder named `a & b (test)` and a value with `&` and `Ä`. `start /wait` is the only way to learn on Windows that a sign-in window was closed (to remove an unused account folder at once); elsewhere the 15-minute limit covers it. A running app doesn't see PATH changes, so the installers' folders are searched directly. |
| D71 | **Version 1.4.0** for Phase 8 (sign in through Claude Code, background renewal) | Semantic Versioning, as D49 / D55 / D65: new features, nothing breaks. Settings of 1.3.0 are read unchanged (the two new keys get their defaults). The owner asked for the release right after the phase, before the manual tests; a fix found there becomes 1.4.1. |
| D72 | **No Claude Code to run → *Install Claude Code*, also for an expired or refused sign-in** (`claudeCodeAction`; card "Claude Code isn't installed — An old Claude Code sign-in is here, but not Claude Code itself"). Claude Code is also found inside the Claude Code extension of **Cursor, Windsurf and VSCodium** (`~/.cursor`, `~/.windsurf`, `~/.vscode-oss` → `extensions/anthropic.claude-code-*/resources/native-binary/claude[.exe]`), after VS Code's; only the binary is used — *Open Claude Code*'s editor route stays VS Code's (`vscode://`) | The owner's first test of 1.4.0 on another computer (2026-09-28): an old `.claude` folder with an expired sign-in but no Claude Code gave "sign-in expired" + *Open Claude Code*, which without Claude Code can only open the setup page; after deleting the folder, *Install Claude Code* worked end to end (install, browser sign-in, numbers). A `.claude` folder says someone signed in once; only the executable says Claude Code is installed now — the lookup already existed (D70), the expired case didn't ask it. The editor forks keep their extensions in their own folders with the same layout; their URL schemes (`cursor://` …) weren't tried, so they aren't used. |
| D73 | **Version 1.4.1** for D72 (Install Claude Code when only an old sign-in is left; the Claude Code extension of Cursor / Windsurf / VSCodium) | Semantic Versioning: a bug fix is a patch version (D49 / D55 / D65 / D71). Nothing else changed since 1.4.0; the PATH question of session 28 is still open and not part of it. |
| D74 | **Website = a hand-written static page in `site/`, deployed by GitHub Actions to GitHub Pages** (`https://masoudjaafariwork.github.io/Claude-usage/`, *Source: GitHub Actions*, `pages.yml`: `upload-pages-artifact` + `deploy-pages`). No framework or generator, no new dependency; English only; one page (plus `404.html` and `sitemap.xml`; no `robots.txt` — crawlers only read it at the host root, which a project site doesn't own) | Findability (D59, the competitor analysis's P0): a page search engines and link cards can use, with a real download button — the README is a manual, not a landing page. A static page needs no build tooling to maintain and keeps the app's security posture. Not the `/docs` folder: Jekyll would publish PROGRESS and the phase files as pages. English because the users are worldwide; a Persian page can follow the Persian UI idea. |
| D75 | **Download links are filled in at build time from `releases/latest`** (GitHub API; `GITHUB_TOKEN` in CI): version, date, and per installer its direct URL, name and size (`ASSETS` in `site.mjs` = D46 names). A missing file links to the release page; in CI an unreadable release fails the build, locally it falls back to the Releases page. Publishing a release rebuilds the site: the `release` run (on the tag, which the `github-pages` environment won't deploy) only starts `pages.yml` again on `main` (`gh workflow run`, allowed with `GITHUB_TOKEN`). `app.js` only picks the visitor's OS file from the links already on the page | Visitors' browsers never call the GitHub API (no 60-per-hour limit, no request to another site, works without JavaScript) and the version in the JSON-LD is right for crawlers. The release event is the only moment the links change. |
| D76 | **The site's overlay images are generated** (`npm run site:images`: mock scenarios at 2× pixel density — dark / light hero card and pill at Size 115 %, the three severity levels, light theme, several accounts, renewing, first run, expired, via Claude Desktop, locked — plus icons from `make-icon.mjs`), committed in `site/images/` (~2.5 MB); `{{dims:…}}` reads each PNG's size at build time. CLAUDE.md → Finish: re-render with UI changes and keep the page's text as true as the README | Same rule as the README images (D43) and the social preview (D58): the page can't drift from the app. 2× keeps text sharp on high-DPI screens; sizes from the file keep a re-rendered image at its natural size. The social preview is copied in at build time (one source). |
| D77 | **The website tracks nobody and makes no third-party request:** no analytics, cookies, web fonts or CDNs; CSP `default-src 'self'` in a meta tag (Pages can't send headers), no inline script or style. States only what the README states (only Windows 11 tested, unsigned builds, not affiliated with Anthropic); no Apple / Microsoft logos (their trademark rules) | The app's "no telemetry" promise would sound hollow on a page that tracks its visitors. The honest notes are what an open-source user checks first. |
| D78 | **Phase 10 (one virtual desktop) on Windows = real placement:** the public, documented `IVirtualDesktopManager` (`MoveWindowToDesktop`, `GetWindowDesktopId`, `IsWindowOnCurrentVirtualDesktop`) called in the main process through **`koffi`** (second runtime dependency, MIT, Node-API, ~1 MB on Windows; approved by the owner 2026-09-29, loaded lazily on Windows only). A window on one desktop keeps a taskbar button; *All desktops* stays today's no-button state. Never the undocumented `IVirtualDesktopManagerInternal` / pinning interfaces. The dependency-free "mimic" (hide while another desktop is current) was the rejected alternative | Session 31 experiments: a window without a taskbar button belongs to no desktop (on all), `MoveWindowToDesktop` is refused for another process's window (`E_ACCESSDENIED`), so the call must run in-process, and Node / Electron have no FFI of their own; placement by Windows moves with the switch animation and needs no polling. The undocumented IIDs changed five times since 2021 (twice in monthly updates) |
| D79 | **Placing a window on one desktop (Phase 10, Windows).** `WindowSettings.desktop` = `{ id, number }` (GUID + 1-based Task View number; null = all desktops, also for older settings). Resolved GUID → same number → all desktops; a choice is dropped (saved as null) only when the desktop list could be read and has neither. One helper, `Overlay.placeOnDesktop()`, at creation (also a rebuilt window), after every show and on a setting change: one desktop = `setSkipTaskbar(false)` + `MoveWindowToDesktop` (only while shown), all = `setSkipTaskbar(true)` (only when the window had a button). **Where the window really is wins:** `GetWindowDesktopId` is adopted and saved before a menu is built, before hiding, rebuilding and quitting. The desktop list is read fresh for every menu (registry, ~1 ms); the tray menu is rebuilt on the icon's `mouse-move` (≤ 1/s). Logs name desktops by number only. Screenshot runs never move windows; mock runs use the real desktops | A hidden window loses its desktop and a shown one without a button can't be moved (session 31, experiments 1 and 3), so placement must follow every show and the real desktop must be read while the window is still shown — the plan's "when it shows the window" was too late. Windows 10 may give desktops new GUIDs after a sign-out; the number is the user's view of it. An unreadable registry must not lose a choice. Users name desktops after clients and projects (D31). A hide → show poller (~10⁶ samples/s, 15 cycles) never saw the window uncloaked before the move, so no opacity trick |
| D80 | **"Visible" means visible on this desktop.** Show / hide (tray click, shortcut, menu *Show / Hide overlay*) counts a window on another desktop (`IsWindowOnCurrentVirtualDesktop` false) as hidden: it hides only windows seen here; with none here it shows hidden ones and **activates** one (the notification's own, else the first), which takes Windows to its desktop. A window that already is the foreground window first hands the foreground to the taskbar (`Shell_TrayWnd`); when Windows refuses the foreground it flashes the taskbar button on the other desktop, which is stopped (`FlashWindowEx(FLASHW_STOP)`) — then nothing changes. Only on the user's request (tray, shortcut, *Show overlay*, a notification, a second start); start, rebuilds, updates and menu choices use `showInactive`. No focus-stealing tricks. The blank-overlay watchdog (D60) and hover (D57) skip a window on another desktop | `win.isVisible()` is true for a window cloaked on another desktop: a tray click would hide what the user can't see, and a second click show it there again. Experiment with the owner's OK (test accelerator via `keybd_event`, mock run): activation switched desktops; it did nothing when the overlay was already the foreground window (just activated, then sent away by its own menu — a real case: pick a desktop from the ⋯ menu, press the shortcut); once Windows refused (the owner had just used another app). With `--keep-occlusion` a page on another desktop is hidden (measured), which would have rebuilt the window and then restarted the app |
| D81 | **macOS / Linux: all or only this one.** `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen })` / `(false, { visibleOnFullScreen: true, skipTransformProcessType: true })` on macOS, `setVisibleOnAllWorkspaces(!choice)` on Linux X11 after the first show; once per window. Linux now applies *All workspaces* by default (was: the first workspace). Wayland (`XDG_SESSION_TYPE=wayland` / `WAYLAND_DISPLAY`, not forced to X11) → *Not available on Wayland*. Menu *Show on workspace* on Linux | No public API lists Spaces or workspaces or moves a window to one (Apple DTS; X11 would need `wmctrl`-like native code); without `skipTransformProcessType` Electron calls `DockShow()` for the `LSUIElement` app. X11 sets sticky / `_NET_WM_DESKTOP` with a message about a mapped window. Chromium's Wayland backend ignores it. Untested (no Mac, no Linux) |
| D82 | **koffi packaging and loading.** `"koffi": "3.3.2"` (exact), `external` in `scripts/build.mjs` (like `electron-updater`); electron-builder puts the native `.node` file into `app.asar.unpacked` by itself. Loaded with `require` inside `WindowsDesktopApi.load()` the first time a menu needs the desktop list (at startup, for the tray menu; ~10 ms), never on macOS / Linux; any failure → one log line, *Not available on this computer*, the overlay stays on all desktops. One COM object, released on quit | Native code can take the whole app down, so: pinned, lazy, failure contained. A static `import` would run at startup and a missing module would stop the app. Verified: `dist:win` → `win-unpacked` (the installer's content) and the portable exe load koffi and move the window; a renamed `node_modules/koffi` gives the disabled line |
| D83 | **Releases go through the `/release` project skill** (`.claude/skills/release/SKILL.md`) with `npm run release:check` (`scripts/release-check.mjs`, Node built-ins + git). `pre [x.y.z]`: on `main`, clean tree, not behind `origin/main`, tag free here and on GitHub, `package.json` = lock version, release config (publish = draft, D46 file names, `latest*.yml` upload, `APP_ID` = `build.appId`), `npm ls`; the commits since the last tag with their SemVer effect (`feat` → minor; `fix` / `perf` / `refactor` / `build` / `revert` → patch; `!` or `BREAKING CHANGE` → major; scopes `site` / `docs` / `readme` / `ci` don't count; app files changed under other types → patch) and a suggested version; docs lines waiting for a version. `ci x.y.z [--wait]`: the tag's release run (every 90 s). `post x.y.z`: `releases/latest` is the version and not a pre-release, all 9 files, every `latest*.yml` names the version and points at attached files with matching size and a sha512, the website links to it. Tags are annotated from now on (`git tag -a`), pushed by name; release files are staged by name. The skill also records the release (decision, status, session log, phase files, Electron book) and drafts the notes; the owner still publishes the draft by hand. `.gitignore`'s `release/` is anchored to the root (`/release/`), so the skill's folder isn't ignored | Owner's request (2026-09-30): one repeatable procedure that keeps every rule learned so far — SemVer (D49 / D55 / D65 / D71 / D73), D46's 404 and hash traps, the pushed commit message of session 29, parallel sessions in one working tree, the flaky macOS test of sessions 16 and 24. A script makes the mechanical checks identical every time; the skill keeps the judgement (version, notes, docs). Annotated tags carry date and author and are what `git describe` uses by default; the lightweight tags up to v1.4.1 stay. GitHub is read without a token (`gh` isn't signed in here): `pre` needs none, a whole `ci --wait` ≈ 12 requests, `post` 1 plus three file downloads |
| D84 | **Version 1.5.0** for Phase 10 (show the overlay on one virtual desktop) | Semantic Versioning: a new feature that breaks nothing is a minor version (as D49 / D55 / D65 / D71 / D73). Settings of 1.4.1 are read unchanged (every window starts on all desktops); going back to 1.4.1 only forgets the desktop choice. On Linux X11 the overlay is now on all workspaces by default (D81). First release with a native runtime dependency (koffi, D78 / D82): the local `dist:win` checked the Windows packages, the dmg / AppImage / deb are first built by this release's CI. The website (Phase 9) and the `/release` skill (D83) are in the same range but don't change the app. The first release made with `/release` |
| D85 | **Several desktops per window (Phase 11) = the window follows the user.** `WindowSettings.desktops` (a list of `{ id, number }`, null = all) replaces `desktop` (1.5.0's value becomes a one-entry list; ≤ 50, deduplicated, empty = all). Resolved by GUIDs; only when none is left by numbers (Windows 10's new GUIDs); nothing left = all. A window of two or more desktops goes to the current desktop when it is in its set, else stays on the one of its set it is on (or was last on), else the first. A registry watch of `…\Explorer\VirtualDesktops` (`RegNotifyChangeKeyValue`, waited for on a koffi `.async` worker, re-armed before reading) runs only while such a window exists and calls `followDesktop()` (adopt, then place) on every change. Adoption for sets: a window found outside its set replaces the desktop it was on with that one. A rebuilt window keeps the old one's desktop. Following isn't logged per switch | Windows has only "one desktop" (with a taskbar button) or "all" (none); pinning to all is undocumented (D78). Hiding on unticked desktops instead would leave the overlay on screen there until the switch is noticed; following never shows it outside its set. Measured: registry notification 0–12 ms after the switch starts (6 owner switches), a move shows the window in ~2 ms, the follower shows it 20–35 ms after the notification (owner's free switching, mock run) |
| D86 | **The desktop picker (Phase 11):** on Windows *Show on desktop ▸* became one item, *Show on desktops…*, that opens a small window (`desktop-picker.ts`, `picker.html` / `picker.ts` / `picker.css`, `picker-preload.ts` with four calls, sender checked): a row per overlay window (the account), a column for *All desktops* and one per desktop (name, *current*); the row of the window whose menu opened it is marked. Ticking the last missing desktop = *All desktops*; a window's last desktop stays ticked and locked; unticking *All desktops* = only the current desktop. Frameless, transparent, always on top, no taskbar button (on every desktop), at the Size setting, opened at the cursor (`popupBounds`, above it from the tray); Esc, ✕ or losing the focus close it. Checkboxes drawn in CSS. macOS / Linux keep their two radio items (a submenu per window in the tray with several windows) | Native menus close on every click. The owner tried checkboxes in the submenu, then a list that reopened itself after each click ("nothing may close — neither the menu nor the submenu"), and chose the picker over rebuilding the whole menu in HTML (big and risky). Like Task Manager's *Select columns*. Chromium greys out a ticked disabled checkbox, which would read as "not on this desktop" |
| D87 | **Version 1.6.0** for Phase 11 (each overlay on several virtual desktops, chosen in a desktop picker) | Semantic Versioning: a new feature that breaks nothing is a minor version (as D49 / D55 / D65 / D71 / D73 / D84). Settings of 1.5.0 are read as the same choice (`desktop` becomes a one-entry `desktops`); going back to 1.5.0 only forgets the desktop choice (every window on all desktops again). The picker is a second page in the package (two more esbuild entries), so the local `dist:win` checked that it and its preload are in `app.asar` |
| D49 | **Version 1.0.0** for the first release with the updater (0.2.0 → 1.0.0; no 0.3.x). The real-release updater test becomes 1.0.0 → 1.0.1. README says openly that only Windows 11 is tested; macOS and Linux builds are CI-built but never run | Owner's choice (2026-09-26): all planned phases are done. Recommended first was 0.3.0 → 0.3.1 for the test and 1.0.0 once it passed; the owner preferred 1.0.0 now. Technically the same: a broken updater in the first updater version needs one manual install either way. |
| D88 | **Finished work goes to `docs/archive/`.** A phase's plan moves from `docs/phases/` to `docs/archive/phases/` (`git mv`, links in PROGRESS and BACKLOG follow) in the session that sets it ✅ Done; later edits (the `/release` skill's "released as …", owner's test results) go to the archived file. `docs/phases/` keeps `_TEMPLATE.md` and the plans not done yet. Old session-log entries move as whole months to `docs/archive/session-log-<yyyy-mm>.md` (unchanged, `##` headings), leaving a pointer and the session numbering in PROGRESS → *Session log*. Decisions, notes and known issues stay in PROGRESS: they still bind or still hold. First move: Phases 1–11 and Sessions 1–36 | Owner's request (2026-11-29): archive what is done. PROGRESS.md is read at the start of every session; at 1,270 lines (~60 k tokens) almost 60 % of it was the session log, and `docs/phases/` mixed eleven finished plans with the template. Archiving instead of deleting keeps the history and the `git log --follow` trail; months keep the archive files a readable size |
| D89 | **ChatGPT limits = the plan's Codex allowance, read only through the user's own Codex app server** (Phase 12). The app never reads Codex's `auth.json` (only that it changed, for a watch), never handles a ChatGPT token, makes no request to chatgpt.com itself, never redeems a banked reset (`account/rateLimitResetCredit/consume`) and never starts a thread or turn. The user's Codex runs hidden: `codex app-server` (JSON-RPC over stdio) → `initialize` (clientInfo `claude_usage` / *Claude Usage* / app version) → `initialized` → `account/read` → `account/rateLimits/read` | The owner's request (2026-11-29). OpenAI's help counts Codex, ChatGPT Work, ChatGPT for Excel and Workspace Agents against one allowance and shows it at `chatgpt.com/codex/settings/usage` — the only ChatGPT plan limits there are numbers for. The app server is the interface OpenAI documents for integrations; the ChatGPT desktop app and the VS Code extension run it themselves (seen). Codex "persists and refreshes" its ChatGPT tokens (its own schema), so the D3 problem — a rotated refresh token signing the tool out — can't arise: the app never holds one. The REST endpoint `chatgpt.com/backend-api/wham/usage` with `auth.json`'s token (what CodexBar's OAuth mode does) is unofficial ("no compatibility guarantee") and would make the app hold a token — rejected. Same legal reading as D66: the user's own, unmodified tool, on their machine, for their own account |
| D90 | **One hidden Codex run per poll** (the window's normal interval, 3 min by default): spawned directly (no shell), with the account's `CODEX_HOME` (added folders), without `OPENAI_API_KEY` / `CODEX_API_KEY`, in `userData/codex-runs`; `account/rateLimits/read` with `excludeResetCreditDetails: true` (Codex's flag "for background usage polls"); `account/rateLimits/read` only when `account/read` says `chatgpt`; stdin closed afterwards (Codex exits by itself), tree kill after 3 s more or after 45 s without an answer; server requests (approvals) answered "not supported". Errors: "method not found" → unavailable (*too old*, Auto falls back to the logs); 401/403/refresh/sign-in texts → *Sign in again*; 429 → rate-limited; connection texts → *Can't reach OpenAI* (backoff from 30 s); other text → Codex's own words (backoff from 60 s) | Measured on the owner's machine (Codex 0.171, Windows 11): start 0.3–0.5 s, a read 0.8–1.1 s, ~2.3 s per poll in all, 26 MB private memory while it runs, no MCP server started, remote control *disabled*, its temp folder removed on exit, `auth.json` untouched. A server kept running between polls would cost that memory all the time for no fresher numbers (notifications only cover its own threads) and would keep an old binary after a Codex update. Codex's error messages aren't an interface: loose patterns, unknown text shown as it is (`SourceFailedError` carries the card state) |
| D91 | **ChatGPT accounts in the existing window list.** A window's account key is `codex:default` (Codex's folder: the app's `CODEX_HOME`, else `~/.codex`) or `codex:<folder>` (one of `settings.codexHomes`, ≤ 20) next to Claude's `null` / folder keys — a Claude folder is absolute, so it never starts with `codex:`. Per-account state in `userData/accounts/<sha256 of the key>`; log names `chatgpt default` / `chatgpt folder <6 hex>`. `settings.codexSource` (*Auto* / *Codex only* / *Codex session logs only*) is ChatGPT's own Source; menu → *Source* shows the choices of the windows it is about (both with headers). A window can switch from Claude to ChatGPT and back (its sources follow the key). Menu → *ChatGPT account* works like *Claude Code account* (radio / own window / tray checkboxes); *Show ChatGPT usage* while no ChatGPT window is open; `--codex-home=<folder\|default>` at start or into a running copy | One window list keeps every Phase 7 rule (one window per account, close / hide, positions, desktops, tray) without a second mechanism. Keys that are plain strings keep `settings.json` readable and old settings valid (an unknown `codex:` folder falls back like a removed Claude folder). A separate Source setting: the two providers' sources have nothing in common |
| D92 | **Codex's session logs as the local fallback** (`codex-logs`): the newest of up to 6 `<CODEX_HOME>/sessions/yyyy/mm/dd/rollout-*.jsonl` (date folders walked from the newest), the last `rate_limits` record in a file's last 256 KB and the account id (`creator_account_id`) matched in the first 64 KB of its `session_meta` line. Counts when the account is the one Codex last reported (if both are known), it is ≤ 20 min old in *Auto* (≤ 7 days in *Codex session logs only*, shown "as of …") and not older than the data shown. A recursive folder watch re-reads it when it can help. Only those two kinds of line are read — never prompts or answers | Codex writes a `token_count` event with the limits after every turn (seen in 0.171): numbers with no process and no network, the analogue of Claude Desktop's history (D29, D51) and with the same rules. `creator_account_id` equals `tokens.account_id` and the app server's `accountId` (checked on the owner's machine, values not printed). The `session_meta` line holds Codex's long instructions, so the id is matched, not parsed |
| D93 | **Signing in to ChatGPT = Codex's own sign-in, in the user's browser**: `account/login/start` (`type: chatgpt`) returns ChatGPT's page (`auth.openai.com/oauth/authorize`, PKCE, Codex's own client), the app opens it with `shell.openExternal` and waits for `account/login/completed` (15 min, then `account/login/cancel`); Codex's local callback stores the sign-in. No terminal. The default folder asks first while it shows numbers (it is the sign-in of the Codex app, the command line and the editors too). *Add account (sign in)…* makes `~/.codex-account-2`, `-3`, … and opens it in its own window once Codex says signed in; a cancelled one is deleted again (unless it has an `auth.json`). *Get Codex* only explains and opens OpenAI's Codex page — nothing is installed by the app | The owner prefers sign-ins in their own browser (memory) and one-click flows where the app picks the folder (D69). Codex's sign-in through its app server needs no terminal window, unlike `claude auth login` (D66). Codex writes its databases into a new folder even without a sign-in (seen), so a cancelled new account is removed as a whole. OpenAI ships Codex as an app, a CLI and an extension: a page that lists them beats guessing one installer |
| D94 | **The ChatGPT card.** Title *ChatGPT Usage* (tooltip: what the allowance covers), periwinkle accent `#8694ff` through `--brand-rgb` / `--brand*` on `.provider-codex` (coral stays Claude's; the update dot stays coral everywhere — it is the app's); no OpenAI logo. The main bucket's short window is the ring with id `session` and the label from its length (`5-hour limit`, pill `5h`), the long one `weekly_all` (`Weekly limit`, pill `Week`); a bucket of one model (`rateLimitsByLimitId`) gets `<model> · weekly` (a pill ring labelled with the model's last word, e.g. *Spark*, hideable like Claude's per-model rings) and `<model> · 5h`. Under the limits: workspace notice (`rateLimitReachedType`), credits (when there are some or unlimited), banked resets ("1 banked reset", stressed with "— use one in ChatGPT" while a limit is reached). Spend control of a workspace member is a meter. Pill: "ChatGPT · e-mail"; tray / menus / picker: "ChatGPT · e-mail"; notification titles "ChatGPT · 5-hour limit: 90% used"; About: not affiliated with Anthropic or OpenAI | Same ids as Claude's limits keep the pill switches (D33), the pace forecast (D39) and notification records working unchanged. The same e-mail can have a Claude and a ChatGPT window side by side, so the product is named wherever a window is named in a few characters. A colour far from mint / amber / red keeps the severity colours (hard rule 8) unambiguous; a brand colour or logo of OpenAI's isn't the app's to use (as D77 for Apple / Microsoft) |
| D95 | **Finding the user's Codex** (`findCodexBinary`, looked up again after 5 s): 1. `codex.exe` / `codex` on PATH or in the installers' folders (npm's global folder, WinGet `Links`, `~/.local/bin`, Homebrew); behind npm's shim (`codex.cmd`, or a symlink to `bin/codex.js`) the package's native binary `@openai/codex*/vendor/<target>/codex/codex[.exe]`, also in a nested platform package; 2. the Codex app — Windows `%LOCALAPPDATA%\OpenAI\Codex\bin\<build>\codex.exe` (newest), macOS `/Applications/Codex.app/Contents/Resources/codex`; 3. the newest `openai.chatgpt-<version>-*/bin/<target>/codex[.exe]` in the extensions of VS Code, Insiders, Cursor, Windsurf and VSCodium | The owner has no `codex` on PATH but the Codex app (MSIX; it copies its CLI to `LocalAppData\OpenAI\Codex\bin`) and the VS Code extension (which ships `codex.exe`). npm's `codex` is a Node script a GUI app can't always run (no `node` on its PATH); the vendored binary needs nothing. The MSIX folder in `WindowsApps` isn't listable for a normal user, the copy is |
| D96 | **Version 1.7.0** for Phase 12 (ChatGPT plan limits through the user's own Codex, in windows of their own) | Semantic Versioning: a new feature that breaks nothing is a minor version (as D49 / D55 / D65 / D71 / D73 / D84 / D87). Settings of 1.6.0 are read unchanged (`codexHomes` and `codexSource` get their defaults). Going back to 1.6.0 turns every ChatGPT window into the default Claude account's (dropped when that one has a window) and forgets the added Codex folders and the ChatGPT source mode — said in the notes, as for 1.3.0. No packaging change: the app spawns the user's own Codex, nothing new is bundled |
| D97 | **The products' marks say whose account it is; the website names both products.** Before the e-mail, the card shows the product's mark in a round 20 px badge instead of the initials (D41) — Claude's spark in its coral `#d97757` on a soft coral disc, OpenAI's knot (monochrome) in the text colour on a neutral disc — and the pill a 10.5 px mark instead of "ChatGPT ·" (D94). Path data in `src/renderer/marks.ts`: Claude from Simple Icons 16.39.0 (CC0), OpenAI from LobeHub Icons `@lobehub/icons-static-svg` 1.106.0 (MIT, attribution in the file; Simple Icons has removed OpenAI's mark); drawn with `createElementNS`, nothing else changed in the CSP. Website: title, descriptions, hero heading *Your Claude and ChatGPT limits*, a *Works with* row (Claude · ChatGPT with the same marks), the hero's pill and the social preview's pill are a ChatGPT account's; FAQ *Which plans*. README / site / FAQ say whose trademarks they are and that they only identify the service. Replaces D94's "no OpenAI logo" and the pill's "ChatGPT ·" | Owner's request (2026-11-29): "put each company's logo, nicely, before the e-mail address, to tell them apart", and "update the website: it supports Claude and ChatGPT". A mark is recognised faster than a word and takes less room in the pill; it is what provider-switching tools do (CodexBar and others show the providers' icons). Using a product's mark to say which service an account is is nominative use; the "not affiliated" line and the trademark note stay next to it. The colours are the products' own, not the card's accent (which stays coral / periwinkle). Released as 1.7.1: 1.7.0's tag was pushed but its draft not published, and a pushed tag is never moved (D83) |
| D98 | **Version 1.7.1** for the products' marks and the website (D97), on top of 1.7.0 (Phase 12) — the first version with ChatGPT published to users; 1.7.0's draft stays unpublished | Semantic Versioning: a fix of how 1.7.0 looks (two accounts of one e-mail looked alike) is a patch (as D73). A pushed tag is never moved or reused (D83), so 1.7.0 couldn't take the change; publishing only 1.7.1 gives users one update with everything. Settings as in D96 (going back to 1.6.0 closes the ChatGPT windows) |
| D99 | **The compact pill shows when each limit resets:** a third, small line under every ring's label (9.5 px, muted, tabular figures) with the time left — `resetCountdown()` in `format.ts`: "in 2h 17m", "in 4d 17h", "in <1m"; "reset" once the moment has passed (until fresh numbers arrive); "—" without a reset time (no session running yet). In the critical text colour, semi-bold, once the limit is at 100 %. No line at all when none of the pill's limits has a reset time (Claude Desktop's samples). Always on (no menu switch); updates with the 30 s render tick. The expanded card is unchanged | Owner's request (2026-11-30): "under each weekly / hourly limit, in a small font, the reset time, so I don't have to expand the overlay to see it". A countdown rather than a clock time: the same form as the card's main line ("Resets in 2h 17m"), the shortest text (keeps the pill narrow: "Mon 19:29" or "tomorrow 09:00" would widen every chip) and what the user needs at a glance — how long until they can go on. Under the label rather than next to it, so the pill grows ~11 px in height, not in width. At 100 % that line is the one that matters, hence the colour. A row of dashes for Desktop data would say nothing; Desktop's card already explains the missing reset time |
| D100 | **Version 1.8.0** for the reset countdowns in the compact pill (D99) | Semantic Versioning: a new user-visible feature that breaks nothing is a minor version (as D49 / D55 / D65 / D71 / D73 / D84 / D87 / D96). Settings of 1.7.1 are read unchanged (no new setting); going back to 1.7.1 only loses the countdown line. No packaging input changed |
| D101 | **ChatGPT must not hide in the menu.** At start (not in mock runs), when `<CODEX_HOME>/auth.json` of Codex's own folder exists (existence only, hard rule 9) and `settings.chatGptShown` is false and no window shows a ChatGPT account, `chatGptAtStart()` (codex-accounts.ts) decides: the only window, Claude's default account with Claude Code not set up (no binary found, no `.claude.json`, no `.credentials.json`), shows `codex:default` instead; otherwise a ChatGPT window is added. `chatGptShown` turns true as soon as any ChatGPT window is open (also one the user opened), so it happens at most once — also for people updating from 1.8.0, once. A Claude card whose banner is about Claude not being set up (`no-credentials`, or a leftover sign-in without Claude Code) offers *Show ChatGPT usage* (`AppState.chatGpt`, IPC `codex:show` → that window switches to `codex:default`) while no window shows ChatGPT; not for added folders and not while a Claude sign-in runs | Owner (2026-11-30): on a fresh install the first window only offered Claude Code's install / sign-in, even on a computer whose Codex was signed in and detected — ChatGPT was reachable only through the ⋯ menu. The common practice for a multi-provider tray app (CodexBar & co.) is to detect the providers already set up on the machine and show them without asking, and to offer the others where the user looks first; doing it once respects a user who closes the ChatGPT window. Switching the window (not opening a second one) because a Claude card with nothing to show is no use next to the ChatGPT one. |
| D102 | **One tray icon per overlay window (account).** `TrayController` is per window (`main.ts` keeps a `Map<Overlay, TrayController>`, synced in `updateTray()`): ring = that account's most constrained limit (stale → faded), a ChatGPT account's ring has a periwinkle dot in the middle (`mark`, `CODEX_BRAND_RGB` in tray-icon.ts = `.provider-codex`'s `--brand-rgb`), tooltip `Claude Usage — <short label>` + its limits + status + source, context menu = that window's menu, left click (Windows / Linux) shows or hides only that window (shown on another virtual desktop → activated, Phase 10). The update dot (D56) only on the main (first) window's icon. The tray menu "of all windows" (D63's checkboxes per account, D64's all-windows ring / tooltip and lining windows up) is gone; `buildMenu` lost its `scope`, `arrangeOnDisplay` was removed. No Windows tray `guid` | Owner (2026-11-30): with four Claude accounts and a ChatGPT one, one ring for all hid which account was close to a limit. One icon per account is what the owner asked for and what per-account monitors do; the menu of an icon then naturally belongs to its window. A Windows tray GUID would pin each icon's place across restarts but ties it to the exe path (a moved portable exe or AppImage-like updates then fail to create the icon), so the icons stay GUID-less. One dot instead of five keeps the update hint quiet. |
| D103 | **Version 1.9.0** for ChatGPT found at first run (D101) and a tray icon per account (D102) | Semantic Versioning: new user-visible features that break nothing are a minor version (as D49 / D55 / D65 / D71 / D73 / D84 / D87 / D96 / D100). Settings of 1.8.0 are read unchanged (the new `chatGptShown` defaults to false); going back to 1.8.0 drops `chatGptShown` and brings back the single tray icon. No packaging input changed |
| D104 | **No default account: every account is a folder of the app's own.** Claude Code's `~/.claude` and Codex's `~/.codex` (the computer's own sign-in — terminals, VS Code, the Codex app) are never read, listed or run: `claudeCodeLocation(dir)` / `codexEnv(…, home)` / `renewalEnv(…, dir)` / the launcher's `configDir` take a folder (no null), and `isClaudeCodeOwnFolder` / `isCodexOwnFolder` refuse the own folders in *Add folder…* (a dialog points to *Add account (sign in)…*) and in `--claude-config-dir` / `--codex-home` (`=default` is gone). The app deletes `CLAUDE_CONFIG_DIR` / `CODEX_HOME` from its own environment at start. Window account `null` now means **no account yet**: no sources (`autoOrder: []`), status `NO_ACCOUNT`, `AppState.noAccount` → banner *Sign in to see your limits* with *Sign in to Claude* (`addAccountBySignIn`: next `~/.claude-account-N`, from 1) and *Sign in to ChatGPT* (IPC `codex:sign-in-new` → `addCodexAccountBySignIn`: next `~/.codex-account-N`); the window shows "Signing in…" meanwhile (`setNewAccountSignIn`), and the new account goes into the window it was asked from, else any window without an account, else a new window (`showNewAccount`). *Remove folder* lists every Claude and Codex account; removing one closes its window, or turns the last window into one without an account, and deletes `userData/accounts/<key>/` (never the folder itself). *Open Claude Code* always runs a terminal with the account's folder — VS Code's `/open` URI (D53's editor route) is gone, since that tab uses `~/.claude`. Claude Desktop's samples need the account's org in every mode (`orgMatch: 'strict'`), so Desktop alone makes no account. Settings: windows of `null` / `codex:default` / unknown folders become one window without an account (the main window keeps its place); `chatGptShown` and `renewStopped` entries of `null` are dropped. At start the old default accounts' cached data (`userData/last-usage.json`, `usage-history.json`, `notifications.json`, the state folder of `codex:default`) is deleted. Replaces D101 and the default-account parts of D50–D52, D62, D66, D69, D91, D93 | Owner's request (2026-12-03): "Claude and ChatGPT both detect the default account installed on the computer — I don't want that. They should always ask for a sign-in, have their own folder and nothing to do with the system's default folders; we don't need anything called 'default'. And *Remove folder* must be able to remove any item, always." Keeping the overlay's accounts apart from the editor's sign-in means signing in or out in VS Code / a terminal never changes the overlay and the overlay's sign-ins never touch the editor; it also ends the confirm dialogs D69 / D93 needed before signing in the shared default folder. One kind of account (a folder) makes every account removable the same way. A window without an account instead of none at all: the app always has something to show and a place for the first sign-in. Existing users sign in once more after updating — the price of the separation, said in README's troubleshooting |
| D105 | **Version 2.0.0** for accounts of the app's own, without a default account (D104) | Semantic Versioning: a removed feature is a major version — the account of Claude Code's / Codex's own sign-in and ChatGPT found at first run (D101) are gone, and people updating sign in once more; the owner chose 2.0.0 over the script's 1.10.0 (2026-12-04). Settings of 1.9.0 are read (migrated: the default accounts' windows become one window without an account, `chatGptShown` dropped); going back to 1.9.0 shows Claude Code's default account in that window again and opens a ChatGPT window once (D101). No packaging input changed; electron-updater treats a major version like any other |
| D106 | **An expired Claude sign-in offers *Sign in*, not *Open Claude Code*.** `claudeCodeAction` never returns `open` any more: `token-expired` → nothing while a renewal runs, else *Sign in* (*Install* without Claude Code). `ClaudeCodeView.renewing` is true from the moment `maybeRenew` asks for a renewal (`renewCall`, its checks included), so the card doesn't flash *Sign in* first; `Overlay.renewalFailed` — set when a renewal ends without `renewed` or couldn't run (no usable Claude Code, offline, stopped) — keeps *Sign in* on the card while later scheduled tries run in the background, and is cleared by the next good Claude Code snapshot. With *Renew sign-in automatically* off, *Sign in* shows at once. The banner (title *Sign in again*) and the status line no longer say "Claude Code sign-in expired". The ⋯ / tray menu keeps *Open Claude Code* next to *Sign in to Claude Code…* for an expired (not ended) sign-in. Revises D34 / D68's *Open Claude Code* in the banner; D67's renewal schedule and `signInEnded` are unchanged | Owner (2026-12-04), seeing the banner on a real expired account: "Why a warning and *Open Claude Code*, and not a sign-in? That makes it hard for a non-technical user." Since Phase 8 the background renewal does what *Open Claude Code* did (Claude Code refreshing its own token); when it fails, opening Claude Code in a terminal almost always fails the same way, and a terminal is foreign to most users. The common practice of desktop apps with an expired session is one button that signs in again. In the owner's log the first renewal after expiry had no plan usage, yet D68 waited for a second one an hour later before offering *Sign in* |
| D107 | **A folder added from the menu opens in a window of its own.** *Add folder…* (Claude) and *Add Codex folder…* (ChatGPT) go through `showNewAccount` like *Add account (sign in)…*: into the window without an account if there is one, else a new window; an account that already has a window is just shown. The window the menu belonged to keeps its account. Picking another account in the account list still switches that window (an explicit choice) | Owner (2026-12-04): "every account should always open in its own window by default." Sign-ins already did (D104); the folder pickers still replaced the current window's account, so the account shown before lost its window |
| D108 | **One tray icon for the app, and the tray card.** One `TrayController` again: the app icon, drawn at runtime at 16 / 20 / 24 / 32 px (`renderAppIcon` in tray-icon.ts — the drawing moved there from make-icon.mjs, whose output is byte-identical), with the coral update dot (D56); no ring, no macOS percentage title. While the cursor is on it (Tray `mouse-enter` / `mouse-leave`, Windows and macOS), the **tray card** (tray-card.ts) shows next to it after 0.3 s: a frameless, transparent, non-focusable window that ignored the mouse (until D109), `pop-up-menu` level, on every desktop, placed by the side the taskbar / menu bar is on (`trayCardBounds`: the icon's display work area; inside it — overflow flyout, auto-hide — above the icon), at the Size setting. It lists every window's account (`trayCardState`: product mark, e-mail or folder per *Show account*, plan, a status line with "updated … ago" for old numbers drawn faded) and per limit a bar, the percentage, the time left until the reset and its clock time (`resetCountdown` + `formatClock`), extra usage with its amounts. It hides on leave, a click and when the menu opens (`menu-will-show`); the hidden window is kept 60 s, then closed. Windows / macOS set no native tooltip (it would cover the card); Linux, without hover events, gets the card's text as the tooltip (`trayTooltip`). Left click = show / hide all overlays (`toggleAll`). Tray menu: the window's menu with one window, else D63's menu of all windows (`scope: 'all'`, `arrangeOnDisplay` and per-window desktop groups back). Severity colours now live in two places (hard rule 8; the card loads styles.css). Screenshot runs: `--tray-card`. Replaces D102 | Owner (2026-12-05): "only one icon — the app's own icon, no ring chart — and when the mouse hovers it, show the budget of every account connected to it"; mid-session: "write the reset time for each one too". A native tooltip can't do it: Windows cuts tray tooltips at 127 characters (Electron copies into `szTip`), too few for four Claude accounts and a ChatGPT one with all their limits — the reason D64's one-line-per-account tooltip was not enough. Electron 44 emits Tray `mouse-enter` / `mouse-leave` on Windows (first `WM_MOUSEMOVE`, then a 250 ms check of `Shell_NotifyIconGetRect`) and macOS, and `Tray.getBounds()` gives the icon's place, so a card of the app's own can stand in for the tooltip. It never takes the focus or a click, like a tooltip; the delay keeps a cursor that only passes by from flashing it. Both the time left and the clock time, so "when" reads either way. The tray belongs to no window, so its menu is about all of them again (D63's reasoning) |
| D109 | **The tray card scrolls, stays on its screen, and stays open under the cursor.** Main sends the page its limits with every state (`trayCardLimits`: at most 520 × 480 CSS px — about five accounts — and never more than the icon display's work area less 8 px a side, divided by the Size zoom); the page sets them as CSS variables (CSSOM) and the accounts scroll inside the card (`.tc-scroll`, a slim scrollbar in the card's colours; the update line stays below it; the scroll position survives new numbers and goes back to the top when the card hides). The window takes the mouse again (still `focusable: false`, so a click never activates it). When the cursor leaves the icon (`TrayCard.leave()`), main polls it every 100 ms (`HOVER_POLL_MS`, as D57): the card stays while the cursor is on the icon, on the card (grown by the gap + 2 px) or on a strip as wide as the icon between them (`cardHolds`), and goes once the cursor has been elsewhere for 150 ms; leaving before the card shows still cancels it. A click on the icon and the menu (`menu-will-show`) end it at once (`TrayHandlers.dismiss`). Mock scenario `many-accounts` (six windows) | Owner (2026-12-05), after trying the card: "give it a good maximum height with scrolling, so the mouse can go onto it and it stays and can be scrolled — for when there are very many accounts"; and "it must not go off the user's screen on small displays". 480 px shows about five accounts and stays well inside a 1080p screen; the work-area limit keeps the whole card on a 1366 × 768 laptop or at Size 150 % (the card's top edge would otherwise leave the screen). Polling the cursor (not the page's `mouseleave`) also covers the gap between icon and card and the 0–250 ms Electron takes to report a tray leave on Windows; the strip is as wide as the icon only, so moving on to another tray icon still closes the card. The grace keeps a slip past the card's edge from closing it |
| D110 | **Version 2.1.0** for one tray icon with the tray card (D108, D109), *Sign in* for an expired sign-in (D106) and added folders in a window of their own (D107) | Semantic Versioning: new user-visible features that break nothing are a minor version (as D49 / D55 / D65 / D71 / D73 / D84 / D87 / D96 / D100 / D103). Replacing the tray icons is the same kind of change as 1.9.0's (D103, also minor). Settings of 2.0.0 are read unchanged (no new or removed setting); going back to 2.0.0 brings back a tray icon per account. A packaging input changed (`scripts/build.mjs`: the tray card's page and preload), so the Windows installer was built locally before tagging |
| D111 | **A refused network, an unreachable Anthropic or a notice is not a sign-in problem; nothing waits for a restart.** (1) A 401 / 403 refuses the token only by Claude Code's own rule (`refusesToken`, usage-errors.ts): every 401, a 403 only when the body says "OAuth token has been revoked", "OAuth authentication is currently not allowed" or `authentication_error`; any other 403 is `network-error` "Anthropic refused the connection from this network (HTTP 403)" (banner *Can't reach Anthropic*, back-off from 30 s), the token stays in use, no renewal. The free plan keeps D68's verdict on any 401 / 403. Error bodies are read (≤ 4 KB) and summarised in the request's log line (`error.type: message`, an HTML page's title). (2) A refused token is sent again after 5, 10, 20, then every 30 min (`REJECTED_RETRY_MS`; was: never, until Claude Code wrote a new one). (3) Renewal output: Claude Code's "Warning: this sign-in …" notice is removed before the sign-out check; the subscription line without usage lines is `usage-unavailable`, a 60 s timeout too → `RenewalResult` `unreachable`, and so is being offline (was: no run, *Sign in*). (4) `unreachable` keeps the renewal schedule's failures and `noUsageRuns` as they were, sets no `renewalFailed`, and retries after 2, 4, 8, 16, then every 30 min (`RENEW_RETRY_MS`); `ClaudeCodeView.unreachable` → banner *Can't reach Anthropic* without a button (the menu keeps *Sign in to Claude Code…*), pill and tray card *Offline*. Mock scenario `renew-offline`. Revises D67's "at most once per 30 min" for unreachable runs and D106's "offline → *Sign in*" | Owner (2026-12-05): the card said *Sign in again*; closing and reopening the app fixed it. The log showed it six times since 2026-11-30: every account got a 403 within seconds whenever the VPN reconnected (`ERR_NETWORK_CHANGED`, `ERR_NAME_NOT_RESOLVED`, a display change or unlock next to it), and two kinds of renewal misreading — after waking (`ERR_NETWORK_IO_SUSPENDED`) renewals ran before the network was back and had "no plan usage", and Claude Code 2.1.332's end-date notice ("Run claude auth login now…") was taken for a sign-out. The 403 put the token on a list kept only in memory, so nothing was sent again until a restart emptied it — exactly "restarting fixed it". Claude Code itself (read in its code) treats such a 403 as no sign-in error, and its `/usage` prints the subscription line alone when its request fails. The common practice is to tell "can't reach the server" from "signed out" and to retry the former by itself; a restart must never be the cure. *Refresh now* (button, menu, waking from sleep) always sends one real request, even with a refused token — a refresh that answers from memory looks broken, and that is what the owner saw. Retrying a refused token every ≤ 30 min and a Claude Code run every ≤ 30 min while unreachable cost less than the normal 3-minute poll (hard rule 2) |
| D112 | **Version 2.1.1** for D111: a refused network (a VPN reconnecting) or an unreachable Anthropic no longer asks to sign in again, and *Refresh now* always asks Anthropic | Semantic Versioning: bug fixes are a patch version (as D73 / D98). Settings of 2.1.0 are read unchanged (no new or removed setting); going back to 2.1.0 brings back the false *Sign in again*. No packaging input changed, so no local installer build (as D100) |
| D113 | **ChatGPT sign-in with a one-time code when Codex's browser sign-in can't open its port; a failed sign-in ends Codex's whole process tree.** (1) When `account/login/start {type: chatgpt}` fails because Codex can't listen on its callback port 1455 (`isLoginServerError`: "login server", "access a socket", "address already in use", os error 10013 / 10048 / 48 / 98), the same app server is asked for `{type: chatgptDeviceCode}` → `{ loginId, verificationUrl, userCode }` (Codex's own "Sign in with Device Code"); `CodexLogin` gets `userCode` and `browserFailed`. A dialog shows the code with *Copy code and open page* (clipboard + `shell.openExternal`) and *Cancel sign-in*; *Sign in* / *Add account (sign in)…* while it runs shows the dialog again. Codex then waits for OpenAI itself and stores the sign-in in the account's folder; completion and the card's "finish signing in in your browser" are the same as D93's. Any other start error is reported as it is (no code). A Codex without the code reports the port's cause, and the dialog explains port 1455 (on Windows: reserved for Hyper-V / WSL / Docker) and asks to update Codex — no longer "sign in with codex login in a terminal", which signs in `~/.codex`, a folder the app doesn't use (D104). (2) A failed, cancelled or never-started sign-in ends Codex with its whole tree (`AppServer.endTreeAndWait`: `taskkill /T` / the process group, while Codex still runs) and only then settles; the new account's folder is removed with retries (`maxRetries` 5), a failure only logged. The code is never logged | Owner (2026-12-08): *Add account (sign in)…* for ChatGPT said "failed to start login server: An attempt was made to access a socket in a way forbidden by its access permissions. (os error 10013)", three times. On the owner's Windows the TCP dynamic port range starts at 1024 (13977 ports; Windows' default is 49152–65535), so the ranges Hyper-V / WinNAT reserve (`netsh interface ipv4 show excludedportrange protocol=tcp`) land on low ports — one is 1442–1541. Codex's OAuth redirect is fixed to `localhost:1455`, so no other port can help; the device code needs no local port, and Codex offers it in its own sign-in screen ("Sign in from another device with a one-time code"), so it is OpenAI's sign-in still (hard rule 9: the app sees a one-time code the user types, never a token). Falling back to a device code when a local callback can't run is what CLI sign-ins commonly do. Each attempt also left its folder (`~/.codex-account-7`…`-9`): `rmSync` gave `ENOTEMPTY` — Codex's app server starts its plugin sync (`git clone https://github.com/openai/plugins.git` into `<CODEX_HOME>/.tmp/plugins-clone-*`), which outlives Codex when only its stdin is closed and keeps files open; measured: removal failed for 1.5–2 s after Codex had ended, and succeeded at the first try (~0.7 s after cancelling) with the tree killed |
| D115 | **Windows: the app offers to free port 1455 for good before a ChatGPT sign-in.** Before Codex's sign-in starts, `probePort(1455)` (codex-port.ts) listens on 127.0.0.1:1455 for an instant; `EACCES` = reserved by Windows → a dialog: *Free the port* (default), *Use a one-time code*, *Cancel*. *Free the port* runs, elevated through Windows' administrator prompt (`Start-Process -Verb RunAs`, the script as `-EncodedCommand` — no file another program could swap — Windows' own PowerShell by full path, no shell): `Stop-Service winnat` (only if it ran), `netsh int ipv4/ipv6 add excludedportrange protocol=tcp startport=1455 numberofports=1 store=persistent`, `Start-Service winnat`. The port is probed again: free → Codex's browser sign-in as before; refused prompt (exit 1223) → nothing; still reserved → a dialog with the manual fix (`netsh int ipv4 set dynamicport tcp start=49152 num=16384` + restart) or the code. A sign-in that ends unsuccessfully (not cancelled) now always says why — also for *Add account (sign in)…*, which was silent — "not finished within 15 minutes" for a timeout, and after a code sign-in: a workspace may forbid codes, choose *Free the port*. The code's dialog says the same up front (Windows). macOS / Linux: no reserved ranges of this kind; a port in use still falls back to the code (D113) | Owner (2026-12-08), after 2.1.2's code sign-in met a workspace that forbids it ("Please contact your workspace admin to enable device code authentication" on ChatGPT's page; Codex never learns of it and waited 15 min): "can't you fix it yourself, so the user just clicks Yes?". Measured on the owner's machine: a port inside an *administered* exclusion (50000 in 50000–50059 `*`) can still be listened on, one inside winnat's ranges (1455, 1442, 1600) can't (`EACCES`); IPv6 has the same 1442–1541 range. So 1455 as an administered exclusion stays usable by Codex and is never reserved by Hyper-V again — the Docker / WSL community's usual fix for a reserved port (stop winnat, add the exclusion, start winnat), narrower than moving the whole dynamic range and without a restart. winnat has no dependent services; stopping it pauses WSL / Docker NAT for seconds. Only on the user's click, through Windows' own prompt — the app never runs anything elevated by itself |
| D116 | **Version 2.2.0** for D115: before a ChatGPT sign-in on Windows, the app offers to free port 1455 for good (one click and Windows' administrator prompt), and an unfinished sign-in always says why | Semantic Versioning: a new user-visible capability that breaks nothing is a minor version (as D49 / D55 / D65 / D71 / D73 / D110) — the commit is a `feat`; the owner had been told "2.1.3" before the check suggested 2.2.0. Settings of 2.1.2 are read unchanged (no new or removed setting); going back to 2.1.2 keeps a port freed by 2.2.0 free (the exclusion lives in Windows). No packaging input changed, so no local installer build (as D100 / D112) |
| D117 | **A ChatGPT sign-in Codex stored but couldn't check is kept, and the check's failure is explained.** When `account/login/completed` says `success: false` with a workspace-routing error (`isCodexAccountCheckError`: "workspace routing / requirements / backend", "routing discovery") and the account's folder holds `auth.json`, `runCodexLogin` counts it as signed in (`signedIn`): *Add account (sign in)…* / *Sign in to ChatGPT* add the account and show it like any new one, and a dialog says "Signed in, but Codex can't check the account" — the sign-in worked, the request from Codex to chatgpt.com didn't, most often a VPN or proxy only the browser uses, HTTPS-inspecting antivirus or OpenAI; the card shows the numbers once Codex gets through. A poll that fails the same way (`classifyCodexError`) is an `error` "Codex can't check this account with ChatGPT ("…"). A VPN, proxy or antivirus may be in the way, or OpenAI has a problem." (retry after 60 s, the usual back-off); the routing 401 stays a sign-in that ended, its time-out stays no connection | Owner (2026-12-08), on a second computer with a fresh 2.2.0: every *Sign in to ChatGPT* ended "ChatGPT sign-in didn't finish — Codex says: workspace routing discovery failed", each left a `~/.codex-account-N`, and adding those folders by hand showed the same error in the card. Codex's source: the sign-in is stored before Codex checks the account, and the failure is a request from Codex to `chatgpt.com/backend-api/wham/accounts/check` that isn't a 401 — not a sign-in problem; Codex itself keeps the sign-in (`codex login status`: logged in). The app passes proxy variables on (`codexEnv`), so the cause isn't the app. Keeping what Codex keeps matches the computer's real state, stops a new folder per attempt and needs no second sign-in once the connection works; the app can't fix the connection (hard rule 9: no own request to chatgpt.com) |
| D118 | **Version 2.2.1** for D117: a ChatGPT sign-in that Codex stored but couldn't check with chatgpt.com ("workspace routing discovery failed") is kept and explained, instead of leaving a signed-in folder behind on every try | Semantic Versioning: bug fixes are a patch version (as D73 / D98 / D112 / D114). Settings of 2.2.0 are read unchanged (no new or removed setting); going back to 2.2.0 brings back the folder left per try and Codex's bare message. No packaging input changed, so no local installer build (as D100 / D112 / D116) |
| D114 | **Version 2.1.2** for D113: adding a ChatGPT account works when Windows has reserved Codex's sign-in port (a one-time code instead), and a failed sign-in no longer leaves an empty folder behind | Semantic Versioning: bug fixes are a patch version (as D73 / D98 / D112). Settings of 2.1.1 are read unchanged (no new or removed setting); going back to 2.1.1 brings back the failing ChatGPT sign-in on such computers. No packaging input changed, so no local installer build (as D100 / D112) |
| D119 | **A group is a frame window behind the cards; the cards stay the windows they are (Phase 14).** `settings.groups` holds, per company (`claude`, `codex`), `null` (windows placed freely, as before) or `{ layout: 'vertical' \| 'horizontal', position, order }`. While a company is grouped and has a window with an account, `Groups` (groups.ts) keeps one more transparent, frameless window — the frame: background, header strip, the whole of it a drag region — sized around the company's cards (`groupPlan`, group-core.ts: header 28, padding 8, gap 8 CSS px × Size) and puts every card into its slot. The frame's `move` event re-places the cards, so dragging the frame moves the group; a card's fit (`host.fitted`) re-packs it; the frame keeps the edge nearest the screen border when its size changes (`resizedBounds`, as a card does), and its top-left corner until every card has its real size. The cards are raised above their frame without focus (`moveTop`) whenever the frame is shown, focused or made topmost and whenever the set of shown cards changes. `groups.sync()` runs with every tray update, so the frames follow every change of windows and settings; lock, always on top, Size, Opacity / hover and the virtual desktops are applied to the frame like to a card. Ungrouping destroys the frame and leaves the cards where they are | Owner (2026-12-22): all accounts of one company packed in one frame with its own background, moved as one, next to today's free placement. One window drawing several accounts would have meant a second renderer and a second life cycle for everything a window has per account (service, menu, close button, rebuild, watchdog, virtual desktops); a frame behind unchanged windows adds the feature without touching them, and ungrouping is just removing it. Parent / child windows would give the stacking order for free, but on Windows an owned window has no taskbar button and follows its owner's virtual desktop — what Phase 10 builds per-window desktops on. Snapping windows into a container that moves as one is how docking layouts and widget stacks commonly work |
| D120 | **One group per company; a grouped window moves only between the group's slots.** A group always holds every window of its company (a window without an account is in none); a new account's window joins, a closed one leaves. Order: `groups[provider].order` (account keys), unknown windows last. A card dragged by the user and dropped (`moved` on Windows; on macOS / Linux, where no event says a drag ended, the 400 ms position-save debounce) goes to the index given by its centre along the packing direction among the other slots' centres (`dropIndex`) — wherever it was dropped, also far outside the frame — and all cards snap into their slots; the others move at the drop, not during the drag. A group has one set of virtual desktops, its first window's: `setDesktops` on a grouped window applies to all, and every tray update aligns a window that joined. *Move to display* / *Reset position* move a grouped window's whole group, and the tray menu's version treats each frame as one window. The menus offer *Group Claude windows* / *Group ChatGPT windows* for the companies that have a window: Stacked / Side by side / Off; the frame's own menu the same with *Ungroup* | Owner's words: "inside its own group it can be moved, but to fixed, tidy places at a fixed distance". A rule per company needs no group management UI (which windows, which group) — the app decides the details — and matches the request ("all AI accounts of one company"). A dragged window that could leave the group would need a rule for where a group ends; "it always stays" is predictable, and leaving is one click (*Ungroup*). A group on several desktop sets would leave holes in the frame on some desktops |
| D122 | **Groups are the default, from two windows on; a group's setting is `{ on, layout, position, order }`.** Replaces D119's `null` for "placed freely": every company always has an entry, `on: true` and `layout: 'vertical'` unless the file says otherwise — a file without `groups` (every released version up to 2.2.1), an unreadable entry and the `null` the unreleased build of 2026-12-22 wrote all become the default, and only `on: false` (*Off — place each window freely* / *Ungroup*) turns a group off; the layout is kept while it is off. A company with one window has no group: `Groups.members()` is empty below `GROUP_MIN_WINDOWS` (2), so no frame, the window is free, and the menus offer *Group … windows* only for a company with two windows or more. A frame that goes away (off, or one window left) clears the saved position, so the next group forms around its first window, where that one is by then. Mock runs still group only with `--group=` (scenarios render their windows one by one). The group menu's three choices are one radio group, without a separator | Owner (2026-12-23, after trying the build): "I want grouping to be the default". With `null` = off, the default could not be told from a choice: the settings file is always written whole, so the unreleased build had already stored `null` for the owner. An explicit `on` makes "never chosen" (missing → default) and "turned off" different, and keeps the layout for turning it on again. A frame around a single window would change the look of the app for everyone with one account — most users, and every README image — for nothing to pack; grouping needs at least two things. Consequence for an update from 2.2.1 with several windows of one company: at the first start they are packed around the first of them and their free positions are overwritten; *Off* leaves them where they are then. The radio fix: Electron treats radio items on either side of a separator as two groups and shows a group's first item as checked when none is, so with the group off *Stacked* and *Off* were both shown as chosen (owner's screenshot) |
| D121 | **A grouped card is placed with `setBounds` at its fitted size, never `setPosition`.** `Overlay.size` is the window's wanted size (content size × Size, `fittedSize`); `Overlay.moveTo(x, y)` sets position and that size together and does nothing when the position is right and the size within a pixel. The group's plan uses `Overlay.size`, not `getBounds()`; a frame whose size differs from the plan by one pixel counts as fitting | Measured on a 125 % display (2026-12-22): after three programmatic moves a 404-DIP-high card was 408 high. `setPosition` reads the size in rounded DIPs and writes the enclosing physical rectangle of it at the new (fractional) origin, which grows by a pixel when the origin doesn't fall on a physical pixel — and the next call reads the grown size. Nothing refits a window whose content didn't change, so the growth stayed and added up; a frame anchored to its right or bottom edge would have crept sideways the same way |
| D123 | **Version 2.3.0** for groups (Phase 14): two or more windows of one company sit in one frame that moves as one, stacked or side by side, on by default | Semantic Versioning: a new feature is a minor version (as D49 / D55 / D65 / D71). Settings of 2.2.1 are read unchanged; without a `groups` entry they start grouped, which replaces the free positions of several windows of one company (D122). Going back to 2.2.1 drops the group settings and leaves the windows where the group had put them. `scripts/build.mjs` changed (new preload and page), so the Windows installer was built locally first |
| D124 | **The website has a Persian page at `/fa/`, generated from the English one.** `site/index.html` stays the only page source; `toPersian()` in `scripts/site.mjs` replaces its texts with the pairs of `scripts/site-fa.mjs` and sets `lang="fa" dir="rtl"`, canonical, `og:locale` and paths. A pair that no longer matches or a text left in English fails the build. A plain link in the top bar switches the language; `hreflang` and the sitemap name both. No redirect by browser language, nothing stored. The app's labels (`<em>`) and the overlay pictures stay English. The headline shows Claude's and OpenAI's marks before the names | Owner (2026-12-23): the site in Persian and English, and each company's logo before its name. Two hand-written pages drift apart; one source plus a build that refuses gaps keeps D76 (the site is as true as the README) for both. A URL per language and a visible link is what search engines recommend; an automatic redirect hides one version and breaks shared links. The app has no Persian UI, so a translated menu name would point at something that isn't there |
| D125 | **Grouping mode selects between independent saved configurations.** `groupMode` defaults to `auto` with the 2.3.0 provider settings in `groups` (D120, D122). `free` resolves no frames. Each entry in `customGroups` has a stable ID, name, layout, position and an ordered list of account keys. Auto frame IDs use the reserved `auto:` prefix. | A mode switch or rename must preserve both configurations. Names can repeat, and a provider can appear in several frames. |
| D126 | **Custom membership lives only in the saved order.** On read and update, the first valid definition per ID and first assignment per known account win. Resolve open members separately, with one or more for Custom and two or more per enabled provider for Auto. | The folder lists survive closing a window. Checking assignments against those lists preserves a closed account's slot and removes a forgotten account even in Free or Auto. A transfer changes both lists in one settings update. |
| D127 | **Reconcile live frames by resolved ID.** Plan each frame from live overlays and keep the last resolved group on that frame. Use the same partition for captures, in definition order followed by free windows. Only an Auto group dissolving in Auto resets its position (D122). | A provider may now appear in several frames. Each frame guards its own layout, callbacks, hover watch and debounced writes. Flush a pending move on controlled teardown and merge into current settings by ID. A delayed callback from an old window cannot affect its replacement. |
| D128 | **The first open member establishes the desktop set.** On subsequent syncs the first surviving member of the previous layout supplies the set to joiners. Share explicit desktop choices and adopted Task View changes with the other members and frame. | Insertion at zero and reorder must preserve the destination. A card leaving keeps its set. D79–D86 still own placement and fallback. Windows remembers the last desktop within a set, which new members and the frame can inherit with `carryOver`. No desktop field on group definitions. |
| D129 | **Use the previous planned size for edge anchoring within D121's one-DIP tolerance.** Keep the actual origin while moving. Place frames and cards with fitted bounds for display changes and reset. | On Windows at 125%, toggling both Personal cards five times moved the frame 19 DIPs right. A height change was anchoring against the rounded-up width. With `frameBounds` the same sequence returned to its original coordinates. |
| D130 | **Keep mode selection and management in native menus.** One uninterrupted radio group on every card and in the tray. Card actions belong to *Grouping*. *Custom Groups* in the tray lists all definitions with open and assigned counts. The tray and frame share the same Custom controls. | Even a one-window tray can create an empty group. Duplicate or truncated labels get an ordinal in both lists. Commands use stable IDs. Auto keeps D122. |
| D131 | **Main owns the edit.** One sandboxed editor uses window-scoped IPC for text and cancel. Check the sender and main frame. Successful edits and cancellations end the request. Generate UUIDs in main and use the settings validator. | A renderer never picks an account or a group ID. Retrying invalid input is safe. A different target replaces the old editor, isolating delayed messages. |
| D132 | **Revalidate each grouping command against current state.** Check the mode revision, originating window, account and assignment, live frame or saved definition as applicable. Apply a single patch then broadcast. | Creating from a card composes creation and transfer. A rename preserves concurrent position and order updates. Detaching and ungrouping keep windows alive. D128 handles desktop inheritance during reconciliation. |
| D133 | **Free spot searches use only width and height from the input size.** Always use the current candidate's coordinates. | After leaving a tall Auto frame a released card can need recovery on show. Spreading its full old bounds over the candidate could keep testing the same occupied spot forever. Reproduced at 150% and fixed in `window-core.ts`. |
| D134 | **Grid belongs to Custom only.** Keep provider layouts and CLI values linear. Store `columns` with every definition. Accept integers from 1 through `MAX_FOLDERS + MAX_CODEX_HOMES` (40). Default missing or invalid values, including fractions, to 2. | A saved limit survives switches and restarts. Only open members consume columns. Older files need no separate migration or new membership records. |
| D135 | **Share Grid and Grid Columns between the frame and tray.** Grid follows the two layout radios. Only Grid shows the count menu, with 1–8 directly and larger choices in ranges of eight. Validate the previous choice and patch the current definition. | Native menus can show a false check when no radio is selected. Only the range containing the preference uses radios. Other ranges offer normal commands. No new editor or IPC. |
| D136 | **Use the displayed row-major slots for grid drops.** Maximum fitted widths by column and heights by row define top-left-aligned cells. The dragged centre selects each axis independently, splitting gaps halfway (ties left/up), extending boundary cells and clamping a partial row to its last member. | Removing the dragged card before hit testing would change the axes. Moving to the visible target's saved index preserves closed keys and D128 desktop ownership. |
| D137 | **Set grouped size and position together.** Keep D121 and D129. Recognize an exact unchanged native result from the last placement when rounding adds up to two DIPs. A different origin or size invalidates it. Keep a reachable header on oversized reset and shrink. | At native 125% with Size 90%, Windows consistently reported 282 × 235 for 281 × 233 at (23, 41). Reapplying bounds did nothing. Matching that readback avoids repeated writes without widening the normal tolerance. Anchoring to an oversized trailing edge could push the header off the display. |
| D138 | **One transient gesture per overlay window.** `CardMotion` requires a manual start on Windows/macOS. Windows completes on `moved`. macOS and X11 settle after 400 ms. X11 requires motion under the pointer outside known placements. Check current windows, assignments, layout, mode and eligibility at sync and completion. | Both free and grouped cards can join. A fit, late callback, recovery, cancellation or mode change must never manufacture a transfer. Defer fitting until after hit testing. No renderer changes or global hook. |
| D139 | **Contain the final card centre before selecting a Custom slot.** Include left/top, exclude right/bottom. Use the whole visible eligible frame on this desktop. On overlap prefer native Windows frame order, then latest frame activation and finally saved order. | The original frame also competes. Independent cards change stacking while dragging. Electron enumeration cannot identify the top frame. A stale target must cancel instead of becoming open space. |
| D140 | **Separate incoming boundaries from final same-group indices.** Split linear slots by centre, Grid by the full cell’s horizontal centre (vertical with one occupied column). Ties go before. Keep D136 for gaps. Insert before the next visible key or append to the saved list. | Incoming cards have N + 1 choices. One `moveAccount` patch preserves closed keys and both definitions. Include the native position when detaching. Broadcast once and keep D128 desktop propagation. |
| D141 | **Keep a reachable restored or detached origin and a settled frame’s resize anchor.** Remember the fitted rectangle until a move or work-area change. Reopening a member cannot reset a settled frame to provisional sizing. | First fit could pull a straddling free card up six DIPs. A temporary clamp at Size 150% could switch edges, and a provisional reopen could move a frame ten DIPs per cycle. Keep D44, D121, D129, D133 and D137. |
| D142 | **Save five controls on each Custom definition.** Use a fixed accent token, a menu opacity or null for global inheritance, and independent hidden, collapsed and locked flags. Validate each field and the previous menu choice. Compact All and Expand All patch open windows once. | Existing definitions keep their look. Editing a group with closed members preserves the full order. The existing per-window compact flag remains authoritative. |
| D143 | **Separate transient global visibility from persisted group state.** Keep membership, fitted sizes and services alive. Collapse uses a 328 × 40 CSS pixel frame with no slots. Reconcile cards on sync, including first fit and rebuild. Track the collapsed frame’s desktop when cards cannot report it. | Windows loses a hidden window’s desktop. A header can be the only visible window. Reapply desktop placement on show and keep the header in global toggles. A tray Show can recover just that group. |
| D144 | **One hover watch per Custom frame.** Apply effective opacity and the union of both locks to frame and members. Changing opacity holds hover until leave. Auto and free cards retain their own watches. | The header, gaps and cards should fade together. Global unlock cannot clear a group lock. An individually locked card cannot advertise a global shortcut as its way out. |
| D145 | **Reject hidden, collapsed and locked drag endpoints.** Check live and saved state, including in-flight changes. If only a visible blocked frame is hit, return the grouped source to its slot. Keep explicit menu assignments available. | A locked frame was being treated as open desktop and detaching the source. Hidden and off-desktop windows have no footprint. Menu transfers inherit a surviving destination member’s temporary visibility as well as desktops. |
| D146 | **Release cards using their current sizes.** A folded frame has no occupied slots. Project the expanded plan at the current header before releasing its members. Check again on a pending compact or lock resize. If a menu removal leaves a card under its old frame, try a clear row on that display. Keep the original position when clear or when no spot fits. Preserve explicit desktop drops. |
| D147 | **Separate native fit from edge anchoring.** A Windows move can enclose a frame by two DIPs. Correct the size using the previous plan for anchoring. Accept a taller native minimum only for an unchanged collapsed header readback with matching origin and fitted width (D121, D141). |
| D148 | **Replay frame hover after reload.** A stationary pointer emits no transition. Send the active state to the newly loaded page without starting another watcher. |
| D149 | **Reserve the menu numbering prefix.** Number literal names beginning with the generated prefix as well as duplicate or equally truncated labels. IDs continue to identify commands. |
| D150 | **Version 2.4.0** for custom account groups (Phase 15, D125–D149). A backward-compatible feature warrants a minor release. On upgrade, Auto keeps the 2.3.0 provider choices, layouts, order and positions. Switching to Free or Custom preserves the Auto configuration. Downgrading to 2.3.0 loses the new mode and custom definitions when the older app saves settings. |
| D151 | **Check the native order of grouped windows on Windows.** A translucent frame can cover its cards without a focus or membership change. Coalesce frame position messages and group syncs, then move only obscured cards directly above their frame. This preserves focus, other windows above the group and the opacity settings. |
| D152 | **Version 2.4.1** fixes dim cards in Auto and Custom groups on Windows (D151). A patch release restores the intended appearance and keeps 2.4.0 settings and data locations unchanged. |

## Codex notes (observed 2026-11-29, Codex 0.171.0-alpha.13.2, Windows 11)

- **Folder:** `CODEX_HOME`, else `~/.codex`. Sign-in in `auth.json` (key names only): `auth_mode`
  (`chatgpt`), `OPENAI_API_KEY` (null), `tokens.{id_token, access_token, refresh_token,
  oauth_provenance{issuer, client_id}, login_owner_id, account_id}`, `last_refresh`; `auth.lock` and
  `auth.json.lock` next to it. The access token lives 240 h (10 days), the id token 1 h; Codex renews
  after ~8 days (`last_refresh`). A `cli_auth_credentials_store` keyring option exists (not seen here).
- **Who runs it:** on the owner's machine `codex.exe … app-server` runs as a child of the ChatGPT desktop
  app (`ChatGPT.exe`, from `%LOCALAPPDATA%\OpenAI\Codex\bin\<build>\`) and of every VS Code window (from
  the `openai.chatgpt` extension's `bin\windows-x86_64\`). No `codex` on PATH; the Codex app is the MSIX
  `OpenAI.Codex` (its own `app\resources\codex.exe`).
- **App server:** `codex app-server` (marked `[experimental]` in `--help`; documented for integrations),
  newline-delimited JSON-RPC without `"jsonrpc"`. `codex app-server generate-json-schema --out <dir>`
  writes the exact schema of the installed version (331 files) — the reliable reference. Client
  methods include `initialize`, `account/read`, `account/rateLimits/read`, `account/login/start`,
  `account/login/cancel`, `account/logout`, `account/usage/read` (token usage), `account/rateLimitResetCredit/consume`.
  `initialize` answers `userAgent` (`<clientInfo.name>/<version> (<OS>; <arch>) …`), `codexHome`,
  `platformFamily`, `platformOs`; notifications seen right after: `remoteControl/status/changed`
  (`disabled`), later `account/updated` (`reason: workspaceRoutingReady`).
- **`account/read`:** `{ account: { type: chatgpt, email, planType, workspaceName } | { type: apiKey } |
  null, userId, requiresOpenaiAuth, workspaceRouting }`; `refreshToken: true` asks Codex to renew first.
- **`account/rateLimits/read`** (params `excludeResetCreditDetails`, `supportsLunaReserve`):
  `rateLimits` (the `codex` bucket, kept for old clients) and `rateLimitsByLimitId` — per bucket
  `limitId`, `limitName`, `normalModelSlug`, `primary` / `secondary` `{ usedPercent (int), windowDurationMins,
  resetsAt (Unix s) }`, `credits { hasCredits, unlimited, balance (string) }`, `individualLimit
  { limit, used, remainingPercent, resetsAt }`, `spendControlReached`, `planType`,
  `rateLimitReachedType` (`rate_limit_reached`, `workspace_{owner,member}_{credits_depleted,usage_limit_reached}`);
  plus `rateLimitResetCredits { availableCount, credits }`, `ordinaryUsageAllowed`, `accountId`,
  `rateLimitUpsell`. Real sample (Plus): 5-hour 300 min, weekly 10080 min, 1 banked reset —
  `src/main/fixtures/codex-rate-limits-2026-11.json`. Plan types include free, go, plus, pro, prolite,
  promax, team, business variants, enterprise variants, edu variants, sci.
- **Sign-in:** `account/login/start {type: chatgpt}` → `{ type, loginId, authUrl }` in ~0.1 s,
  `authUrl` = `https://auth.openai.com/oauth/authorize?…` (`response_type, client_id, redirect_uri,
  code_challenge, code_challenge_method, state, scope, id_token_add_organizations,
  codex_cli_simplified_flow, originator`); `account/login/completed { loginId, success, error }`.
  Also `chatgptDeviceCode` (user code + verification URL). Codex 0.174 (2026-12-08): the browser
  sign-in's local server listens on port 1455 only (error -32603 "failed to start login server: …
  (os error 10013)" when Windows has reserved it); `{type: chatgptDeviceCode}` → `{ type, loginId,
  verificationUrl: https://auth.openai.com/codex/device, userCode: XXXX-XXXXX }` in ~0.1 s, valid
  15 min; `account/login/cancel {loginId}` → `{status: canceled}`, then `account/login/completed
  {success: false, error: "Login was not completed"}`. Every app-server start runs a plugin sync
  (`git clone … openai/plugins.git` into `<CODEX_HOME>/.tmp/plugins-clone-*`) that outlives Codex
  when its stdin is closed (D113). An empty `CODEX_HOME` answers
  `account: null` and gets Codex's SQLite databases, `installation_id`, `.sandbox`, `skills` on the first run.
- **Workspace routing (read in Codex's source, 2026-12-08, D117):** since about 0.156, `account/read`
  (and Codex's model requests) first ask `GET <chatgpt_base_url>/backend-api/wham/accounts/check`
  which workspace the sign-in's account id belongs to (cached per sign-in, 15 s timeout). A 401 that
  a token refresh can't cure → "workspace routing discovery unauthorized (401)"; any other failure
  (no connection, 403, 432, 451, 5xx) → "workspace routing discovery failed" (-32603); also "…
  timed out", "selected workspace missing from routing discovery", "failed to load workspace
  requirements: …". After a successful sign-in Codex runs the same read before
  `account/login/completed` and turns its error into `{success: false, error}` — the sign-in is
  already in `auth.json` by then and stays. Codex's full system-proxy support (system settings and
  PAC / WPAD per URL) is the experimental feature `respect_system_proxy`, off by default; proxy
  environment variables apply.
- **Session logs:** `sessions/yyyy/mm/dd/rollout-<time>-<id>.jsonl`; first line `session_meta`
  (`account_scoped`, `creator_user_id`, `creator_account_id` = the account id, `originator`,
  `cli_version`, `source`, long `base_instructions`); `event_msg` / `token_count` lines carry
  `rate_limits { limit_id, limit_name, primary / secondary { used_percent (float), window_minutes,
  resets_at }, credits { has_credits, unlimited, balance }, individual_limit, spend_control_reached,
  plan_type, rate_limit_reached_type }`. The owner's 11 logs were all `codex_exec` sessions; the newest
  was a day old while the account's usage had grown since (other surfaces share the allowance).
- **Side effects of a run:** Codex refreshes `models_cache.json` (with an ETag) and writes to its
  SQLite logs, like any start; an `arg0` temp folder in `<CODEX_HOME>/tmp` is removed on a clean exit.

## Usage API notes (observed 2026-09-24)

- `GET https://api.anthropic.com/api/oauth/usage`, headers `Authorization: Bearer <accessToken>`,
  `anthropic-beta: oauth-2025-04-20`. Access tokens last ~8 h (`expiresAt` in the credentials).
- Credentials: `~/.claude/.credentials.json` (Windows/Linux, or `$CLAUDE_CONFIG_DIR`) →
  `claudeAiOauth.{accessToken, refreshToken, expiresAt, refreshTokenExpiresAt, scopes[],
  subscriptionType, rateLimitTier}`; on macOS the Keychain item `Claude Code-credentials`, or
  `Claude Code-credentials-<first 8 hex of sha256(CLAUDE_CONFIG_DIR)>` when that is set (Claude
  Code 2.1.283). The account file is `~/.claude.json`, or `$CLAUDE_CONFIG_DIR/.claude.json`.
- Seen in Claude Code 2.1.283's code (not investigated further): a Windows Credential Manager
  store, switched on by `CLAUDE_CODE_FORCE_WINDOWS_CREDMAN=1` or a switch read from `.claude.json`.
  If Claude Code ever keeps the sign-in there instead of the file, the overlay would say "not
  signed in" — watch for it.
- Useful response parts: `limits[]` (`kind`, `group`, `percent`, `severity`, `resets_at`,
  `scope.model.display_name`, `is_active`), `seven_day_breakdown.rows[]`, `spend`, legacy
  `five_hour` / `seven_day` / `extra_usage`. Real sample: `src/main/fixtures/usage-2026-09.json`.
- `percent` / `utilization` are 0–100 (not 0–1). `resets_at` is ISO-8601 UTC. Session `resets_at`
  may be null when no session is active.

## Claude Code CLI notes (observed 2026-09-28, Claude Code 2.1.283)

- `claude auth login [--claudeai | --console] [--email <e-mail>] [--sso]` — the same OAuth flow as
  `/login`, in the browser; honours `CLAUDE_CONFIG_DIR`.
- `claude -p "/usage"`: the non-interactive `/usage` is a `local` command with `isEnabled =
  !isInteractive()`; non-interactive = `-p` / `--print` / `--init-only` / `--sdk-url` / stdout not a
  TTY. Unknown slash commands fall back to the model in `-p` (behind a feature flag, on by default);
  built-in names get "/x isn't available in this environment" — unless `/<name>` exists as a file at
  the drive root, then the text goes on as a prompt.
- `/usage` output, signed in: "You are currently using your subscription to power your Claude Code
  usage", then "Current session: 34% used · resets Sep 28, 6:50pm (Asia/Tehran)", one line per weekly
  limit, then "What's contributing to your limits usage?" (local session statistics). Without a usable
  subscription sign-in: only the cost block — "Total cost: $0.0000", "Total duration (API): 0s", …,
  "Usage: 0 input, 0 output, 0 cache read, 0 cache write".
- A sign-in that can't be renewed (refresh refused): Claude Code writes empty `accessToken` and
  `refreshToken` into `.credentials.json` (the other keys stay).
- `--no-session-persistence` writes no session file; the working folder still gets an empty
  `projects/<folder key>/memory` in the config folder. `--bare` can't be used for renewal (it never
  reads OAuth).
- Seen in `--help`: `--strict-mcp-config`, `--settings <file-or-json>`, `--setting-sources`,
  `--disable-slash-commands`, `--max-budget-usd`.
- **Read in 2.1.332's code (2026-12-05, D111):** the non-interactive `/usage` prints "You are
  currently using your subscription…" (or "…your overages…") whenever Claude Code has a subscription
  sign-in, then the usage lines only if its usage request answered — the first line alone means the
  request failed (offline, refused, rate-limited); the cost block only without a subscription
  sign-in. Before it, a notice when the refresh token ends within ~10 days (`refreshTokenExpiresAt`):
  "Warning: this sign-in ends between A and B (in N days at the earliest)… Run claude auth login
  before then…", "…can end at any time from now until B…", or "…may have ended between A and B…".
  Claude Code treats as a sign-in error every 401 and a 403 only when the body contains "OAuth token
  has been revoked" (also "OAuth authentication is currently not allowed for this organization").
- **Read in 2.1.339's strings (2026-12-08, D113):** `claude auth login` needs no fixed local port
  to finish. Its sign-in has a manual redirect (`https://platform.claude.com/oauth/code/callback`,
  "Paste code here if prompted >"), and when its local callback server can't start ("Failed to
  start OAuth callback server") it says "The browser can't return the sign-in to Claude Code
  automatically. After you sign in, paste the code shown. Paste code here >" — in the visible
  terminal the app opens (D66). So a port Windows reserved doesn't block the Claude sign-in, and
  the app needs no fallback of its own there (unlike Codex's fixed port 1455).

## Claude Desktop notes (observed 2026-09-24, Claude Desktop 2.110.1, MSIX install)

- Data folder (MSIX): `%LOCALAPPDATA%\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Roaming\Claude`
  (Squirrel installs: `%APPDATA%\Claude`; macOS: `~/Library/Application Support/Claude`).
- It ships its own Claude Code (`claude-code\<version>\claude.exe`) for the Code tab and hands it
  the token in memory (`CLAUDE_CODE_OAUTH_TOKEN`); it only *reads* `~/.claude/.credentials.json`
  (to copy it into its sessions) and never writes it. So Desktop alone gives the overlay nothing.
- It calls the same `api/oauth/usage` endpoint and stores samples every ~15 min (30 days) in
  `plan-usage-history.json`: `{ version: 2, samples: [{ t, org, u: { fh, sd, so, oa, cw, xu, … } }] }`
  (`fh` = five_hour, `sd` = seven_day, …). No reset times. Planned as a source in Phase 3.
- Its own sign-in lives encrypted in `config.json` (`oauth:tokenCache`, `oauth:tokenCacheV2`) — off
  limits (D26). A `planUsageLastTrayOpenAt` key suggests Desktop shows plan usage in its own tray.
- Re-checked 2026-09-25 in Desktop's code (Appx 2.7032.0.0, `app.asar` → `.vite/build`): it fetches
  `{mainWindowUrl}/api/organizations/{org}/usage` with `net.fetch` in its default session (its
  claude.ai cookies), every 15 min (5 min after tray use), adds `?skip_spend=1` except about once
  an hour, and skips polls while the computer is idle ≥ 10 min or locked. The whole feature is
  behind a server-side flag, and a second flag can pause polling when its tray menu wasn't opened
  recently. It appends at most one sample per 270 s per org and keeps 30 days; full key map:
  `fh`, `sd`, `so`, `oa`, `cw`, `om`, `op`, `sn` + `xu` (extra-usage utilization). The file is
  written atomically (temp + rename). Org = `lastActiveOrg` cookie (fallback `/api/bootstrap` →
  `account.memberships[].organization.uuid`).

## claude.ai web API notes (observed 2026-09-25; not used — D28)

Kept for the record in case Anthropic ever offers an official way.

- `GET https://claude.ai/api/organizations/{orgUuid}/usage[?skip_spend=1]` returns the same shape
  as `/api/oauth/usage` (legacy `five_hour`/`seven_day*` + `extra_usage` + `limits[]`, per
  Desktop's schema). Auth = the `sessionKey` cookie. Org list: `GET /api/organizations`.
- Signed out / invalid session: **403** JSON `permission_error`, `error_code:
  "account_session_invalid"` (not 401). `/api/bootstrap` answers 200 `{"account": null, …}`.
- Cloudflare: through the VPN used here, requests without cookies sometimes got **403 HTML "Just a
  moment…" + `cf-mitigated: challenge`**; after one page load set `__cf_bm`, API calls passed. A
  hidden window never solved the challenge on the login page (30 s); a visible one did.

## Known issues / limitations

- **Sign-in expiry:** if Claude Code isn't used for ~8 h its token expires. Since Phase 8 the overlay
  lets Claude Code renew it in the background (D67); until then, or when that is off or fails, it
  shows *Sign in again* with a **Sign in** button (with the last data, D106) — unless Claude Desktop
  runs: then Auto shows Desktop's samples (≤ 20 min old, no reset times, no weekly split, no plan
  name). Menu → **Open Claude Code** starts Claude Code, which renews the token itself (D34). Not yet
  verified with a really expired token: the background renewal (the owner's test with Revaal) and
  whether a new VS Code tab renews it without a message. On macOS the token lives in the Keychain,
  so the file watch doesn't fire there and recovery takes up to 60 s (after a background renewal the
  overlay looks again at once).
- **403 without a reason (D111):** the bodies of the 403s the owner's VPN reconnects caused were never
  logged, so "not about the token" rests on Claude Code's own rule (only "OAuth token has been
  revoked" & co. are sign-in errors), not on a seen body. Since D111 the log shows each refusal's
  `error.type: message` or page title — check it the next time one shows. A token Anthropic refuses
  with a body the rule doesn't know is shown as *Can't reach Anthropic* (retried with back-off) rather
  than *Sign in again*. Claude Code's "Warning: this sign-in ends between …" notice says when an
  account must sign in again (on the owner's computer: one account by 2026-12-07); the overlay doesn't
  show it yet (BACKLOG idea).
- **Claude Desktop source limits:** Desktop only samples while it runs, the computer isn't idle or
  locked, and a server-side flag allows it; Anthropic can change or remove the file at any time.
  macOS and Linux paths untested.
- **Anthropic's credential-use rule and D2:** the same docs section that rules out a claude.ai
  sign-in (D28) says subscription OAuth is meant for Claude Code and Anthropic's own apps. Reading
  Claude Code's token for a read-only usage request neither offers a login nor stores the token,
  but it is a grey zone of that rule. The owner was told on 2026-09-25; D2 is unchanged.
- Only tested on Windows 11 so far; macOS (Keychain prompt → "Always Allow") and Linux (tray on
  GNOME needs the AppIndicator extension; Wayland may ignore always-on-top/positioning) untested.
  The macOS/Linux packages and their launch-at-login code are only built by CI, never run.
  The macOS login-item mapping (`status: requires-approval` → "switched off") is an assumption.
- Builds are unsigned: SmartScreen warns on Windows; macOS isn't notarized (Open Anyway / `xattr`).
- Sign-in source: the `claude` CLI and the Claude Code VS Code extension (which bundles its own
  Claude Code binary) both write `~/.claude/.credentials.json` / the Keychain item, so either works.
  The Claude desktop app alone gives no sign-in, only its usage history (Phase 3). A
  `CLAUDE_CONFIG_DIR` set only in the extension's settings is not picked up by itself; add that
  folder in menu → *Claude Code account* (Phase 6).
- Screenshot mode (`--screenshot`) captures 1.5 s after the first show: with real data over a slow
  VPN the card may still be loading. Mock scenarios are unaffected.
- v0.1.0 was published (prerelease) as *Claude Usage Overlay*. On Windows, 0.2.0 installs next to
  it instead of replacing it; the README tells 0.1.0 users to uninstall it first.
- Uninstalling keeps `%APPDATA%\Claude Usage` (settings incl. `launchAtLogin`), so a
  reinstall turns launch at login back on at its first start.
- The installed app and the portable exe share settings and the login item name: the copy that
  started last owns the login item; uninstalling the installed app also removes a portable copy's
  login item.
- `npm start` exits at once while the installed app runs (same userData ⇒ single-instance lock).
- The portable exe unpacks ~265 MB to `%TEMP%` on every start (slower start); if it is killed
  instead of quit, that folder stays behind.
- The AppImage needs FUSE 2 and, on Ubuntu 24.04+, possibly `--no-sandbox` (documented in README).
- `is_active` from the API is parsed but not shown (meaning unclear).
- Opacity, size, theme, notifications and refresh interval are only adjustable from the menu (no
  settings window); the shortcut keys only in `settings.json` (`toggleShortcut`, `lockShortcut`).
- **Opaque on hover (D57):** verified on Windows 11 only (mock run, cursor moved by a script,
  brightness sampled every ~50 ms). On Wayland an app can't read the cursor position outside its
  own windows, so the hover may not be seen there; macOS and Linux untested. A locked overlay stays
  at its opacity (by design). The overlay is a rectangle for the check, so its rounded corners count
  as "on it".
- **Phase 4, platform caveats (only Windows 11 tested):**
  - *Notifications:* on Windows they show under the app's name only when a Start-menu shortcut
    carries the AppUserModelId (the installer creates it). In dev they worked on this machine
    because an installed build had left that shortcut; without it they may not appear or say
    "Electron". Focus Assist / Do not disturb hides them — *Send a test notification* checks that.
    macOS asks for permission on the first one (untested with the ad-hoc signed build); Linux
    needs a notification daemon (libnotify / D-Bus).
  - *Lock:* `forward: true` is ignored on Linux (clicks still pass through on X11); Wayland
    untested. While locked, the banner's *Open Claude Code* button can't be clicked either — use
    the menu item.
  - *Shortcuts:* Wayland has no global shortcuts unless Electron uses the GlobalShortcuts portal
    (not enabled). On keyboard layouts where AltGr = Ctrl+Alt (Polish, German, …) `Ctrl+Alt+U`
    may swallow an AltGr character — change or disable it. macOS `⌘⌥U` is Safari's "Show Page
    Source" while the app runs. The menu shows Electron's modifier order ("Alt+Ctrl+U").
  - *Size:* after many size changes the right edge can drift by 1–4 px (DIP ↔ pixel rounding at
    125 % display scaling). Chromium also keeps the zoom in `userData/Preferences`; harmless, the
    setting is re-applied on start.
  - *Forecast:* needs ≥ 15 min of data in the current window (the history survives restarts);
    none with Claude Desktop data. The compact pill and tray tooltip don't show it.
- **Account indicator (D41):** after a `/login` to another account, the previous account's numbers
  (labelled as such) stay until the next poll. Claude Desktop samples of an org other than Claude
  Code's show "Claude Desktop's account" on the card and nothing in the compact pill (its
  sign-in isn't read, D26) — since D51 only in *Claude Desktop only* mode or when Claude Code's
  account is unknown. A `CLAUDE_CONFIG_DIR` set only in the VS Code extension's settings has to be
  added as a folder (Phase 6). Not in the tray tooltip. macOS/Linux untested (same file and keys as
  on Windows per Claude Code).
- **Several accounts (Phase 6):**
  - Claude Desktop matches an account only by org (D51): two members of one Team org can't be told
    apart, so Desktop's numbers could be the other member's in Auto.
  - macOS: the Keychain name hashes the folder string exactly as Claude Code got it — a folder
    picked in the dialog matches when `CLAUDE_CONFIG_DIR` held the same absolute path without a
    trailing slash; otherwise only `.credentials.json` (if any) is found. The `.command` launch
    script (D53) is untested; so is the Linux terminal route with the folder.
  - *Open Claude Code* for an added folder opens a terminal, not that account's own VS Code (its
    `--user-data-dir` isn't known to the overlay). Windows: environment passing through `start`
    checked; the real click (Claude Code renewing Revaal's expired token) is the owner's test.
  - Menu labels show folders as typed; on Windows an `&` in a folder name may show as an underlined
    mnemonic.
  - Mock runs reset the account folders to what the scenario needs (only `other-account` has one).
- **A window per account (Phase 7):**
  - Every open window polls its own account: three windows are three requests per interval (to
    three tokens). Not tested with more than two accounts, nor on macOS / Linux (tray checkboxes,
    several always-on-top windows, Wayland placement).
  - The look settings (size, opacity, theme, always on top, lock) are shared by all windows.
  - Mock runs reset their windows to the scenario on every start (only `several-accounts` has two).
  - With *Show account* off, two windows can only be told apart by their numbers (by design: no
    e-mail while screen sharing).
  - Settings written by this version have no `position` / `compact` / `claudeCodeDir` any more:
    going back to 1.2 or older starts that version at the default corner, expanded, on the default
    account.
  - The native menu clicked with a real mouse, the × clicked with a real mouse and a notification
    naming the account weren't seen on screen here (driven through the inspector instead; see the
    session log).
- **Sign in through Claude Code (Phase 8):**
  - Not run here: a real `claude auth login` through the browser (it would have opened the owner's
    browser), *Install Claude Code* on a machine without it, *Add account (sign in)…* end to end, and
    the renewal of a really expired token — the owner's manual tests in
    `archive/phases/phase-8-sign-in.md`.
    The mechanisms were checked separately (terminal launch with a harmless script, hidden `/usage`
    on an empty folder, the valid default account and a fake expired folder, the real app on that
    folder).
  - Output checks depend on Claude Code's English wording ("Current session", "Total cost:"): if a
    later Claude Code words it differently, renewal stops for that version (safe, but no renewal)
    until the app is updated. Versions older than 2.1.283 aren't renewed at all.
  - The free-plan case ("No Claude Code on this plan") is a guess from `subscriptionType: "free"`;
    how Claude Code treats a free account wasn't tried.
  - Each renewal leaves an empty `projects/<…claude-code-runs>/memory` folder in the account's
    config; Claude Code may also list that working folder in its `.claude.json` projects.
  - macOS / Linux untested: the `.command` / `.sh` scripts, the Linux terminals (xfce4-terminal's
    `-e` takes one string, fine for a script path without spaces), no "window closed" signal (a new
    account's empty folder waits up to 15 min), and a Keychain prompt may come back after Claude
    Code rewrote its item.
  - *Add account (sign in)…* on Windows checks the new folder 3 s after its window closes; a window
    closed while Claude Code is still storing the sign-in could lose the folder before the sign-in
    arrives (it is only removed while it holds none) — not seen.
  - With the overlay locked (click-through) the banner buttons can't be clicked; use the menu items.
  - Windows: after *Install Claude Code*, `claude` may not be found in a new cmd — Anthropic's
    installer puts it in `%USERPROFILE%\.local\bin` and (per Claude Code's own setup check) doesn't
    add that folder to PATH; the owner saw it on a fresh computer (2026-09-28), cause not yet
    confirmed there. The overlay finds it without PATH; README → Troubleshooting says how to add it.
  - Claude Code found only in Cursor / Windsurf / VSCodium (D72): *Open Claude Code* opens a terminal
    with that binary, not the editor. Untested (no such editor here).
- **No margin around the card (D42):** no drop shadow any more; over a background of the card's
  own colour only the 1 px border separates them. The first start after this change keeps the
  saved window position, so the card shows up 16 px further left and 12 px higher (× Size) than
  before — drag it once. The stretch over rounding slack happens after the window resize; if a
  resize event were ever missed, a ≤ 2 px strip could show until the next render (≤ 30 s).
  Verified with renders on Windows 11 (all 34 mock images and the README images have 0 px empty
  on every side); a real mouse drag to the top edge still has to be tried by hand (a synthesized
  drag wasn't reliable). On macOS a window can't go above the menu bar anyway; macOS/Linux untested.
- **Dragging across monitors (D44):** Windows itself moves a dropped window down when its top edge
  is on no display — e.g. dropped high on a monitor whose top is lower than its neighbour's (the
  owner's monitor 4 starts 159 px lower than monitor 3). The overlay then lands with its top at
  that monitor's top edge, below the cursor's drop point; a top edge still partly on another
  display is left alone. This is the OS keeping the window reachable, not the app. Only Windows
  needs the drag guard: on macOS `moved` is an alias of `move` (the flag lasts one step), Linux
  sends neither event; both untested. After a drop across displays with different scale factors
  the overlay can shift by 1–2 px (DIP rounding, as with Size).
- **Updates (Phase 5):**
  - Tested on Windows 11 only, with local builds and a local update server (same NSIS code path).
    The GitHub side (`releases/latest`, `latest.yml` download) is first exercised by the owner's
    1.0.0 → 1.1.0 update (the first release after 1.0.0; D55). macOS (notify only) and Linux
    (AppImage swap, deb notify) untested.
  - 0.2.0 and older have no updater: 1.0.0 has to be installed by hand once. v0.2.0 on GitHub is a
    pre-release without `latest.yml` — invisible to the updater, harmless.
  - The dot beside the menu item is a `MenuItem.icon` (16 px PNG, 1× and 2×): the menu built
    without errors in a mock run, but it wasn't seen in a real popup here — the owner checks it.
    macOS and Linux menus/tray with the dot untested.
  - A Windows shutdown may end the app without a normal quit, so a downloaded update can wait until
    the user quits or clicks *Restart to update* (the "ready" notification says so). Installing on
    quit doesn't start the app again; *Restart to update* does.
  - Builds are unsigned, so the Windows updater can't check a publisher signature — the update is
    trusted because it comes over HTTPS from the repo's releases and matches the sha512 in
    `latest.yml`. Whoever controls the GitHub account can ship an update to every installed copy:
    keep 2FA on.
  - Linux AppImage: the new file gets the new version in its name and the old one is deleted; a
    desktop shortcut made by hand to the old file breaks (launch at login is rewritten, D48).
- **Blank overlay (D60):** the mechanism was reproduced (Chromium's occlusion tracker hides the
  page of a covered window and stops its frames) and switched off; the exact missed "uncovered"
  event after the Snipping Tool wasn't caught in the act. If the overlay ever vanishes again:
  menu → *Restart Claude Usage*, then look at `claude-usage.log` — it now records show/hide,
  lock/unlock, display changes, process deaths and the watchdog's steps. Verified on a mock:
  tracker off → 62 frames/s while fully covered; `--keep-occlusion` → hidden page detected after
  5 s and the window rebuilt. The restart step of the watchdog, `app.relaunch` for the portable
  exe / AppImage (`PORTABLE_EXECUTABLE_FILE` / `APPIMAGE`) and *Restart Claude Usage* in a packaged
  build weren't exercised. macOS / Linux: no tracker, watchdog off.
- **Always on top (D61):** versions up to 1.2.0 lose it on Windows whenever the taskbar isn't
  topmost; an installed 1.2.0 keeps that bug until it updates to 1.3.0 (toggling
  *Always on top* or hide/show doesn't help there). Since D61 the overlay is also above the
  taskbar, so parked over the taskbar it covers it (clicking the taskbar brings the taskbar up,
  like any other topmost window). Why the owner's primary taskbar wasn't topmost is unknown. Another
  topmost window (e.g. Task Manager with *Always on top*) can still cover the overlay when it is
  clicked — Windows orders topmost windows by who came up last. Verified on Windows 11 only (mock
  run: topmost after start and after activation while the taskbar wasn't topmost); macOS and Linux
  unchanged and untested.
- **Website (Phase 9):** not live until the owner sets *Settings → Pages → Source: GitHub Actions*
  and pushes (or runs *Website* by hand); `configure-pages` fails before that. Checked only in
  Electron's Chromium (`npm run site:shot`, 1280 / 1024 / 390 px, dark / light) — Safari and Firefox
  untested. The images are PNGs (~2.5 MB in all, lazy-loaded below the hero); WebP would be about a
  third, not done. Every `site:images` run adds new PNGs to the repository's history.
- **Virtual desktops (Phase 10):**
  - While the overlay is on one desktop it has a taskbar button there and shows in Alt+Tab and Task
    View on that desktop (Windows ties a window to a desktop through its button; by design).
  - "Take me to the overlay" depends on Windows' foreground rules: with an injected shortcut it
    switched 2 of 3 times; right after the user clicked in another app Windows refused (then nothing
    changes). A real tray click and the physical shortcut are the owner's manual test; the log says
    what happened each time.
  - Not seen here: a real Task View drag and removing a desktop (the same adoption covers both; tested
    with an in-process move), Explorer restarting, clicking the active overlay's taskbar button,
    the tray menu refresh on `mouse-move`, a renamed desktop in the real menu (unit-tested), Windows
    10 (`SessionInfo` fallback, renamed desktops, GUIDs after sign-out), the first show after start
    (uncloaked for < 1 ms before the move; not measured).
  - macOS / Linux untested. macOS can't tell a window on another Space, so the shortcut there may
    hide an overlay the user can't see; after a restart it opens on the active Space. Linux X11 now
    puts the overlay on all workspaces by default.
  - koffi is loaded at startup on Windows (the tray menu needs the list), ~10 ms. The dmg /
    AppImage / deb with koffi build in CI (1.5.0) but haven't run on a real Mac or Linux machine
    (koffi isn't loaded there, D82).
  - Mock runs keep a chosen desktop in `mock-data/settings.json`: a mock window can open on another
    desktop.
- **Several desktops per window (Phase 11):**
  - A window on several desktops shows up on the next one of them 20–35 ms after Windows reports the
    switch, i.e. during the switch animation but not sliding in with it (only on the desktop it
    already is on does it slide in). By design: Windows has no "some desktops".
  - The registry watch keeps one libuv worker thread waiting while a window has several desktops.
  - Not seen here: the picker opened from the tray (placement unit-tested), a restart with a set, a
    real Task View drag or removed desktop with a set (the rule is unit-tested), Windows 10, macOS /
    Linux (radio items only).
- **ChatGPT through Codex (Phase 12):**
  - Each poll of a ChatGPT window starts the user's Codex for 2–3 s (~26 MB while it runs); Codex
    then makes its own requests (account, limits, sometimes its models list). At the default 3 min
    that is the same rate as Claude's polls.
  - The app server is `[experimental]` in Codex's `--help` although OpenAI documents it for
    integrations; a Codex update may change it. Parsing is tolerant, an old or changed method makes
    *Auto* fall back to Codex's logs, and Codex's error text is shown as it is.
  - Codex's session logs only know what Codex wrote on this computer: usage in ChatGPT itself (Work,
    Excel, agents) or on another computer moves the numbers without a new record. Seen: the owner's
    newest log was a day old while the account's usage had grown. *Auto* therefore uses them only
    when ≤ 20 min old; *Codex session logs only* says "as of …".
  - A Codex sign-in kept in the OS keyring (`cli_auth_credentials_store`) leaves no `auth.json`: the
    file watch can't see a sign-in or sign-out there, the next poll (≤ 60 s while not signed in) does.
  - Not verified with real data: a sign-in completed in the browser (the page starts and cancels), a
    second ChatGPT account, an API-key sign-in, workspace notices, credits, spend control, a
    per-model bucket (only in mock data and the schema), npm's Codex layout on any OS (unit-tested),
    the Codex app on macOS, Linux.
  - Codex isn't searched in other places (Scoop, a custom npm prefix outside PATH, a portable copy):
    it is found when it is on PATH.
  - Sign-in with a one-time code (D113): the start, the code, the cancel and the folder's removal were
    run against the real Codex 0.174 (scratch folder); entering a code on OpenAI's page to the end is
    the owner's test. The code's dialog has no parent window (like the app's other dialogs), so it
    may open behind an overlay that covers its spot. A ChatGPT workspace can forbid device-code
    sign-in. Seen with 2.1.2 (2026-12-08): after signing in, OpenAI's page said "Please contact your
    workspace admin to enable device code authentication". Codex never learns of it and keeps
    waiting, so the app gave up after 15 min ("timed out") without a message, and removed the new
    folder. For such an account only the browser sign-in works, so port 1455 has to be freed —
    D115 offers that in the app.
  - Freeing port 1455 (D115) was run for real once on the owner's machine (2026-12-08, the owner's
    request, Windows' prompt answered): 1455 `reserved` → `free` in 4.1 s; afterwards the excluded
    list held only `1455-1455 *` and `50000-50059 *` (winnat's ranges come back when Hyper-V / WSL
    need them, around 1455), winnat running. On a machine where another component (HNS / Docker)
    holds the range, the app says the port is still closed and shows the manual fix (dynamic range +
    restart) — not seen yet. The in-app dialog flow itself is the owner's test in 2.1.3. Windows' reserved port ranges stay the user's to fix
    (README troubleshooting: the default dynamic port range).
  - "workspace routing discovery failed" (D117): seen on the owner's second computer with a fresh
    2.2.0 (2026-12-08) — every sign-in, and every poll of the folders added by hand. The cause lies
    between that computer's Codex and `chatgpt.com` (Codex's own GitHub has many open reports: a
    VPN or proxy only the browser uses, HTTPS-inspecting antivirus, HTTP 432 / 451 from OpenAI, some
    gone by themselves after hours); the app can only keep the sign-in and say so. Codex's
    experimental `[features] respect_system_proxy = true` (in the account folder's `config.toml`)
    and `HTTPS_PROXY` (passed on to Codex) are the user's levers. Up to 2.2.0 each failed sign-in left
    a signed-in `~/.codex-account-N` behind that the app didn't use; those stay on disk until the
    user adds or deletes them.

- **One tray icon and the tray card (D108, D109):**
  - The owner tried it on Windows (2026-12-05): the card opens and is right, and it scrolls with the
    mouse on it (D109). The wheel needs Windows' *Scroll inactive windows when I hover over them*
    (on by default; the window never takes the focus) — without it only the scrollbar can be dragged.
    The limits on small screens are unit-tested, not seen on a real small display.
  - Windows 11 may put the icon into the overflow (^) at first; the card works there too (above the
    icon in the flyout).
  - Windows / macOS: no native tooltip any more, so screen readers get no name for the tray icon.
  - A long e-mail is cut with "…" in the card (the limits' columns decide its width).
  - macOS (the card under the menu bar, `focusable: false` / `showInactive`) and Linux (tooltip text;
    many desktops don't show tray tooltips; GNOME needs the AppIndicator extension) untested.
- **No default account (D104):**
  - Users updating from 1.9.0 or older lose the account of Claude Code's / Codex's own folder: their
    first window comes up without an account and they sign in once more (README troubleshooting says
    so). Added folders keep working unchanged.
  - Claude Desktop alone shows nothing any more: its samples fill gaps only for a signed-in Claude
    Code account of the same org. *Source → Claude Desktop only* on a window without an account
    shows the sign-in banner.
  - *Remove folder* never deletes the folder on disk (it may be used elsewhere, e.g. by a VS Code
    profile); a folder made by *Add account (sign in)…* stays in the home folder after removal.
  - Not tested in the real app yet (owner's manual tests): a fresh start, the migration of real 1.9.0
    settings, both sign-in buttons through to the browser and the account landing in the same
    window, removing the last account, the *This is Claude Code's own folder* dialog. Mock
    screenshots and unit tests only (session 45).
- **Groups (Phase 14):**
  - While a card is dragged inside its group the other cards stay put; they move when it is dropped.
  - macOS and Linux don't report the end of a drag: a dragged card snaps into its slot 400 ms after
    it last moved (a pause in mid-drag snaps it too). Not tested there.
  - Cards of different widths (a compact pill in a stacked group of expanded cards) are aligned
    left; cards of different heights side by side are aligned at the top.
  - With Opacity below 100 % the frame's background shows through the cards, so a grouped card
    looks a little darker than a free one.
  - On Windows through 2.4.0, a clear group header with dim cards even at 100% can mean
    the frame is in front. Hide and show the overlay from the tray to restore the order.
    Version 2.4.1 restores the order automatically in Auto and Custom (D151).
  - Since 15.2 a desktop change adopted from any grouped account propagates to its peers (D128).
    Real Task View movement with groups still needs a Windows test.
  - Linear groups never wrap. Stacked windows that are together higher than the display (three
    expanded cards on a 1080-pixel-high one), or side by side wider than it, reach past its edge —
    the other layout, compact windows or *Off* are the ways out. Since groups are the default
    (D122) an update can start like that. Custom now offers explicit Grid columns.
  - An update from a version without groups packs several windows of one company at its first
    start: their free positions are overwritten (D122).
  - Owner's manual tests still open: dragging a card inside its group with the real mouse, a restart
    with a saved group, the first start of the default on real settings, virtual desktops with a
    group. The owner grouped the real ChatGPT windows on 2026-12-23 (side by side, then stacked;
    nothing in the log but the two choices). Otherwise mock runs driven through the inspector,
    screenshots and unit tests only (sessions 59, 60).
- **Custom account groups (Phase 15)** — Custom fixtures reset on launch. Use a separate settings file
  and skip reseeding to test persistence. Group view commands apply to open cards. Closing a window
  still removes its window settings. Membership and the group’s own preferences survive. Real pointer drags,
  physical monitor removal, native virtual desktop changes, macOS, X11 and Wayland remain manual
  checks. A fully occupied display may leave a released card overlapping a neighbour.
  Large grids can exceed the work area. Use tray reset and adjust columns, card compactness,
  Size or display. On macOS and X11 a 400 ms pause may end a drag early. Frame stacking
  outside Windows is approximate. Use menu moves on Wayland or restricted desktops.

## Session log

Older entries are archived by month (D88): Sessions 1–36 (2026-09-24 – 2026-09-30, Phases 1–11,
releases up to 1.6.0) in [`archive/session-log-2026-09.md`](archive/session-log-2026-09.md). New
entries go below and keep numbering on.

### 2026-11-29 — Session 37: finished phases and the old session log moved to `docs/archive/`

- The owner asked to move everything finished in `docs/` into a new archive folder. All eleven
  phases are ✅ Done, so their plans went to `docs/archive/phases/` with `git mv` (history kept);
  `docs/phases/` keeps only `_TEMPLATE.md`. Sessions 1–36 of this log went unchanged to
  `docs/archive/session-log-2026-09.md` (PROGRESS.md: 1,270 → ~550 lines). Decisions, notes,
  known issues, the status table and BACKLOG's ideas stayed — they are still current (D88).
- Links and paths followed: PROGRESS status table, BACKLOG phase table, phase 4's link to
  PROGRESS, CLAUDE.md (Start, Finish, the `docs/` tree), `_TEMPLATE.md` (done = move the file), the
  `/release` skill (`git add` of the archived phase file), `scripts/release-check.mjs` (also scans
  `docs/archive/phases/` for "not released yet"). The entries in the archived log keep their old
  paths on purpose; its header says where the plans are now.
- Electron book: the docs chapter's file table has the archive, the paths to the phase plans point
  to `docs/archive/phases/`, changelog entry. `npm run check` passed.

### 2026-11-29 — Session 38: Phase 12 — ChatGPT limits through the user's own Codex

- The owner asked to add ChatGPT: a ChatGPT account added by the user, with its own numbers — "Codex
  looks like the same thing" — and to do it the best way. Planned and built in one session; the plan
  file was written at the end, straight into `docs/archive/phases/` (D88).
- Research: OpenAI's help article (one allowance for Codex, ChatGPT Work, Excel, Workspace Agents;
  `chatgpt.com/codex/settings/usage`; banked resets), the community's use of `wham/usage` (rejected,
  D89), and the owner's machine: the Codex app and the VS Code extension, both running `codex
  app-server`; key names of `auth.json` and token lifetimes; the session logs' `rate_limits` records.
  The exact protocol came from `codex app-server generate-json-schema` of the installed Codex (the
  docs pages didn't load). Three read-only probes of the app server on the owner's default account
  (shape and numbers only, the e-mail masked; `auth.json` checked unchanged), one check that the
  log's, the token's and the server's account ids are the same (true/false only).
- Built: `codex-accounts.ts`, `codex-app-server.ts`, `codex-usage.ts`, `codex-source.ts` (all pure);
  account keys, settings, overlay, main, menu, tray labels, notifications, renderer and styles
  (`--brand-rgb`, `.provider-codex`), mock scenarios `chatgpt`, `claude-and-chatgpt`,
  `chatgpt-sign-in`, `chatgpt-no-codex`, `chatgpt-logs`; fixtures from the real answers; 43 new
  tests, `npm run check` 238 / 238 (D89–D95).
- Verified for real: the bundled modules against the owner's Codex (found in 6 ms, read in 2.3 s,
  logs in 21 ms with a matching account); the built app with real sources in a scratch user-data
  folder (entry script setting `userData` before loading `dist/main/main.js`, so the installed app's
  settings and single-instance lock were never touched; only a ChatGPT window, so no Claude request
  or hidden Claude Code run): "ok via Codex", the card with the real Plus limits, captured through
  `--remote-debugging-port`; test process tree killed by PID; the four `app-server` processes left
  were the owner's ChatGPT app and VS Code windows. An empty scratch `CODEX_HOME`: "not signed in",
  Codex's sign-in page started and cancelled (no browser opened).
- Screenshots of every ChatGPT state (dark, light, pill, two windows) reviewed; the pill's per-model
  label shortened to the model's last word and the pill's account line got "ChatGPT ·" after the
  first review. Claude's card is unchanged (the three Claude README renders and the site's Claude
  renders were left as they are; only clock times would differ).
- README: intro, a feature bullet, *ChatGPT limits through Codex* (with `docs/images/overlay-chatgpt.png`,
  new in `README_IMAGES`), requirements, troubleshooting, mock list, "not affiliated with Anthropic or
  OpenAI". Website: description, hero line, trust list ("No login of its own"), a *ChatGPT limits too*
  tile (the two sign-in tiles merged to keep four full rows), two gallery figures
  (`card-chatgpt.png`, `pill-claude-chatgpt*.png`), privacy text and diagram (Codex box, a third leg
  "asked by your Codex → chatgpt.com"; stacked on phones), *What you need*, two FAQ answers; captured
  at 1280 / 1024 / 390 px. Social preview: lines 3–4 name ChatGPT and Codex — **the owner uploads it
  again** (Settings → General → Social preview). CLAUDE.md: summary, architecture, data flow, hard rule
  9, mock scenarios.
- Electron book: a chapter on child processes and JSON-RPC over stdio (Phase 12), changelog, phase list.
- Built as 1.7.0 in session 39 (D96); released as 1.7.1 in session 40 (D98).

### 2026-11-29 — Session 39: release 1.7.0

- The owner asked to commit, push and release Phase 12 so installed copies can update. The Phase 12
  work was committed first (`cec9a6f feat: show ChatGPT plan limits through the user's own Codex`,
  staged by name; two other sessions in this repo were idle), then the `/release` skill ran.
- `npm run release:check -- pre`: all checks passed; suggested 1.7.0 (minor; one `feat` since
  v1.6.0); `settings.ts` changed → the notes say what going back to 1.6.0 loses. `npm run check`
  238 / 238 tests, `npm run build` passed. No packaging input changed, so no local installer build.
- Version 1.7.0 (D96): `npm version 1.7.0 --no-git-tag-version`; Phase 12 marked "released as
  1.7.0" in the status table, BACKLOG and the phase file; release commit, `main` pushed, annotated
  tag `v1.7.0` pushed by name. The owner publishes the draft by hand.
- CI (run 46264328355): Build on ubuntu, macos and windows and *Draft GitHub Release* all succeeded
  (~4 min). The watcher ran from PowerShell: the Bash tool's shell can't find Node here (fnm).
- Electron book 3.12: changelog entry for 1.7.0, phase 12 "released with 1.7.0".
- Not published: before the owner published the draft, session 40 followed with the products' marks
  and released 1.7.1, which contains 1.7.0.

### 2026-11-29 — Session 40: the products' marks, the website names both products, release 1.7.1

- The owner asked to update the website (it supports Claude and ChatGPT), to put each company's logo
  nicely before the account's e-mail to tell the two apart, and to commit, push and release it — in
  the same release if possible. 1.7.0 wasn't published yet, but its tag was pushed, and a pushed tag
  is never moved (D83): so a new patch version, 1.7.1, which contains 1.7.0 (D97).
- Marks: Simple Icons 16.39.0 no longer has OpenAI's mark; Claude's came from it (CC0), OpenAI's from
  LobeHub Icons 1.106.0 (MIT) — both packages downloaded into the scratchpad only, the path data copied
  into `src/renderer/marks.ts` with the attribution. First render: OpenAI's knot was blurry at 9 px in
  the pill (enlarged screenshots), so the badge became 20 px (13 px mark, same row height) and the pill's
  mark 10.5 px; checked again enlarged, dark and light.
- Website: title, descriptions, JSON-LD, hero heading and lead, a *Works with* row (Claude · ChatGPT
  with the marks), the hero's pill and the social preview's pill are a ChatGPT account's (`chatgpt`
  scenario), *At a glance* text and a *ChatGPT, too* item, FAQ *Which plans* and the trademark note.
  Every render with an account line changed: `npm run screenshot:readme` (4), `npm run site:images`
  (all), `npm run social-preview` — the owner uploads the social preview again. Site captured at
  1280 / 1024 / 390 px, dark and light.
- README: intro (Claude and ChatGPT), the account bullet (marks), the ChatGPT section, the trademark
  note with the icon sources. CLAUDE.md: hard rule 8's note and the renderer line. `npm run check`
  238 / 238.
- Commits `560375f fix(ui): tell Claude and ChatGPT accounts apart by their marks` and `ffd3ebd
  docs(site): say the app shows Claude and ChatGPT limits` (staged by name). `/release`:
  `release:check pre 1.7.1` all passed (suggested 1.7.1, patch); `npm run build`; `npm version 1.7.1
  --no-git-tag-version`; D98; Phase 12 "released as 1.7.1"; release commit, `main` pushed, annotated tag
  `v1.7.1` pushed by name. The owner publishes the 1.7.1 draft by hand; the 1.7.0 draft stays
  unpublished (deleted only on the owner's word).
- CI (run 46265795612): Build on macos, ubuntu and windows and *Draft GitHub Release* all succeeded.
  Electron book 3.13: the marks section in the Codex chapter, changelog, phase 12 "released with 1.7.1".
- Published by the owner (2026-11-29T13:12:59Z); `release:check post 1.7.1` passed: `releases/latest`
  is v1.7.1, all 9 files, every `latest*.yml` names 1.7.1 with matching files, the website links to
  v1.7.1. The 1.7.0 draft stays unpublished.

### 2026-11-30 — Session 41: reset countdowns in the compact pill

- The owner asked for the reset time of every limit in the compact pill, in small type under each
  one, so the card needn't be expanded for it; then commit, push and show the result before a release.
- Built (D99): `resetCountdown()` in `format.ts` (+ a test, 239 / 239), a third line `.chip-reset` in
  `compactView()` (now given `now`), red and semi-bold at 100 %, left out when no limit has a reset
  time. Checked in renders: normal, critical, a limit at 100 % (the `critical` mock raised to 100 for
  one render, then put back), ChatGPT, via Claude Desktop (no line), expired and renewing (stale data,
  "reset"), loading, locked, update ready, two windows, light theme, Size 90 % and 150 %.
- Images: the pill renders re-made — `docs/images/overlay-compact.png`, the social preview (the owner
  uploads it again: Settings → General → Social preview) and the site's pill images (hero, gallery,
  two windows, locked). The expanded-card renders came out the same apart from clock times and were
  left as they were. README's pill bullet, the site's *Compact pill* tile, gallery caption and alt
  texts say it; site captured at 1280 / 1024 / 390 px.
- Docs: two blank lines inside the decisions table (before D89, and the new D99) removed — they had
  split D89–D98 off the table.
- Released as 1.8.0 in session 42 (D100).

### 2026-11-30 — Session 42: release 1.8.0

- The owner checked the pill and asked to release 1.8.0. `/release`: `release:check pre 1.8.0`
  suggested 1.8.0 (minor; one `feat` since v1.7.1); its only FAIL was an untracked file of another
  session (`docs/phases/phase-13-usage-through-claude-code.md`, the Phase 13 plan) — the owner chose
  to go on without it; it isn't in the commit or the tag. `npm run check` 239 / 239, `npm run build`.
  No packaging input changed, so no local installer build.
- Version 1.8.0 (D100): `npm version 1.8.0 --no-git-tag-version`; release commit, `main` pushed,
  annotated tag `v1.8.0` pushed by name. The owner publishes the draft by hand.
- CI (run 46504248945): attempt 1 — Windows and Linux built in ~2 min, but the macOS job never got a
  machine ("waiting for a hosted runner to come online") and GitHub cancelled it after exactly 15
  min (no step ran; GitHub status: Actions operational), so the draft job was skipped. The owner
  re-ran the failed jobs; attempt 2: all three builds and *Draft GitHub Release* succeeded. Lesson:
  a macOS job cancelled with no steps is GitHub's runner pool, not the code — re-run it, the tag
  stays. Right after a re-run `release:check ci` may still read the old attempt for a few seconds.
- Published by the owner (2026-11-30T21:29:09Z); `release:check post 1.8.0` passed: `releases/latest`
  is v1.8.0, all 9 files, every `latest*.yml` names 1.8.0 with matching files, the website links to
  v1.8.0. The owner's installed copy updated itself to 1.8.0 and shows the reset countdowns.

### 2026-11-30 — Session 43: ChatGPT found at first run, a tray icon per account

- Owner's two requests: (1) a fresh install showed only Claude Code's install / sign-in, even where
  Codex was signed in and detected — ChatGPT was hidden in the ⋯ menu; (2) the tray had one ring for
  four Claude accounts and a ChatGPT one — each account should have its own icon.
- (1) D101: `chatGptAtStart()` (codex-accounts.ts, unit-tested) + `settings.chatGptShown`; at start a
  ChatGPT window opens once when Codex's `auth.json` exists (or the only, not-set-up Claude window
  shows ChatGPT). Claude's not-set-up banners got a second button *Show ChatGPT usage* in ChatGPT's
  colours (`AppState.chatGpt`, `OverlayApi.showChatGpt` → IPC `codex:show`), with a note line.
- (2) D102: `TrayController` per window, ring / tooltip / menu of its account, click toggles that
  window; a ChatGPT ring gets a periwinkle centre dot (`RingOptions.mark`, tested). The all-windows
  tray menu went: `menuFor()` takes one window, `buildMenu` lost `scope`, `windowAccountItems` its
  checkbox branch (`setAccountWindow` → `openAccountWindow`), `arrangeOnDisplay` removed.
- README (features, Using it, several accounts, ChatGPT section), website (tray feature, first-run
  caption, `card-first-run.png` re-rendered; other site images only differed by their clock-dependent
  times, so they were left as they were), CLAUDE.md architecture line for tray.ts. README images and
  the social preview don't show these states: not re-rendered.
- `npm run check` 241 / 241; screenshots `first-run`, `no-credentials`, `leftover-sign-in`, `normal`,
  `claude-and-chatgpt` looked at; `site:shot` gallery looked at; a mock run with two windows started
  without errors (the tray itself couldn't be captured here — see Known issues).
- Released as 1.9.0 in session 44 (D103).

### 2026-12-02 — Session 44: release 1.9.0

- The owner asked to release 1.9.0. `/release`: `release:check pre 1.9.0` suggested 1.9.0 (minor;
  one `feat` since v1.8.0); its only FAIL was again the other session's untracked Phase 13 plan —
  the owner said to leave it alone (decided in another session); it isn't in the commit or the tag.
  `npm run check` 241 / 241, `npm run build`. No packaging input changed, so no local installer build.
- Version 1.9.0 (D103): `npm version 1.9.0 --no-git-tag-version`; release commit, `main` pushed,
  annotated tag `v1.9.0` pushed by name. The owner publishes the draft by hand.
- Between the release commit (309e46b) and the tag, the other session committed and pushed its Phase
  13 plan (780212b, `docs/phases/` only) on top of it, so `git push origin main` found everything
  up to date and `v1.9.0` points at 780212b. The app's files and `package.json` are the same as in
  309e46b, so the tag still builds exactly what was tested; a pushed tag isn't moved. Lesson: check
  `git log -1` right before `git tag`.
- CI (run 46881080421): all three builds and *Draft GitHub Release* succeeded. The `--wait` watcher
  ended without a result (the computer slept between 13:34 and 18:03, its 60-minute limit passed);
  one `release:check ci 1.9.0` afterwards read the success.

### 2026-12-03 — Session 45: no default account, every account removable

- Owner's request: Claude and ChatGPT both picked up the account already signed in on the computer;
  they should always ask for a sign-in into a folder of their own and have nothing to do with the
  system's default folders — nothing called "default" — and *Remove folder* must remove any account.
- D104. Pure modules take a folder, never null: `claudeCodeLocation(dir, platform)`,
  `chooseFolder` / `chooseCodexFolder` without a default folder, menus list only the folders,
  `configDirArg` / `codexHomeArg` without `=default`, `nextAccountFolder` / `nextCodexFolder` start
  at 1, new `isClaudeCodeOwnFolder` / `isCodexOwnFolder`; `renewalEnv`, `codexEnv`, the launcher's
  `configDir` (VS Code's `/open` route and `findVsCodeScheme` removed). Removed: `CODEX_DEFAULT_KEY`,
  `codexHomeOf`, `chatGptAtStart`, `settings.chatGptShown`, `AppState.chatGpt` / `addedAccount`,
  `OverlayApi.showChatGpt` (IPC `codex:show`), the default-account confirm dialogs of D69 / D93, the
  `.banner-note` style.
- A window without an account (`null`): `Overlay` polls nothing (`autoOrder: []`, `NO_ACCOUNT`),
  `AppState.noAccount`; the renderer's `noAccountSpec` shows *Sign in to Claude* / *Sign in to
  ChatGPT* (`OverlayApi.signInChatGpt` → IPC `codex:sign-in-new`) and "Signing in…" while a new
  account's sign-in runs (`Overlay.setNewAccountSignIn`); `showNewAccount` puts the new account into
  that window. The pill says "Not signed in" / "Signing in…". Menu: *Sign in to Claude…* / *Sign in
  to ChatGPT…* at the top for such a window; *Remove folder* lists every account.
- Start: `CLAUDE_CONFIG_DIR` / `CODEX_HOME` removed from the app's environment; the old default
  accounts' cached data deleted (not in mock runs). Settings migration and `renewStopped` cleanup in
  `sanitizeSettings`. Mock: the main account is `C:\Users\ada\.claude-account-1`, ChatGPT's
  `.codex-account-1`; `first-run` = a window without an account.
- README (intro, features, How it works, ChatGPT section, requirements, Using it, Signing in,
  several accounts, troubleshooting), website (meta description, features, first-run caption,
  privacy list and diagram, getting started, what you need, FAQ), CLAUDE.md (architecture: accounts).
  Images: `overlay-stale.png` (the expired banner lost its Claude Desktop hint), site
  `card-first-run.png` and `card-expired.png` re-rendered; the others only differed by their
  clock-dependent times and were left as they were. The social preview shows the normal card and
  pill, unchanged: not re-rendered.
- `npm run check` 239 / 239 (tests of the removed default paths replaced by tests of the own-folder
  checks and the settings migration); `npm run screenshot` — `first-run`, `no-credentials`,
  `expired` looked at; `site:shot` gallery, privacy and getting started looked at. Not run in the
  real app (see Known issues).
- Committed and pushed by me on the owner's new standing request ("always commit and push yourself;
  only the release, I'll tell you"): the other session's uncommitted 1.9.0 notes first, in a commit
  of their own (611d62d), then this work (e0f6b2a). Released as 2.0.0 in session 46 (D105).

### 2026-12-04 — Session 46: release 2.0.0

- The owner asked to release. `/release`: `release:check pre` all ok, suggested 1.10.0 (one `feat`
  since v1.9.0). Removing the default account is a removed feature, so a major version under the
  project's SemVer rule; asked, the owner chose **2.0.0** (D105). No other session's work in the tree.
- `npm run check` 239 / 239, `npm run build`. No packaging input changed, so no local installer build.
- Version 2.0.0 (D105): `npm version 2.0.0 --no-git-tag-version`; release commit, `main` pushed,
  annotated tag `v2.0.0` pushed by name (checked `git log -1` right before tagging). The owner
  publishes the draft by hand.
- CI (`release:check ci 2.0.0 --wait`): run 47233842992 succeeded — Build on windows-latest,
  ubuntu-latest and macos-latest and *Draft GitHub Release* all passed; the draft holds the files.
- The owner published the draft (release label None, latest). `release:check post 2.0.0` passed:
  `releases/latest` is v2.0.0, all 9 files attached, every `latest*.yml` names 2.0.0 and its files;
  the website links to v2.0.0 after the *Website* runs (release 47242154165 → rebuild on `main`
  47242170934, both green; the first post-check ran before them and only warned about the site).

### 2026-12-04 — Session 47: an expired sign-in offers Sign in; added folders get their own window

- The owner showed a 1.9.0 card of Claude Code's default account: "Claude Code sign-in expired" with
  *Open Claude Code*, and asked why not a sign-in — hard for a non-technical user. The log: the first
  background renewal after expiry had no plan usage; D68 waits for a second one an hour later before
  offering *Sign in*. 2.0.0 has no default account, but the same banner shows for the app's own
  accounts.
- D106: `claudeCodeAction` offers *Sign in* for an expired sign-in once the renewal didn't bring it
  back or can't run; *Renewing sign-in…* from the moment a renewal is asked for (no flash of *Sign
  in*); `Overlay.renewalFailed` keeps *Sign in* through later scheduled tries. Banner *Sign in again*
  with new text, status line *Sign in again*; *Open Claude Code* only in the menu (next to *Sign in to
  Claude Code…*). Unit test updated.
- D107 (the owner, mid-session: "every account should always open in its own window by default"):
  *Add folder…* / *Add Codex folder…* now open the account in its own window (`showNewAccount`),
  like *Add account (sign in)…*; the account list's radio items still switch the window.
- README (feature list, menu, Signing in, Several accounts, troubleshooting) and the site's captions
  / alt texts updated; `overlay-stale.png`, `card-expired.png`, `card-renewing.png` re-rendered
  (the other renders only moved with the clock and were left as they were). `npm run check` 239 / 239;
  screenshots of `expired`, `renewing`, `sign-in-again`, `leftover-sign-in` looked at; `site:shot`
  passed. Not tried with a real expired account or the real menu (owner's manual test).

### 2026-12-05 — Session 48: one tray icon, and a card with every account's limits on hover

- Owner's request: instead of a tray icon per account (D102), one icon — the app's own, without the
  ring — and when the mouse is on it, the budget of every connected account; mid-session: with the
  reset time of each limit.
- D108: `tray.ts` is one `TrayController` again (app icon + update dot, `mouse-enter` / `-leave`,
  left click → `toggleAll`, the menu's `menu-will-show` hides the card). The app icon's drawing moved
  from `make-icon.mjs` into `tray-icon.ts` (`renderAppIcon`; `build/icon.png`, the favicon and the
  touch icon re-rendered byte-identical); the ring, `SEVERITY_RGB` and `CODEX_BRAND_RGB` are gone.
  New `tray-card.ts` (the window), `tray-card-core.ts` (content, Linux tooltip, placement; 10 tests),
  `tray-card-preload.ts`, `tray-card.html / .css / .ts` (loads `styles.css`), `TrayCardState` /
  `TrayCardApi` in types.ts; build.mjs bundles them. The tray menu of all windows came back from
  ddbee96^ (`scope`, checkboxes per account, per-window desktop groups, `arrangeOnDisplay`), adapted
  to D104 (no default account, both sign-ins when some window has none) and D106 (*Open Claude Code*
  next to *Sign in* per account). `toggleOne` removed. `--tray-card` (screenshot runs) and the
  screenshot script's `<name>-tray.png` renders; `claude-and-chatgpt` joined the default renders.
- README (feature list with the new `docs/images/tray-card.png`, menu, tray, several accounts),
  website (two texts), CLAUDE.md (architecture, hard rule 8 now two places, screenshot flag).
- `npm run check` 248 / 248; card renders looked at (several accounts, Claude + ChatGPT, critical
  with extra usage, expired, first run, update ready, light theme, 150 %); a screenshot run with the
  real tray icon placed the card above it; a mock run started without errors. The real hover is the
  owner's test (Known issues).

### 2026-12-05 — Session 49: the tray card scrolls and stays open under the cursor

- The owner tried the card (it opens and is right) and asked for a good maximum height with
  scrolling, the card staying open while the mouse is on it, and — mid-session — that it never leaves
  a small screen.
- D109: `trayCardLimits` (520 × 480 CSS px, at most the icon display's work area less the gaps, ÷
  Size) goes to the page with every state (`TrayCardLimits`, `onState(state, limits)`); the page sets
  `--tc-max-width` / `--tc-max-height` and scrolls the accounts in `.tc-scroll` (styled scrollbar,
  update line outside it, scroll position kept across re-renders, back to the top when hidden). The
  window no longer ignores the mouse. `TrayCard.leave()` polls the cursor (`cardHolds`: icon, card
  grown by the gap, a strip as wide as the icon between them) and hides after 150 ms elsewhere;
  `TrayHandlers.dismiss` (click, `menu-will-show`) hides at once. Mock scenario `many-accounts` (six
  windows; default screenshot runs render only its tray card).
- README (tray bullet), website (feature tile), CLAUDE.md (mock list, architecture lines). README
  images re-rendered to check: only the clock times moved, so they were left as they were.
- `npm run check` 251 / 251 (limits on a big and a small screen and at Size 150 %, a card at its
  limits placed inside the area, the hold zone below and beside a taskbar); renders of
  `many-accounts` (dark; light at 150 %), `update-ready`, `claude-and-chatgpt` looked at. Moving onto
  the card and scrolling with a real mouse is the owner's test (Known issues).

### 2026-12-05 — Session 50: release 2.1.0

- The owner tried the scrolling card (it works) and asked for a release.
- 2.1.0 (D110): one tray icon with the tray card (D108, D109), *Sign in* for an expired sign-in
  (D106), added folders in a window of their own (D107). No phase in it.
- `npm run release:check -- pre` passed (suggested 2.1.0; warning: `scripts/build.mjs` changed, so
  the Windows build was made locally). `npm run check` 251 / 251, `npm run build`;
  `npm version 2.1.0 --no-git-tag-version`; `npm run dist:win`: `Claude-Usage-Setup-2.1.0.exe`,
  `Claude-Usage-2.1.0-Portable.exe`, `latest.yml` with `version: 2.1.0`; `koffi.node` unpacked; the
  tray card's page, script, styles and preload in `app.asar` (the packaged app not started).
- Release commit, `main` pushed, annotated tag `v2.1.0` pushed; the owner publishes the draft by hand.
- CI (run 47484491852): Windows, macOS and Linux builds and *Draft GitHub Release* passed in ~3 min.
- The owner published it (2026-12-05); `release:check -- post 2.1.0` passed: `releases/latest` is
  v2.1.0, all 9 files, every `latest*.yml` names 2.1.0 with matching files, the website links to it.

### 2026-12-05 — Session 51: "Sign in again" that a restart cured — refused networks and unreachable renewals

- Owner's report (2.1.0): a card said *Sign in again*; quitting and starting the app fixed it. The
  installed app's log: at 18:37:16 two accounts got HTTP 403 in the same second (the same "wave" on
  11-30, 12-02, 12-03, 12-04 — every account within seconds, next to `ERR_NETWORK_CHANGED` /
  `ERR_NAME_NOT_RESOLVED`, display changes or an unlock: the VPN reconnecting). Every 403 marked the
  token rejected in memory only, the renewals ran inside the same outage ("no plan usage"; one
  account's output was Claude Code 2.1.332's notice "this sign-in can end at any time from now until
  2026-12-07 … Run claude auth login now", taken for a sign-out), and the same token was never sent
  again — until the restart. A third pattern: after waking (`ERR_NETWORK_IO_SUSPENDED`) the renewals
  of expired tokens ran before the network was back.
- Read in Claude Code 2.1.332's binary (strings only): its 401 / 403 rule, the `/usage` outputs and the
  end-date notices (Claude Code CLI notes).
- D111: `refusesToken` + `errorBodySummary` (usage-errors.ts), error bodies read and logged
  (usage-api.ts), a refused token retried after 5–30 min (usage-source.ts), a non-token 403 →
  `network-error` (usage-service.ts); renewal output without the notice, `usage-unavailable` / timeout
  / offline → `unreachable`, `RENEW_RETRY_MS` in `RenewalSchedule` (claude-code-renewal.ts, main.ts);
  `Overlay.renewUnreachable` → `ClaudeCodeView.unreachable` → banner *Can't reach Anthropic*, pill
  and tray card *Offline*. Mock scenario `renew-offline` (screenshot list, CLAUDE.md). README
  (Signing in, troubleshooting) updated; README and site images unchanged (`expired` and `renewing`
  render as before).
- `npm run check` 256 / 256 (refused token retried 5 / 10 / 20 / 30 min; a VPN-style 403 vs. a revoked
  one; the notices and the subscription line alone; the unreachable retry ladder; tray card text);
  renders of `renew-offline` (card, pill, tray card), `expired`, `renewing` looked at. A real VPN
  reconnect and waking from sleep with the fix are the owner's test.
- Follow-up (owner: "why didn't *Refresh* help?"): the button went through the same in-memory list —
  a refused token was answered from memory, no request was sent. `UsageService.refreshNow()` now asks
  each source to `forgetRefusal()` (was `signInRenewed()` on the source) before polling: one real
  request per refresh, still at most one per 5 s. The account of the report was folder 679a40
  (`~/.claude-account-3`). `npm run check` 257 / 257.

### 2026-12-05 — Session 52: release 2.1.1

- 2.1.1 (D112): D111 — a 403 that isn't about the token (a VPN reconnecting) is a network error, a
  refused token is retried after 5–30 min, Claude Code's end-date notice is no sign-out, a renewal
  that can't reach Anthropic shows *Can't reach Anthropic* and retries within minutes, and
  *Refresh now* always sends a real request. Phase 8: "fix D111 in 2.1.1" (PROGRESS, BACKLOG, phase
  file).
- `npm run release:check -- pre` passed (suggested 2.1.1, patch; no packaging input changed, so no
  local installer build); `npm run check` 257 / 257, `npm run build` ok;
  `npm version 2.1.1 --no-git-tag-version`.
- Release commit, `main` pushed, annotated tag `v2.1.1` pushed; the owner publishes the draft by hand.
- CI ([run 47564764891](https://github.com/masoudjaafariwork/Claude-usage/actions/runs/47564764891)):
  Windows, Ubuntu and macOS builds and *Draft GitHub Release* passed; the draft has all 9 files.
- The owner published it (2026-12-05); `release:check -- post 2.1.1` passed: `releases/latest` is
  v2.1.1, all 9 files, every `latest*.yml` names 2.1.1 with matching files, the website links to it.

### 2026-12-08 — Session 53: ChatGPT sign-in with a one-time code when port 1455 is reserved

- Owner's report (2.1.1): *Add account (sign in)…* for ChatGPT → "Codex couldn't start the ChatGPT
  sign-in — failed to start login server: An attempt was made to access a socket in a way forbidden
  by its access permissions. (os error 10013)". The log had it three times, each followed by
  "Add ChatGPT account failed: ENOTEMPTY" for `~/.codex-account-7`, `-8`, `-9`.
- Cause: the owner's TCP dynamic port range is 1024 + 13977 (`netsh int ipv4 show dynamicport tcp`;
  Windows' default 49152 + 16384), so Hyper-V / WinNAT (`hns`, `vmcompute`, `winnat` running)
  reserved low ranges, 1442–1541 among them — Codex's browser sign-in listens on 1455 only.
  Reproduced with a Node probe in a scratch `CODEX_HOME` (shapes only): `chatgpt` → the same error,
  `chatgptDeviceCode` → page + code, cancel ok. The folders stayed because Codex's plugin sync (`git
  clone` into `.tmp`) outlives Codex and keeps files open (process list right after the end).
- D113: `isLoginServerError` + the `chatgptDeviceCode` fallback in `startCodexLogin`
  (`CodexLogin.userCode`, `browserFailed`); a failed sign-in settles after `endTreeAndWait`
  (codex-app-server.ts); main.ts shows the code (`showCodexCode`: copy + open page / cancel), shows
  it again on a second *Sign in*, explains port 1455 when no code is possible, and removes a new
  account's folder with retries. README (Signing in to ChatGPT, troubleshooting with the
  dynamic-port fix) and the site's FAQ answer updated; no card or image changed.
- `npm run check` 262 / 262 (code fallback; no fallback on other errors; old Codex → the port's cause
  after Codex has ended; a cancelled sign-in settles after Codex has ended; `isLoginServerError` per
  OS). The bundled `startCodexLogin` against the real Codex 0.174, three runs: code in ~1.6–1.9 s,
  cancelled in ~0.65 s, the folder removed at the first try (before the tree kill: 1.5–2 s of
  `EPERM`). Not done here: removing the three leftover folders (no `auth.json`, not in the settings —
  the auto-mode check refused deleting them; the owner can) and a real sign-in with the code.
- Owner: "can this happen with Claude too?" — read in Claude Code 2.1.339's strings: its sign-in
  already falls back to pasting the code shown in the browser into the terminal when its callback
  server can't start, and the app runs it in a visible terminal (D66); the app's own network use is
  outgoing only (no listening port). No change for Claude (Claude Code CLI notes).

### 2026-12-08 — Session 54: release 2.1.2

- 2.1.2 (D114): D113 — a ChatGPT sign-in whose port 1455 Windows has reserved goes on with a
  one-time code; a failed or cancelled one ends Codex's process tree and removes the new account's
  folder. Phase 12: "fix D113 in 2.1.2" (PROGRESS, BACKLOG, phase file).
- `npm run release:check -- pre` passed (suggested 2.1.2, patch; no packaging input changed, so no
  local installer build); `npm run check` 262 / 262, `npm run build` ok;
  `npm version 2.1.2 --no-git-tag-version`.
- Release commit, `main` pushed, annotated tag `v2.1.2` pushed; the owner publishes the draft by hand.
- CI ([run 48072637280](https://github.com/masoudjaafariwork/Claude-usage/actions/runs/48072637280)):
  Windows, Ubuntu and macOS builds and *Draft GitHub Release* passed.
- The owner published it and updated the installed app (log: "Restarting to install 2.1.2");
  `release:check -- post 2.1.2` passed: `releases/latest` is v2.1.2, all 9 files, every
  `latest*.yml` names 2.1.2 with matching files, the website links to it.

### 2026-12-08 — Session 55: free port 1455 with one click

- Owner's test of 2.1.2: adding a ChatGPT account went to the code (port still reserved), and
  ChatGPT's page said "Please contact your workspace admin to enable device code authentication";
  the log: "not signed in (timed out)" after 15 min, no message, the new folder removed (D113's
  cleanup worked). Owner: "can't the app fix it itself — a warning, the user clicks Yes?".
- Measured: a port inside an administered exclusion can be listened on, one in winnat's ranges
  can't; IPv6 has the same range; winnat has no dependents (D115).
- D115: `codex-port.ts` (`probePort`, `freePortScript`, `elevatedCommand`, `runFreePort`) +
  `prepareCodexPort` in main.ts before every ChatGPT sign-in; the failure dialog moved into
  `runCodexLogin` (both callers, timeouts and code sign-ins explained); the code dialog mentions
  workspaces. README (sign-in, troubleshooting), site FAQ, CLAUDE.md module list.
- `npm run check` 268 / 268 (probe free / in use; the script's order and nothing else changed; the
  encoding; the elevated command; exit codes; spawn without shell, timeout). The real elevated run
  (the bundled `runFreePort` + `probePort`, a scratch script) was first refused to Claude by the
  auto-mode check; run at the owner's explicit request: `reserved` → `done` in 4124 ms → `free`,
  winnat running, 1455 listenable.
- Commit `3def605` pushed.
- The owner then added the ChatGPT account with the installed 2.1.2 (2026-12-08): with 1455 free,
  Codex's usual browser sign-in started and finished — confirmed by the owner.

### 2026-12-08 — Session 56: release 2.2.0

- 2.2.0 (D116): D115 — free port 1455 with one click before a ChatGPT sign-in on Windows; an
  unfinished sign-in says why. Phase 12: "D115 in 2.2.0" (PROGRESS, BACKLOG, phase file).
- `npm run release:check -- pre` passed (suggested 2.2.0, minor: a `feat`; no packaging input
  changed, so no local installer build); `npm run check` 268 / 268, `npm run build` ok;
  `npm version 2.2.0 --no-git-tag-version`.
- Release commit, `main` pushed, annotated tag `v2.2.0` pushed.
- CI ([run 48080950685](https://github.com/masoudjaafariwork/Claude-usage/actions/runs/48080950685)):
  Windows, Ubuntu and macOS builds and *Draft GitHub Release* passed (macOS waited ~5 min for a
  runner); the draft had all 9 files.
- **Published by Claude at the owner's explicit request** ("کامیت و پوش کن و نسخه منتشر کن") — an
  exception to the release skill's "the owner publishes": `gh release edit v2.2.0 --notes-file …
  --draft=false --prerelease=false --latest`, after checking the draft's 9 files.
  `release:check -- post 2.2.0`: `releases/latest` is v2.2.0, all 9 files, every `latest*.yml`
  names 2.2.0 with matching files; the website followed a few minutes later.

### 2026-12-08 — Session 57: "workspace routing discovery failed" on a second computer

- Owner: on a new computer with a fresh 2.2.0, *Sign in to ChatGPT* always ended "ChatGPT sign-in
  didn't finish — Codex says: workspace routing discovery failed"; each try left a
  `~/.codex-account-N`, and adding those folders by hand gave the same error inside the card.
- Read in Codex's source (`app-server/…/account_processor/workspace_routing.rs`,
  `send_account_login_notifications`): after a stored sign-in, Codex's account check with
  `chatgpt.com/backend-api/wham/accounts/check` failed for a reason other than 401, and Codex
  reported the sign-in as failed. Many open Codex issues with the same text (VPN / proxy, antivirus,
  HTTP 432 / 451, some passing). Not caused by the app (proxy variables are passed on).
- D117: `isCodexAccountCheckError` + a branch in `classifyCodexError` (codex-app-server.ts);
  `runCodexLogin` keeps such a sign-in (`signedIn`) with its own dialog; *Add account (sign in)…*
  adds it. `npm run check` 269 / 269 (one new test: the matcher; the routing error's card text,
  its 401 and time-out kept as before). No UI layout change (an existing banner's text), so no screenshots.
- Commit `65d5ea9` pushed (at the owner's request: "commit, push and release").

### 2026-12-08 — Session 58: release 2.2.1

- 2.2.1 (D118): D117 — a ChatGPT sign-in Codex stored but couldn't check is kept and explained.
  Phase 12: "D117 in 2.2.1" (PROGRESS, BACKLOG, phase file).
- `npm run release:check -- pre 2.2.1` passed (suggested 2.2.1, patch: a `fix`; no packaging input
  changed, so no local installer build); `npm run check` 269 / 269, `npm run build` ok;
  `npm version 2.2.1 --no-git-tag-version`.
- Release commit, `main` pushed, annotated tag `v2.2.1` pushed.
- CI ([run 48096143601](https://github.com/masoudjaafariwork/Claude-usage/actions/runs/48096143601)):
  Windows, Ubuntu and macOS builds and *Draft GitHub Release* passed; the draft had all 9 files.
  Publishing from here was refused by Claude Code's auto-mode check, so the owner publishes it by
  hand (the release skill's usual way).

### 2026-12-22 — Session 59: Phase 14 — groups (every window of one company in one frame)

- Owner: all accounts of one company packed into one group — under each other or horizontal — that
  moves as one, in a frame with its own background; a widget moves inside its group only to fixed
  places; today's free placement stays. Planned and built in this session (plan written straight
  into [`archive/phases/phase-14-groups.md`](archive/phases/phase-14-groups.md)); D119–D121.
- New: `group-core.ts` (plan, drop index, order, settings; 7 tests), `groups.ts` (the frame windows
  and their sync with windows and settings), `group-preload.ts`, `group.html` / `group.css` /
  `group.ts`; `settings.groups`; `Overlay.grouped` / `size` / `moveTo()` and the host hooks
  `fitted` / `dropped`; menu *Group Claude windows* / *Group ChatGPT windows* and the frame's own
  menu (`buildGroupMenu`); `placeOn()` in main.ts for *Move to display* / *Reset position*.
- Dev: `--group=<vertical|horizontal>` for mock runs (mock runs without it never start grouped);
  a screenshot run renders a group as one picture (`captureGroup`: the frame's and the cards'
  captures laid over each other in a hidden page); `group-stacked`, `group-side-by-side`,
  `group-light` in `npm run screenshot`; README image `overlay-group.png`.
- Tested in mock runs through the main process's inspector (`--inspect`, a scratch script):
  moving the frame, raising and focusing it, a drop past the other card, *Side by side* and
  *Ungroup* from the frame's menu, with screen grabs of the real windows. Three bugs found there:
  a new group's frame went above the screen's top edge (now kept on its display), a card shown
  after the frame stayed under it (cards are raised whenever the set of shown ones changes), and
  cards grew a pixel per programmatic move on the 125 % display (D121).
- README (feature, *Groups* section, image), website (a *Groups* feature card; `site:shot` reviewed),
  CLAUDE.md (architecture, flags), Electron book. `npm run check`: 276 / 276.
- Not released. Owner's manual tests: see the phase file's checklist.

### 2026-12-23 — Session 60: groups by default, and the group menu's radio buttons

- Owner, after `npm start` on the Phase 14 build: "I saw no change — I want grouping to be the
  default", and a screenshot of *Group Claude windows* showing *Stacked* and *Off* both checked.
- D122: every company's windows are grouped (stacked) unless turned off, from two windows on.
  `GroupSettings` got `on`; `settings.groups[provider]` is never `null` any more (`groupsOf()`,
  `defaultGroups()`, `GROUP_MIN_WINDOWS` in group-core.ts); a missing / unreadable / `null` entry is
  the default, so the owner's settings (written by yesterday's build: `claude: null`, `codex` a
  group without `on`) come out as wanted. One window of a company: no frame, no menu entry. A frame
  that goes away clears its saved position.
- The radio bug: the separator before *Off* split the three choices into two radio groups, and
  Electron checks a group's first item when none is checked. Separator removed (main menu and the
  frame's menu).
- Mock runs keep grouping only with `--group=`; the `group-light` screenshot variant now uses
  `several-accounts` (a company with one window has no frame).
- Tested in mock runs through the inspector (scratch script): the menu's checked items in all three
  states (exactly one each time) and in the frame's menu; *Off* → no frame, windows stay; *Side by
  side* → frame again; closing one of two windows → no frame, no *Group* entry; `claude-and-chatgpt`
  with `--group` → no frame. The group renders were reviewed one by one;
  the full `npm run screenshot` run was stopped about a third of the way (run in full in session 61).
- README (*Groups* feature and section, a window per account), website (*Groups* card), CLAUDE.md
  (flag, data flow, radio / separator gotcha), Electron book. `npm run check`: 277 / 277.
- Not released. Not tested: the first start of the default on the owner's real settings (the owner's
  own app was running; it was not touched).

### 2026-12-23 — Session 61: release 2.3.0

- Owner: "release the new version". 2.3.0 (D123): groups (Phase 14, D119–D122) — two or more windows
  of one company in one frame, on by default.
- `npm run check`: 277 / 277; `npm run build` ok; the full `npm run screenshot` run (74 images)
  without an error, reviewed on contact sheets. Packaging input changed (`scripts/build.mjs`), so
  `npm run dist:win` was run first: installer, portable and `latest.yml` 2.3.0, koffi's `.node` file
  unpacked, the group page and preload inside `app.asar`. The packaged app was not started.
- `npm version 2.3.0`, release commit, `main` pushed, annotated tag `v2.3.0` pushed; the owner
  publishes the draft by hand.
- Still the owner's manual tests: dragging a card with the real mouse, the default's first start on
  real settings, a restart with a group, virtual desktops with a group, macOS / Linux.
- CI for `v2.3.0` (run 51314284246): Windows, Ubuntu and macOS builds and *Draft GitHub Release*
  passed. The owner published it on 2026-12-23; `release:check -- post 2.3.0` passed (9 files,
  `latest*.yml`, website links).
- Owner: the site didn't explain this important feature; every new feature needs an explanation and a
  picture there. Added a *Groups* section with two renders (`group-side-by-side.png`,
  `group-stacked.png`; `group` in `SITE_IMAGES`, `site:images -- <file>` renders single images), the
  several-accounts FAQ answer mentions it; the rule is now in CLAUDE.md (Finish) and the release skill.

### 2026-12-23 — Session 62: the website in Persian and English

- Owner: make the site bilingual, and put each company's logo before its name in the headline. D124:
  `/fa/` generated from `site/index.html` with `scripts/site-fa.mjs` (222 pairs), language link in the top
  bar, right-to-left layout (physical → logical CSS properties), `app.js` texts per language, Persian
  line on the 404 page, sitemap / `hreflang`; `pages.yml` also runs when `site-fa.mjs` changes.
- Checked: `npm run check` 277 / 277; `npm run site:shot` (8 captures, 3 of them Persian) without
  console errors or 4xx, reviewed: Persian 1280 dark and 390 dark in full, the tops of Persian 1280
  light, English 1280 dark and 390 dark / light. The build's guard was tried with a changed and an
  added text: it failed and named both. Fixed on the way: "107 MB" reversed in the Persian download
  button, and `--no-sandbox` shown with one dash (a font ligature, now off for code).
- Only the site changed: no app release needed. The Persian page was not read by a second person yet.

### 2026-12-27 — Session 63 — Phase 15 planning

- Created `feature/custom-groups` from `main` at `1927650`. The [plan](archive/phases/phase-15-custom-groups.md)
  splits implementation into seven sessions. Start with 15.1, settings compatibility and membership.
- Auto keeps the existing provider rules. The proposed Custom mode allows named mixed groups and
  independent layouts. Free leaves all cards movable. Saved layout profiles remain a future idea.
- Planning only. The baseline passed `npm run check` with 277 tests. No application or UI changes.

### 2026-12-27 — Session 64 — Phase 15.1 settings and membership

- Added `groupMode`, `customGroups`, shared account validation and the pure membership and resolution
  API in `group-membership.ts` (D125–D126). Existing mock scenarios select Auto with the same
  `groupsOf(cli.group)` settings. Cards and frames share position rounding, including JSON's zero.
- Windows, Node 22.19.0 — `npm run check` passed both TypeScript configs and 291/291 tests
  (277 existing, 14 new). `npm run build` passed. A temporary file verified a 2.3.0 upgrade and
  stable saves. No real settings, native windows or UI changes. The local Electron book was
  unavailable on this machine (no D drive).
- [15.2 handoff](archive/phases/phase-15-custom-groups.md#result) covers frame identity, active membership
  and position saves. The phase plan stays active through the final integration task.

### 2026-12-27 — Session 65 — Phase 15.2 frame lifecycle

- Connected the 15.1 resolver to Electron. Added `group-lifecycle.ts`, ID-based frame management,
  named headers, desktop propagation and `custom-groups` (D127–D129). The settings schema and
  public Auto controls are unchanged. Closing preserves assignments and forgetting prunes them.
- Windows with Node 22.19.0 and Electron 44.4.5. Both type checks and 305/305 unit tests passed
  (14 new). Build, full screenshot run and targeted captures passed. Reviewed light and dark
  Work, Personal and free card PNGs in both sizes, tray cards and Auto groups in both layouts.
- Isolated Electron tests checked stacking, movement, refits, repeated sync, close/reopen, mock
  account switching and removal, synthetic drops, rapid mode changes, concurrent Auto providers,
  radio choices, display reset, off-screen recovery, lock and topmost, hide/show, frame replacement
  and simulated renderer/GPU recovery. A scratch restart restored frame positions and order.
  A previous mock file remained byte-identical. Fixed cumulative right-edge drift at 125% (D129).
- Virtual desktop propagation used stand-ins for native placement. Real pointer drags, desktop
  switches, physical monitor removal, macOS and Linux remain open. No access to the Electron book
  at its configured path. See the [15.3 handoff](archive/phases/phase-15-custom-groups.md#result).
  Phase 15 stays in progress. Management UI and public documentation are next.

### 2026-12-28 — Session 66 — Phase 15.3 group management

- Added mode radios, Custom card moves, the tray list and frame controls, a secure name editor
  and scoped action validation (D130–D132). Fixed recovery of a released card (D133).
- Both type checks and 316/316 tests passed (305 existing, 11 new). Build, full and targeted
  screenshots, README renders, website images, bilingual build and nine site captures passed.
  Reviewed mock PNGs for cards, frames, editor, validation, README and both site languages.
  The social preview's card and pill are unchanged. No deployment or release.
- Isolated Windows Electron runs with fake accounts exercised real menu callbacks and editor IPC
  through the five-account workflow, including restarts at 100%, 125% and 150%. Desktop APIs,
  keyboard input and recovery triggers were simulated. See the [15.4 handoff](archive/phases/phase-15-custom-groups.md#result)
  for details and manual gaps. The external Electron book was unavailable at its configured path.
  Phase 15 remains in progress on `feature/custom-groups`.

### 2026-12-28 — Session 67 — Phase 15.4 grid layouts

- Added independent Custom Grid preferences and native menu choices, fitted row-major
  placement and same-frame reordering (D134–D136). Fixed redundant fractional-DPI fits
  and recovery after shrinking a wide frame off the left edge (D137). Preserved Auto
  layouts, closed assignments and D128 desktop propagation. No new IPC or dependencies.
- Both type checks and 333/333 tests passed (316 existing, 17 new). Build, full and
  targeted screenshots, README and site images, site build and all nine site views passed.
  Reviewed mock PNGs and fixed wrapping of English menu labels in the Persian page.
- Isolated Windows Electron runs exercised actual menu callbacks and renderer IPC with
  five fake accounts, persisted restarts and four cycles at each of 100%, 125% and 150%
  display scaling across all five app Sizes. No cumulative drift. Only 125% was native.
  Drag events, virtual desktops, display changes and failure triggers were simulated.
  See the [15.4 results and 15.5 handoff](archive/phases/phase-15-custom-groups.md#2026-12-28--154-complete)
  for manual checks and platform gaps. The external Electron book was unavailable.
- Phase 15 remains in progress on `feature/custom-groups`. Cross-group dragging is next.
  No merge, release or deployment.

### 2026-12-28 — Session 68 — Phase 15.5 cross-group drag and drop

- Added Custom join, transfer and detach through the existing membership and desktop paths.
  Protected manual drops from refits and stale events. Fixed free-position persistence and
  frame drift after temporary clamping and reopening a member (D138–D141).
- Both type checks and 370/370 tests passed (333 existing, 37 new). Build, full and targeted
  screenshots, README and site images, bilingual build and nine site captures passed.
  Retried slow Electron exits and intermittent capture failures in isolation. Reviewed both
  languages, themes, group layouts and mock transfers. Added two public mock images.
- Isolated Windows Electron verification used real windows, saved restarts, menu callbacks
  and renderer IPC. Four cycles per scale at native 125% and forced 100% and 150% showed
  stable equivalent bounds. Drag events, desktop changes and recovery triggers were simulated.
  See the [15.5 results and 15.6 handoff](archive/phases/phase-15-custom-groups.md#2026-12-28--155-complete)
  for manual checks and platform limitations. The external Electron book was unavailable.
- Phase 15 remains in progress on `feature/custom-groups`. Presentation and Visibility is next.
  No merge, release or deployment.

### 2026-12-28 — Session 69 — Phase 15.6 presentation and visibility

- Added Custom header accents, optional group opacity, shared hover, bulk changes to the open
  cards’ compact flags, header-only collapse, hide, local lock and individual tray recovery
  (D142–D145). Preserved services and the existing membership, desktop and placement paths.
  Fixed unintended detachment over a locked frame and partial visibility after a menu transfer.
- Both TypeScript checks and 382/382 tests passed (370 existing, 12 new). The two new Custom
  fixtures cover isolated visibility, lock, a mixed layout, both themes and a long Persian name.
  README and the bilingual site have matching descriptions and two new images. Site build and
  all nine site captures passed. App build passed. The full screenshot command returned 1
  after Electron reported `UnknownVizError` on update-ready/tray. An isolated retry succeeded.
  Verified 120 fresh overlay and tray PNGs. The external Electron book was unavailable.
- Windows 11 isolated Electron checks covered real native windows, stacking and click-through
  flags, menu and shortcut callbacks, polling, hover, drag cancellation, desktop propagation,
  rebuilds, mode switches, deletion, reopening and saved restarts at native 125% and forced
  100% and 150%. Physical input, desktop switching, GPU failure and other platforms remain
  unverified. See the [15.6 results and 15.7 handoff](archive/phases/phase-15-custom-groups.md#2026-12-28--156-complete).
- Phase 15 remains active on `feature/custom-groups`. Integration and handoff is next.
  No merge, release or deployment.

### 2026-12-28 — Session 70 — Phase 15.7 integration and handoff

- Finished Phase 15 on `feature/custom-groups`. Fixed folded and menu release collisions,
  fractional-DPI anchoring, minimum-height placement loops, hover after frame reload and
  ambiguous menu labels (D146–D149). Added ten regression tests. `npm run check` passed
  both type checks and 392/392 tests (382 at 15.6). `npm run build` passed.
- Ran all five Custom fixtures with actual Electron windows and menu callbacks on Windows
  at 125% and forced 100% and 150%. Compared complete persisted settings across two restarts
  per scale using a disposable 2.3.0 fixture and fake accounts. Verified recovery after a real
  mock renderer crash and scheduled polling while hidden and collapsed. Windows move events,
  desktop and monitor changes, shortcut actions and GPU loss were simulated. See the
  [final results, reruns and manual checklist](archive/phases/phase-15-custom-groups.md#2026-12-28--157-complete).
- Reviewed 120 app captures per full run, 26 targeted captures, the six accents in both
  themes, 11 README renders, 33 website assets, the social preview and nine site captures.
  Fixed the initial Persian FAQ validation error and rebuilt successfully. No capture failures.
  Updated help, README, the bilingual website and architecture notes. Archived the plan (D88).
- Native input, installer upgrade, Task View, mixed monitors, real GPU loss and other OS checks
  remain open. No D: drive for the local Electron book. The owner still needs to upload the
  regenerated social preview (D58). Version stays at 2.3.0. No merge or publication.

### 2026-12-28 — Session 71 — Release 2.4.0

- Fast-forwarded `main` to `feature/custom-groups` at `8cf4d46`. Phase 15 (D125–D149)
  adds mixed Claude and ChatGPT groups, grids, drag transfers and group controls. Auto
  retains 2.3.0 preferences. Minor release 2.4.0 (D150).
- `npm run check` passed both TypeScript projects and 392/392 tests. `npm run build` passed.
  After `npm version 2.4.0 --no-git-tag-version`, built the Windows installer and portable
  with `npm run dist:win` because `scripts/build.mjs` changed. Verified the installer size
  and SHA-512 against `latest.yml`, the packaged version, frame and editor assets and
  preloads in `app.asar`, and the unpacked Koffi binary. Did not launch the packaged app.
- Pushed the release commit on `main` and annotated tag `v2.4.0` by name.
- Hardware and platform checks remain listed in the [Phase 15 plan](archive/phases/phase-15-custom-groups.md).
  The local Electron book remains unavailable on this machine.
- [Release run 52310857662](https://github.com/masoudjaafariwork/Claude-usage/actions/runs/52310857662)
  succeeded at `350768f`. GitHub cancelled the first macOS job before assigning a runner
  due to capacity. Retried that job on the original tag. Windows, Linux, macOS and draft
  creation all passed. Verified nine uploaded assets and the version, filenames, sizes and
  presence of SHA-512 values in all three update manifests. Updated the draft notes.
- The owner [published 2.4.0](https://github.com/masoudjaafariwork/Claude-usage/releases/tag/v2.4.0)
  on 2026-12-28 at 14:40 UTC. `npm run release:check -- post 2.4.0` passed. GitHub lists
  it as Latest with nine assets and three valid update manifests. After the successful
  [website rebuild](https://github.com/masoudjaafariwork/Claude-usage/actions/runs/52317564157),
  both English and Persian pages linked to all six packages. Each download returned HTTP 206
  for a 16-byte request with the expected total size. The installed app update remains a manual check.

### 2026-12-29 — Session 72 — Dim cards under a group frame on Windows

- Reproduced the reported appearance in an isolated 2.4.0 Electron mock with five compact
  cards at Size 90%. Raising the frame without focus left it in front even after a sync.
  All six renderers still reported opacity 1. Hiding and showing from the tray recovered it.
  The original desktop event is unknown.
- Auto and Custom now check the native order after `WM_WINDOWPOSCHANGED` and on sync
  (D151). A deferred check uses current visible members and cancels on teardown.
- Both TypeScript checks and 394 tests passed. Verified native order after full and partial
  inversions, a late raise after focus, a card-only reorder, lock at 60%, both topmost
  settings, collapse, hide, mode changes and rebuilds. Four groups recovered independently,
  including a transfer during a pending check. An unrelated window stayed above. Reviewed
  mock captures in native order and the stacked, grid, controls and folded PNGs.

### 2026-12-29 — Session 73 — Release 2.4.1

- Fast-forwarded `main` to `dc133ae` for the Auto and Custom group stacking fix on
  Windows (D151–D152). The owner requested publication and removal of the merged branches.
- The release preflight selected a patch. `npm run check` passed both TypeScript projects
  and 394 tests. `npm run build` passed. Bumped both package files with
  `npm version 2.4.1 --no-git-tag-version`. Packaging inputs are unchanged.
- Repeated the checks and build at 2.4.1. Pushed `main` and annotated tag `v2.4.1`
  at `be11eae`. The [release workflow](https://github.com/masoudjaafariwork/Claude-usage/actions/runs/52621003487)
  built Windows, macOS and Linux packages and created the draft. Verified all nine assets,
  the three update manifests and the release notes before publication.
- Published [Claude Usage 2.4.1](https://github.com/masoudjaafariwork/Claude-usage/releases/tag/v2.4.1)
  as Latest at 21:58 UTC. The [website deployment](https://github.com/masoudjaafariwork/Claude-usage/actions/runs/52622698968)
  and `npm run release:check -- post 2.4.1` passed. Both languages link to all six packages.
  Each download returned HTTP 206 with the expected total size. Verified both task branches
  were fully merged into the tagged commit before cleanup.
