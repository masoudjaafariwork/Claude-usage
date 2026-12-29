# Backlog

Index of the roadmap. Every phase has its own plan file with goal, scope, technical notes,
acceptance criteria, a manual test checklist, a ready-to-paste **Prompt** and a **Result** section
that is filled in when the phase is done. Planned and running phases live in [`phases/`](phases/);
a finished phase's plan moves to [`archive/phases/`](archive/phases/) (D88).

## Phases

| # | Phase | Status | Plan |
| --- | --- | --- | --- |
| 1 | MVP overlay | ✅ Done (2026-09-24) | [phase-1-mvp-overlay.md](archive/phases/phase-1-mvp-overlay.md) |
| 2 | Packaging, app icon, launch at login | ✅ Done (2026-09-24) | [phase-2-packaging.md](archive/phases/phase-2-packaging.md) |
| 3 | Fallback data source (Claude Desktop), source selection & diagnostics — claude.ai sign-in dropped (D28) | ✅ Done (2026-09-25) | [phase-3-fallback-source.md](archive/phases/phase-3-fallback-source.md) |
| 4 | UX: notifications, click-through, shortcut, size, pace forecast, theme | ✅ Done (2026-09-26) | [phase-4-ux.md](archive/phases/phase-4-ux.md) |
| 5 | App auto-update | ✅ Done (2026-09-26) — real-release test (1.0.0 → 1.1.0) by the owner | [phase-5-auto-update.md](archive/phases/phase-5-auto-update.md) |
| 6 | Several Claude Code accounts (config folders) with a switcher | ✅ Done (2026-09-26) — version 1.1.0 | [phase-6-accounts.md](archive/phases/phase-6-accounts.md) |
| 7 | A window per Claude Code account (several shown at once, each closable) | ✅ Done (2026-09-28) — released as 1.3.0 | [phase-7-account-windows.md](archive/phases/phase-7-account-windows.md) |
| 8 | Sign in through Claude Code (`claude auth login`), install help, background renewal | ✅ Done (2026-09-28) — released as 1.4.0 (fixes in 1.4.1 and 2.1.1); browser sign-in, install and a really expired token: owner's manual tests | [phase-8-sign-in.md](archive/phases/phase-8-sign-in.md) |
| 9 | Project website on GitHub Pages (landing page, downloads, FAQ) | ✅ Done (2026-09-29) — live after the owner switches Pages to *GitHub Actions* | [phase-9-website.md](archive/phases/phase-9-website.md) |
| 10 | Show the overlay on one virtual desktop (Windows desktops listed; macOS / Linux X11: this desktop only) | ✅ Done (2026-09-30) — released as 1.5.0; owner's manual tests pending | [phase-10-virtual-desktops.md](archive/phases/phase-10-virtual-desktops.md) |
| 11 | Several desktops per window (it follows the user) and a desktop picker that stays open (Windows) | ✅ Done (2026-09-30) — released as 1.6.0; picker from the tray, restart with a set: owner's manual tests | [phase-11-desktop-sets.md](archive/phases/phase-11-desktop-sets.md) |
| 12 | ChatGPT limits through the user's own Codex (a ChatGPT account per window, sign-in in the browser, Codex's logs as a fallback) | ✅ Done (2026-11-29) — released as 1.7.1 (with the products' marks, D97); fix D113 (sign-in with a one-time code when port 1455 is reserved) in 2.1.2, D115 (free port 1455 with one click) in 2.2.0, D117 (a sign-in Codex couldn't check is kept) in 2.2.1; browser sign-in, a second account, macOS / Linux: owner's manual tests | [phase-12-chatgpt-codex.md](archive/phases/phase-12-chatgpt-codex.md) |
| 13 | Claude usage through Claude Code's own `/usage` (no token read, no call to the usage endpoint) | Planned | [phase-13-usage-through-claude-code.md](phases/phase-13-usage-through-claude-code.md) |
| 14 | Groups: every window of one company (Claude, ChatGPT) packed into one frame — stacked or side by side — that moves as one; windows reorder inside it | ✅ Done (2026-12-22) — released as 2.3.0, Windows stacking fix in 2.4.1. Manual checks pending for dragging, macOS and Linux. | [phase-14-groups.md](archive/phases/phase-14-groups.md) |
| 15 | Custom account groups across Claude and ChatGPT, grids, drag and drop and group controls | ✅ Done (2026-12-28) — released as 2.4.0, Windows stacking fix in 2.4.1. Hardware and platform checks pending. | [phase-15-custom-groups.md](archive/phases/phase-15-custom-groups.md) |

**Running a phase:** open a new Claude Code session in this repo, open the phase file, copy the
text in its **Prompt** block, paste it, send. Run phases in order, one per session.

## General prompts

**Resume / orient** — start of any new session:

```text
Read CLAUDE.md, docs/PROGRESS.md and docs/BACKLOG.md. Summarize (in Persian) where the project
stands, what was decided, and what the next step is. Then wait for my instructions.
```

**Change or bug** — anything small that doesn't need its own phase:

```text
<Describe the change or bug here, with screenshots or exact steps if possible.>

Follow CLAUDE.md. Check the decisions in docs/PROGRESS.md before changing behaviour and tell me if
the request conflicts with one. Add or update tests where logic changes, run `npm run check`, and
for UI changes run `npm run screenshot` and review the PNGs; if the README images are affected,
also run `npm run screenshot:readme` and review docs/images. Finally update docs/PROGRESS.md
(session log, decisions, known issues) and docs/BACKLOG.md if an item is affected.
```

**Plan a new phase** — for a bigger feature; creates a new plan file, doesn't implement it:

```text
I want to add: <describe the feature>.
Read CLAUDE.md, docs/PROGRESS.md and docs/BACKLOG.md. Research what's needed, then create
docs/phases/phase-<next number>-<slug>.md from docs/phases/_TEMPLATE.md (goal, background, scope,
out of scope, technical notes, acceptance criteria, manual test checklist, prompt). Add it to the
Phases table in docs/BACKLOG.md. Don't implement anything yet — show me the plan in Persian first.
```

## Ideas (unscheduled)

Move an idea into a phase file (with the "Plan a new phase" prompt) when it's time to build it.

- One combined card with every account's limits (Phase 7 gives each account its own window);
  per-window look settings (size and theme are global, Custom groups can override opacity). (No claude.ai sign-ins — D28.)
- Weekly usage history sparkline (Claude Desktop's `plan-usage-history.json` keeps 30 days of
  samples; `desktop-source.ts` already parses it).
- More providers next to Claude and ChatGPT (Phase 12): Gemini, Cursor, GitHub Copilot — each only
  through the user's own, official tool (D89's rule), never a login of the app's own.
- Persian (fa) UI with RTL layout and a language setting.
- "Hide from screen capture" option (`win.setContentProtection`) for screen sharing.
- Tray-only / menu-bar-only mode (no overlay).
- Extract the rest of the pure window-position math from `window.ts` (reachability, default corner)
  into `window-core.ts` and unit-test it (the resize placement is there since D44).
- Show which limit is binding (`is_active`) once its meaning is confirmed.
- Code signing: a Windows certificate (no SmartScreen warning) and an Apple Developer ID with
  notarization (no "Open Anyway" step). SignPath.io signs open-source Windows builds for free.
- Findability (D59; About text, topics, social preview and the website — Phase 9 — done): README top
  with a tagline in search words, a GIF, badges and a short "why this one"; Google Search Console
  for the website (owner); winget and Scoop
  manifests; PRs to awesome lists (awesome-claude-code, awesome-electron); launch posts
  (r/ClaudeAI, r/ClaudeCode, Show HN, a dev.to article, a Persian one on Virgool).
- Website: WebP images (~⅓ of the PNGs' 2.5 MB), a short demo video or GIF in the hero, a
  Persian page (with the Persian UI).
- arm64 builds for Windows and Linux.
- Pace forecast in the compact pill and the tray tooltip (today only in the expanded card).
- Warn before a Claude sign-in ends: Claude Code's `refreshTokenExpiresAt` (in `.credentials.json`,
  already read) is the date its "this sign-in ends between …" notice names (D111); a quiet line on the
  card and the tray card a few days before, with *Sign in*, would spare the sudden *Sign in again*.
- Change the global shortcuts from the menu (today only in `settings.json`, D37); on Wayland,
  global shortcuts through the GlobalShortcuts portal.
- A manual "build only" trigger (`workflow_dispatch`) for the release workflow, to test CI without a tag.
- Updates: a menu switch to turn automatic checks off (the "update ready" dot is done, D56); delta
  downloads (upload `*.blockmap`, drop `disableDifferentialDownload`); real macOS
  auto-update once there is an Apple Developer ID (zip target + signing + notarization in CI);
  deb auto-update through electron-updater's `DebUpdater` (asks for the admin password).
- Report the Electron login-item bug (paths with spaces) upstream; drop the `reg.exe` workaround
  once it is fixed (D18).
