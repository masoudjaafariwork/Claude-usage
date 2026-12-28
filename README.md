# Claude Usage

A small always-on-top desktop overlay that shows your **Claude and ChatGPT plan usage limits**:
current session, weekly limits, per-model weekly limits and this week's split by app. It shows the
same numbers as *Claude → Settings → Usage* (and ChatGPT's Codex usage page) and refreshes them
automatically, each account in a window of its own. Put it anywhere on any monitor.

It has no sign-in of its own: every account you add is signed in by your own Claude Code (or, for
ChatGPT, your own Codex) through your browser, into a folder of its own — the overlay never uses
the sign-in your terminals and editors already have, so nothing you do there changes it. Claude
Code not installed yet? One button installs it with Anthropic's own installer and signs it in. No
claude.ai login in the app, no telemetry.

Use ChatGPT too? **Your ChatGPT plan's Codex limits** — 5-hour and weekly windows, per-model
limits, banked resets — get a card of their own, read through your own Codex
([ChatGPT limits](#chatgpt-limits-through-codex)).

Windows · macOS · Linux — Electron + TypeScript. **Website:**
[masoudjaafariwork.github.io/Claude-usage](https://masoudjaafariwork.github.io/Claude-usage/)
([فارسی](https://masoudjaafariwork.github.io/Claude-usage/fa/))

<p><img src="docs/images/social-preview.png" alt="Claude Usage overlay — a Claude card and a ChatGPT pill" width="800"></p>

<sub>Screenshot uses mock data.</sub>

## Features

- Frameless, transparent, always-on-top card. Drag it anywhere, right up to the screen edge; its
  position is remembered, and **Move to display** sends it to another monitor.
- **Virtual desktops of its own** (one monitor?): menu → *Show on desktops…* puts the overlay on just
  the desktops you tick, so it doesn't cover your work — switch to one of them to see your usage. Each
  account's window can have its own desktops. By default it is on every desktop
  ([below](#virtual-desktops)).
- Session ring with reset countdown, weekly bars, per-model limits, weekly split by app
  (Claude Code / Chats / Cowork …), and extra-usage credits when enabled.
- Compact pill mode for a minimal footprint: the session plus the weekly limits you pick (menu →
  *Compact mode shows*; all are on by default), each with the time until it resets in small type
  ("in 2h 17m", "in 4d 17h"), with its own refresh button.
- Shows **which account** the numbers belong to: the e-mail it is signed in with, after the
  product's mark — Claude's spark or OpenAI's knot — so a Claude and a ChatGPT window of the same
  e-mail differ at a glance (on the card also a Team, Enterprise or workspace name; in the compact
  pill a small line under the rings). Menu → *Show account* hides it, e.g. while you share your screen.
- **Several Claude Code accounts**: sign in to as many as you like — each gets a Claude Code config
  folder of its own (or add one you already use with `CLAUDE_CONFIG_DIR`, e.g. one VS Code per
  account). Switch between them in menu → *Claude Code account*, or give each account **a window of
  its own** and see them all at once, closing any one on its own; **Remove folder** takes any
  account out again ([below](#several-claude-code-accounts)).
- **[Groups](#groups)** bring related accounts together. Keep the automatic frame per provider,
  mix Claude and ChatGPT in named groups, or move every card freely. Drag a frame to move its
  cards together and drag a card within the frame to reorder it.

  <img src="docs/images/overlay-group.png" alt="A group: two Claude accounts as compact pills, stacked in one frame with the header “Claude · 2 accounts”" width="402">
- **ChatGPT limits too**: *Sign in to ChatGPT* (on a new window, or menu → *ChatGPT account* → *Add
  account (sign in)…*) shows
  the 5-hour and weekly limits of your ChatGPT plan (shared by Codex, ChatGPT Work, ChatGPT for
  Excel and Workspace Agents), per-model limits, credits and **banked resets**, with the same
  rings, pace forecast and alerts. Read through your own Codex; several ChatGPT accounts work like
  several Claude accounts ([below](#chatgpt-limits-through-codex)).
- **One tray / menu-bar icon** (the app's icon). Point at it and a small card lists **every account**
  with each limit's percentage, the time left until it resets and the clock time of the reset —
  without opening an overlay (Windows, macOS; on Linux the same list is the icon's tooltip). With
  many accounts the card stays within the screen and scrolls: move the mouse onto it and it stays
  open.

  <img src="docs/images/tray-card.png" alt="The tray card: a Claude account with its session and weekly limits and a ChatGPT account with its 5-hour and weekly limits, each with a bar, the percentage, the time left and the clock time of the reset" width="386">
- **Notifications** when a limit reaches 75 %, 90 % and 100 % — once per limit and usage window —
  and, optionally, when it resets (menu → *Notifications*). Clicking one brings up the overlay.
- **Pace forecast**: "At this pace: limit in ~1h 15m" under the session (and a weekly limit) when
  your recent usage would hit 100 % before the reset.
- **Lock (click-through)**: clicks go straight to the window underneath, so the overlay never gets
  in the way. Unlock from the tray menu or with the keyboard.
- **Global shortcuts**: `Ctrl+Alt+U` shows/hides the overlay, `Ctrl+Alt+Shift+U` locks/unlocks it
  (`⌘⌥U` / `⌘⌥⇧U` on macOS).
- **Size** 90–150 % (menu → *Size*, or `Ctrl` `+` / `-` / mouse wheel over the overlay) and a
  **theme**: dark (default), light, or the same as your system (menu → *Theme*).
- **Opacity** 50–100 %: a see-through overlay fades to fully opaque while the mouse is over it, and
  back when the mouse leaves.
- Refreshes every 3 minutes (1–10 min configurable), right after a limit resets, and when the
  computer wakes up or is unlocked; the refresh button does it at once.
- Two data sources: the account's **Claude Code** sign-in, and the **Claude desktop app**'s own
  usage history as a fallback for the same organization (no extra sign-in). Menu → *Source* picks *Auto*, *Claude Code only* or
  *Claude Desktop only*; the footer says where the numbers came from.
- Optional **Launch at login**.
- **Updates itself** from this repository's GitHub Releases: a new version downloads in the
  background and installs when you quit, or right away with *Restart to update* (Windows installer,
  Linux AppImage). The macOS app, the portable exe and the deb package tell you about a new version
  and open its download page.
- Keeps showing the last known data (clearly marked) when you're offline or the sign-in has expired.
- **Sign in with one button**: the first window says *Sign in to see your limits*. **Sign in to
  Claude** opens a terminal where your own Claude Code signs in through your browser (it offers to
  install Claude Code first when it isn't there); **Sign in to ChatGPT** opens ChatGPT's sign-in
  page through your own Codex. The numbers appear as soon as it's done. *Add account (sign in)…*
  adds another account the same way, in a window of its own ([below](#signing-in)).
- **Keeps the sign-in fresh**: when an account's Claude Code sign-in expires because you haven't
  used Claude Code for a while, the overlay lets Claude Code renew it in the background — no prompt
  is sent, and you don't have to open Claude Code. If that doesn't bring it back, the card says
  **Sign in again** with one **Sign in** button (your browser, as at the start).
- A small diagnostic log with secrets removed (menu → *Open logs folder*).

## How it works

Every Claude account in the overlay has a **config folder of its own** (`~/.claude-account-1`,
`-2`, …), made when you sign in to it. **Claude Code** signs in with that folder
(`CLAUDE_CONFIG_DIR`) and stores the sign-in there: on Windows and Linux in
`<folder>/.credentials.json`, on macOS as the Keychain item
`Claude Code-credentials-<hash of the folder>`. The overlay reads it to ask Anthropic's servers for
your usage, the same way the Settings → Usage page does. The command-line `claude` or the Claude
Code extension for VS Code (which ships its own copy of Claude Code) is enough to run it.

The overlay **never uses Claude Code's own folder** (`~/.claude`) — the sign-in your terminals and
VS Code use. Signing in or out there doesn't change the overlay, and the overlay's sign-ins don't
change your editor.

- The token is **only read, never modified or refreshed** by the overlay. Refreshing would log
  Claude Code out.
- The token goes only to `api.anthropic.com`. There is no telemetry and no third-party server; the
  only other requests are the update checks to github.com ([Updates](#updates)).
- If Claude Code's sign-in expires (after ~8 h without use), Claude Code renews it itself — the
  overlay starts it for that in the background ([Signing in](#signing-in)) and recovers within
  seconds.
- The account it shows (e-mail, name, organization) comes from Claude Code's settings file
  `.claude.json` in the account's folder, which holds no secrets.
- You can also add a folder you already use with `CLAUDE_CONFIG_DIR` (see
  [Several Claude Code accounts](#several-claude-code-accounts)).

**Claude desktop app (fallback).** While it runs, the Claude desktop app writes your plan usage to
`plan-usage-history.json` in its own data folder about every 15 minutes. In *Auto* mode, when
Claude Code's sign-in is missing or expired, the overlay shows the newest sample from that file if
it is at most 20 minutes old ("via Claude Desktop · as of 14:32"). It only reads that one file — no
sign-in, no network — and never touches the desktop app's own sign-in. The file has no reset
times and no weekly split by app, so those parts are left out. The desktop app pauses its
sampling while the computer is idle or locked. The desktop app has a single sign-in and its samples
name only an organization, so they are used only when that is the organization of the Claude Code
account you're looking at — never another account's numbers. It fills gaps for an account you
have signed in to; on its own it doesn't make one.

The overlay never offers a claude.ai sign-in of its own: Anthropic does not allow third-party apps
to offer Claude.ai login or to store claude.ai session tokens. Signing in always happens in Claude
Code's own sign-in, in your browser ([Signing in](#signing-in)).

### ChatGPT limits through Codex

<img src="docs/images/overlay-chatgpt.png" alt="The ChatGPT card: 5-hour limit with a pace forecast, the weekly limit, a per-model limit and a banked reset" width="312" align="right">

A ChatGPT plan's Codex allowance has the same shape as Claude's limits: a **5-hour window** and a
**weekly window**, shared by Codex, ChatGPT Work, ChatGPT for Excel and Workspace Agents, sometimes
with a separate limit for one model, plus credits and **banked resets** (a full reset of both
windows you can redeem in ChatGPT). These are the numbers ChatGPT shows at
`chatgpt.com/codex/settings/usage`; regular ChatGPT chats aren't part of them.

- **Sign in to ChatGPT** on a new window (or menu → *ChatGPT account* → *Add account (sign in)…*):
  the overlay makes a Codex folder of its own for the account (`~/.codex-account-1`, `-2`, …), and
  your Codex opens ChatGPT's sign-in page in your browser; Codex stores the sign-in in that folder.
  When Windows keeps the port Codex's browser sign-in needs (1455) reserved, the overlay asks
  first: **Free the port** (once, with Windows' administrator prompt; no restart), or sign in with a
  one-time code instead — the overlay shows the code, copies it and opens the page that takes it.
  The overlay never uses Codex's own folder (`~/.codex`) — the sign-in of your Codex app, command
  line and editors. A ChatGPT card's accent is periwinkle instead of coral; the title says
  *ChatGPT Usage*. *ChatGPT account* → pick one switches a window to it.
- The overlay reads them through **your own Codex** — the Codex app, the `codex` command-line tool
  or the Codex extension for VS Code (also in Cursor, Windsurf, VSCodium). Every 3 minutes it starts
  `codex app-server` hidden, asks it for the account (`account/read`) and the limits
  (`account/rateLimits/read`) — the interface OpenAI documents for apps that integrate Codex — and
  closes it again (2–3 s). **Codex uses and renews its own ChatGPT sign-in for that**; the overlay
  never reads `auth.json`, never sees a ChatGPT token, sends no prompt and starts no session.
- **Signed out?** *Sign in* on the card asks Codex for ChatGPT's sign-in page again, for that
  account's folder. **No Codex?** *Get Codex* opens OpenAI's Codex page.
- **Several ChatGPT accounts** = several Codex folders (`CODEX_HOME`): each *Add account (sign in)…*
  makes the next folder, signs it in through your browser and gives it a window of its own; *Add
  Codex folder…* adds a `CODEX_HOME` you already use for another account (not `~/.codex`). Start
  the app with `--codex-home=<folder>` to show that account, as with `--claude-config-dir`.
- **Codex's session logs as a fallback.** Codex writes your limits into the session logs of the
  account's folder (`<folder>/sessions/…`) while you work with it. In *Auto*, when Codex can't answer (too old, not
  signed in), a record at most 20 minutes old of the same account is shown ("via Codex's logs · as
  of 14:32"). Menu → *Source* → *Codex session logs only* uses only them: no process, no network,
  older records shown with their time. Only the limit records are read — never your prompts.
- Notifications of a ChatGPT card start with "ChatGPT ·"; its card and pill show OpenAI's mark in
  front of the e-mail (a Claude card: Claude's mark).

> The usage endpoints are not official public APIs. They can change without notice. This project is
> not affiliated with Anthropic or OpenAI. Claude is a trademark of Anthropic, ChatGPT and OpenAI are
> trademarks of OpenAI; their marks only show which service an account belongs to (path data from
> [Simple Icons](https://simpleicons.org), CC0, and [LobeHub Icons](https://github.com/lobehub/lobe-icons), MIT).

## Requirements

- [Claude Code](https://docs.claude.com/en/docs/claude-code) — either the `claude` command-line
  tool or the Claude Code extension for VS Code (or Cursor, Windsurf, VSCodium) — and a Claude Pro,
  Max, Team or Enterprise account to sign in with. Not installed yet? *Sign in to Claude* offers to
  run Anthropic's installer for you, then signs in ([Signing in](#signing-in)). The free plan doesn't
  include Claude Code.
- Optional: the Claude desktop app (Windows / macOS), running — it fills gaps for a signed-in
  account of the same organization (up to ~20 minutes old, without reset times).
- For ChatGPT limits: a ChatGPT plan and [Codex](https://developers.openai.com/codex) — the Codex
  app, the `codex` command-line tool or the Codex extension for VS Code. *Sign in to ChatGPT* signs
  an account in through your browser.
- Node.js 22+ only if you run from source.

## Install

Download the file for your system from the
[Releases page](https://github.com/masoudjaafariwork/Claude-usage/releases). The builds are not
code-signed, so every OS shows a warning the first time.

**Tested on Windows 11.** The macOS and Linux builds are made by the same release workflow but
haven't been tried on a real Mac or Linux machine yet — if something doesn't work there, please
open an issue.

> **Coming from 0.1.0?** That prerelease was called *Claude Usage Overlay*. From 0.2.0 the app is
> called *Claude Usage* and installs as a separate app: uninstall *Claude Usage Overlay* first
> (Settings → Apps; this also removes its launch-at-login entry). Settings are not carried over.

### Windows 10 / 11

- **Installer** — `Claude-Usage-Setup-<version>.exe`. Installs for your user only (no admin
  rights), adds a Start menu shortcut and starts the overlay. Uninstall from *Settings → Apps*.
- **Portable** — `Claude-Usage-<version>-Portable.exe`. One file, no installation; keep it
  anywhere (e.g. Desktop). It starts a little slower because it unpacks itself on every start.
- SmartScreen may say *"Windows protected your PC"*: click **More info → Run anyway**.

Both versions keep their settings in `%APPDATA%\Claude Usage` (menu → *Open settings
folder*), so they share them. Only one copy runs at a time.

### macOS (Apple Silicon and Intel)

- `Claude-Usage-<version>-arm64.dmg` for Apple Silicon (M1 and later),
  `…-x64.dmg` for Intel Macs. Open it and drag the app to *Applications*.
- The app is ad-hoc signed but not notarized by Apple. On first launch macOS blocks it: open
  **System Settings → Privacy & Security** and click **Open Anyway** (macOS 14 and older: right-click
  the app → *Open*). Or run once in Terminal:
  `xattr -dr com.apple.quarantine "/Applications/Claude Usage.app"`
- The app lives in the menu bar (no Dock icon). When macOS asks for Keychain access, choose
  **Always Allow**.

### Linux (x64)

- **AppImage** — `chmod +x claude-usage-<version>-x86_64.AppImage`, then run it. It needs
  FUSE 2 (`sudo apt install libfuse2t64` on Ubuntu 24.04+, `libfuse2` on older releases). If it
  exits with a sandbox error (Ubuntu 24.04+), start it with `--no-sandbox`.
- **deb** (Debian / Ubuntu) — `sudo apt install ./claude-usage_<version>_amd64.deb`.
- On GNOME the tray icon needs the AppIndicator extension.

## Using it

- **Move:** drag the card, also onto another monitor. Menu → *Reset position* puts it back in the
  top-right corner of the main screen.
- **Buttons:** the card has *Refresh now*, *Compact view* and **⋯** (the menu); the compact pill has
  *Refresh now* and *Expand*. While several windows are open (one per account), each also has a
  **×** that closes it.
- **Menu:** the ⋯ button, right-click on the overlay, or the tray icon (with several windows open,
  the tray menu is about all of them). It has show/hide, lock
  (click-through) and refresh now; the data source, the Claude Code and ChatGPT accounts (sign in,
  add or remove folders, a window per account); compact mode and which limits the pill shows, show account, always on top,
  size, opacity, theme, refresh interval, show on desktops, grouping, move to display (with more than one
  monitor) and reset position; notifications (with a test notification), keyboard shortcuts and launch at login; the
  settings and logs folders, check for updates, about, restart and quit. *Sign in to Claude Code…*,
  *Install Claude Code…* (and, for an expired sign-in, *Open Claude Code*) shows up when an account needs it, and *Restart to
  update* at the top when an update is ready.
- **Keyboard:** `Ctrl+Alt+U` shows/hides the overlay and `Ctrl+Alt+Shift+U` locks/unlocks it from
  any app (`⌘⌥U` / `⌘⌥⇧U` on macOS). Menu → *Keyboard shortcuts* switches them off. To use other
  keys, edit `toggleShortcut` / `lockShortcut` in `settings.json` (menu → *Open settings folder*)
  with the app closed, e.g. `"toggleShortcut": "CommandOrControl+Shift+F9"` (a modifier is
  required). With the overlay focused, `Ctrl` `+` / `-` / `0` or `Ctrl` + mouse wheel change its
  size.
- **Tray:** one icon for the app. Point at it to see every account's limits and reset times in a
  small card; on Windows/Linux, left-click shows or hides the overlays, right-click opens the menu.
  On macOS, click the menu-bar icon for its menu.

### Virtual desktops

With a single monitor the overlay can live on desktops of its own.

- **Windows 10 / 11:** menu (⋯, right-click or the tray) → **Show on desktops…** opens a small panel
  with a row for each overlay window (one per account) and a checkbox for *All desktops* (the
  default) and for every desktop in Task View's order, with the name you gave it and *current* under
  the one you're on (only one desktop? `Win+Ctrl+D` adds one). It stays open while you tick; `Esc`,
  ✕ or a click elsewhere closes it. Untick the desktops where you don't want an overlay — say, one
  account on desktops 1 and 2, the other only on 3. Ticking every desktop is *All desktops* again; a
  window's last desktop stays ticked (it can't be on none).
- On one desktop the overlay lives there (`Win+Ctrl+←/→` or Task View to see it); on several it comes
  along when you switch from one of them to another (it shows up a moment after the switch) and stays
  behind when you switch to a desktop that isn't ticked. It keeps its desktops after hiding and
  showing it and after a restart.
- **A taskbar button** shows up on the desktop the overlay is on (unless it is on all desktops):
  Windows ties a window to one desktop through its taskbar button — which is also why an overlay on
  several desktops is moved along with you rather than shown on them all at once. Clicking it brings
  the overlay up, and you can drag the overlay to another desktop in Task View — the overlay
  remembers where you put it. *All desktops* takes the button away again.
- A **tray click or `Ctrl+Alt+U` on another desktop** never hides an overlay you can't see: it takes
  you to the overlay's desktop — when Windows allows it (right after you've typed or clicked in
  another app it may refuse; then nothing changes, and `Win+Ctrl+←/→` gets you there).
- If one of its desktops is removed, Windows moves the overlay to a neighbouring one, and the
  overlay keeps that one instead.
- **macOS:** *All desktops* or *Only this desktop* (the Space you're on when you pick it; after a
  restart, the Space that is active then). **Linux:** the same with workspaces on X11; on Wayland
  the desktop environment decides (e.g. a window rule in KDE Plasma).

The desktop list comes from Windows' own registry values (read only), and the overlay is placed with
Windows' documented virtual-desktop API, called in the app itself through
[koffi](https://koffi.dev/) (Electron has no virtual-desktop API on Windows).

### Signing in

The overlay never signs in by itself and never sees your password. Signing in is done by **your own
Claude Code** (unmodified), in **your browser** — the same sign-in as `claude` → `/login`, but always
into a config folder the overlay makes for that account, never into Claude Code's own `~/.claude`:

- **The first window** says *Sign in to see your limits*. **Sign in to Claude** makes the folder
  (`~/.claude-account-1`, then `-2`, …) and opens a terminal running `claude auth login` with it.
  Claude Code opens your browser; sign in there. If the browser doesn't open, the terminal shows a
  link, and a code to paste if it asks for one. The numbers appear in that window as soon as Claude
  Code has stored the sign-in — no restart. If you close the terminal (or nothing happens for 15
  minutes), the empty folder is removed again. (*Sign in to ChatGPT* does the same through Codex,
  [above](#chatgpt-limits-through-codex).)
- **Nothing installed yet** — *Sign in to Claude* first shows what will happen, then opens a
  terminal that runs Anthropic's official installer (`irm https://claude.ai/install.ps1 | iex` on
  Windows, `curl -fsSL https://claude.ai/install.sh | bash` on macOS / Linux; it installs for your
  user, no admin rights) and then signs the new Claude Code in. Claude Code needs a Pro, Max, Team
  or Enterprise plan.
- **Another Claude account** — menu → **Claude Code account** → **Add account (sign in)…**: the
  same, in a window of its own. To use that account in a terminal or VS Code too, set
  `CLAUDE_CONFIG_DIR` to its folder.
- **Signed out** — a card whose folder has no sign-in (any more) says *Not signed in to Claude
  Code*; **Sign in** signs that folder in again.
- **Kept fresh in the background** — Claude Code's sign-in expires after about 8 hours without use.
  When that happens, the overlay runs your Claude Code hidden with its built-in `/usage` command
  (`claude -p "/usage" --no-session-persistence`, for that account's folder). That command only
  shows your usage — it is handled inside Claude Code and **never sent to the model**, and no
  session is saved — and on the way Claude Code renews its own sign-in; the overlay then shows
  fresh numbers ("Renewing sign-in…" meanwhile). At most once per 30 minutes per account, less often
  after failures (1 h … 12 h). When Claude Code can't reach Anthropic — offline, right after waking
  up, a VPN reconnecting — that isn't a failure: the card says **Can't reach Anthropic** instead of
  asking you to sign in, and the next try comes after 2, 4, 8, 16, then every 30 minutes. It needs
  Claude Code 2.1.283 or newer. Menu →
  **Claude Code account** → **Renew sign-in automatically** switches it off. If Claude Code ever
  answers with something that isn't `/usage` output, renewal stops for that account (the menu and
  the log say so) until Claude Code is updated or the switch is turned on again.
- **Sign in again** — when the background renewal doesn't bring an expired sign-in back (or can't
  run: Claude Code too old, the switch off), the card asks you to **Sign in** again — one
  button, your browser. Menu → *Open Claude Code* is still there for letting Claude Code try in front
  of you.

### Launch at login

Tick **Launch at login** in the menu. You can also see or switch it off in the OS: *Task Manager →
Startup apps* (Windows), *System Settings → General → Login Items* (macOS), or
`~/.config/autostart/claude-usage.desktop` (Linux). The overlay respects it when you switch
it off there. The option only works in the installed app, not with `npm start`.

### Several Claude Code accounts

Claude Code keeps an account's sign-in in its config folder: the folder in the `CLAUDE_CONFIG_DIR`
environment variable, or `~/.claude` without it. Every account of the overlay is such a folder —
made by *Add account (sign in)…*, or one you already run an account with, for example a VS Code per
account, each started from a script that sets `CLAUDE_CONFIG_DIR`. The overlay shows any of them,
in one window you switch or in a window per account:

- Menu → **Claude Code account** → **Add folder…** and pick the account's config folder (the one
  `CLAUDE_CONFIG_DIR` points to; it contains `.claude.json`). Claude Code's own `~/.claude` isn't
  taken: that sign-in stays your editor's. The menu lists every account by e-mail and folder; click
  one to switch. An added folder opens in a window of its own. **Remove folder** takes any of them out — its window closes (the last one stays,
  without an account) and the overlay forgets its cached numbers; the folder itself stays on disk.
- **A window per account:** menu → **Claude Code account** → **Open in its own window** → pick an
  account. In [Auto](#groups), two open Claude accounts share a frame by default.
  Each window shows its own account’s numbers,
  e-mail and warnings. While more than one is open, each has a **×** button (and *Close this
  window* in its menu; Alt+F4 works too) that closes just that one; the last window can only be
  hidden. A window's menu (⋯ or right-click) is about that window: switching its account, compact
  mode and moving it. Size and theme are global. [Custom groups](#groups) also have their own
  visibility, lock and opacity controls. The tray
  menu is about all windows: a checkbox per account opens or closes its window, and compact mode,
  refresh and position act on every one. **Point at the tray icon** to see every account at once —
  each limit's percentage and reset time in one small card. Notifications name the account.
- Each account keeps its own last data, pace forecast and notifications. The overlay starts with
  the windows and accounts you had last.

- Each open window checks its own account's usage (one small request per account per refresh
  interval); an account without a window costs nothing.
- Or pick the account from the command line — also when the overlay is already running:
  `"Claude Usage.exe" --claude-config-dir="D:\Work\claude-config"`. If that account has a window of
  its own, the overlay just shows up; otherwise the window without an account, or else the main
  (first) window, switches to it. Put it in the account's own script,
  next to the line that starts its VS Code:

  ```bat
  @echo off
  set "CLAUDE_CONFIG_DIR=D:\Work\claude-config"
  start "" "%LOCALAPPDATA%\Programs\claude-usage\Claude Usage.exe" --claude-config-dir="%CLAUDE_CONFIG_DIR%"
  code --user-data-dir "D:\Work\VSCode-Profile" --extensions-dir "D:\Work\VSCode-Profile\extensions"
  ```

- **Add account (sign in)…** does all of this in one step for a new account: a new folder, the
  sign-in in your browser, a window of its own ([Signing in](#signing-in)).
- **Open Claude Code** (in the menu when that account's sign-in has expired) opens a terminal that runs
  `claude` with that folder, so Claude Code renews the right account; **Sign in** signs that folder
  in. Both need the `claude` command or the Claude Code extension for VS Code installed. Background
  renewal also runs with each account's own folder.
- The Claude desktop app fills gaps only for the account it is signed in to (see
  [How it works](#how-it-works)).

### Groups

Choose **Grouping** in the tray or any card’s ⋯ or right-click menu. The change takes effect
immediately. The app remembers the mode and keeps the Auto and Custom arrangements separately.

- **Auto** (default) brings two or more open accounts of the same provider into one frame.
  Use **Group Claude windows** or **Group ChatGPT windows** to choose **Stacked, one under another**,
  **Side by side** or **Off** for that provider. A single remaining card is free. **Ungroup** on
  an Auto frame turns grouping off for that provider. Drag a card to reorder it. Even if you
  drop it outside, it snaps back into a slot in its own provider’s frame.
- **Free** releases every card where it is. Move them independently and switch back whenever you like.
- **Custom** restores your named groups. On the first switch all cards are free. You can mix
  providers, have several groups for one provider, or keep just one card in a frame.

#### Set up Work and Personal with five accounts

1. Choose **Grouping → Custom**. On your work Claude card, open **Grouping → Create New Group…**,
   type **Work** and press Enter. On your work ChatGPT card, choose **Grouping → Move to Group → Work**.
2. Open **⋯** on the Work frame and choose **Side by side**.
3. On a second Claude card, create **Personal**. Move a third Claude card into Personal and
   leave the default stacked layout. Leave the fifth card unassigned so it moves independently.

<img src="docs/images/overlay-work.png" alt="Work with Claude and ChatGPT usage side by side in one frame" width="648">

#### Change the arrangement

- **Move to Group** appends the card to its destination. The current group is checked.
  **Remove from Group** leaves the card open. If the remaining frame covers its slot,
  the app looks for a free spot on that display. Drag to open space to pick the exact spot.
  Closing a card keeps its assignment and order for reopening. Forgetting the account
  removes its assignment.
- Use **Custom Groups** in the tray to create an empty group or manage any group, even when
  all its cards are closed. Its frame appears when the first member opens.
- In that list or on a frame’s ⋯ or right-click menu, choose **Rename Group…**, **Stacked, one
  under another**, **Side by side**, **Grid** or **Ungroup**. Enter saves a name and Escape cancels.
  **Ungroup** deletes the group and its assignments, including closed ones. Open cards keep
  their account data. A collapsed group uses its expanded layout at the header. If a card
  finishes resizing later and covers a neighbour, the app looks for a free spot.
- Names can repeat. Menus number matching labels, including long names that look the same
  when shortened. Renaming a group keeps its members, position and preferences.

<img src="docs/images/group-editor.png" alt="Rename Group with Work selected for editing" width="344">

#### Change one group’s appearance and visibility

Open the frame’s **⋯** menu or choose **Custom Groups → the group name** in the tray.
The pictures show Work locked with two compact cards and Personal collapsed to its header.

<img src="docs/images/group-controls.png" alt="Work with a teal accent, two compact locked cards and 90% opacity" width="253">
<img src="docs/images/group-collapsed.png" alt="Personal collapsed to a violet header with the number of open accounts" width="328">

- **Accent Color** sets the header tint in either theme. **Group Opacity** offers 50–100%
  or **Inherit Global Opacity**. Point anywhere inside an unlocked group to make the frame
  and cards fully opaque together. A locked group stays at its chosen opacity.
- **Compact All** and **Expand All** update the individual views of the group’s open cards.
  You can still change any one of them afterward.
- **Collapse Group** leaves a movable header. Choose **Expand Group** to restore the layout,
  order and card sizes. **Hide Group** also hides the header. Usage checks and tray readings
  continue in both cases. Showing all overlays keeps these individual preferences.
- **Lock Group** lets clicks pass through that frame and its cards. The global lock still
  applies everywhere. Clearing it leaves individual group locks in place.
- To recover a group, use **Custom Groups** in the tray and select its name. Choose
  **Show Group**, **Expand Group** and **Unlock Group** as needed, reopening the menu for
  each action. Clear **Lock (click-through)** too if enabled. If no cards are open, reopen an
  assigned account. Group preferences survive a restart and apply only in Custom mode.

#### Drag cards between groups

In **Custom**, aim the **centre of the card** inside a visible, expanded, unlocked frame,
including its header, padding and gaps. Drag the header itself to move the whole group. **Move to display** and
**Reset position** also move the frame as a unit.

- Drag a free card into Work to join it, or drag a card from Personal into Work to transfer it.
  Both frames refit. Compact and expanded cards keep their views.
- In **Stacked**, aim at the top half of a card to insert before it or the bottom half to
  insert after. In **Side by side** and multi-column **Grid**, use the left or right half
  of the slot. The exact middle goes before. A single occupied column works like Stacked.
- Within the same frame, drag to reorder. To detach, drop the card’s centre on open desktop
  space. The card stays open where you dropped it. If the last open card leaves, the frame
  disappears. Its settings and closed assignments remain under **Custom Groups** in the tray.
  A drop on a locked frame or a collapsed header alone returns the card to its group.
  **Move to Group** also works for hidden, collapsed, locked or empty destinations. A card
  joining a hidden or collapsed group disappears until you show or expand it.

If frames overlap, Windows uses the upper frame when it can determine their order. Otherwise
the last activated frame takes priority, with tray order breaking ties. On macOS and Linux
a pause of 400 ms can finish a move. Window managers can restrict positioning, especially
on Wayland. Use **Move to Group** and **Remove from Group** when dragging is unavailable.

Each frame shares one virtual desktop selection. The first open member sets it. Joining cards
inherit it and leaving cards keep it. Changing desktops for one member moves the entire group.
Different groups can use different desktops where the operating system supports them.

#### Arrange a Custom group in a grid

Choose **Grid** from the frame’s ⋯ or right-click menu, or from **Custom Groups** in the tray.
Each group starts with **two columns**. While Grid is selected, open **Grid Columns** to pick
1–40. The menu shows the saved count, even for an empty group. Switch to Stacked or Side by
side and back, change grouping mode or restart the app and that choice stays with the group.

<img src="docs/images/overlay-grid.png" alt="Five Claude and ChatGPT accounts in two columns, with two expanded cards above three compact cards" width="648">

Cards fill each row from left to right. With four columns selected and two accounts open,
the frame uses just two columns. Open three more and the fifth card starts the next row.
Each column fits its widest card and each row fits its tallest. Compact and expanded cards
keep their own sizes. The frame refits as usage details change.

Drag a card’s centre onto another cell to take that place. The other cards shift in order.
The empty end of the last row moves a card to the end. For example, with three cards in
two columns, drop a free card in the lower right to fill the row. Closing a card keeps
its assignment, and reordering keeps the shared desktops.

On a small display, a large grid can extend past the edge. Use **Reset position** in the tray
to recover the header. Try fewer columns for a wide grid, more for a tall one, compact cards,
a smaller **Size** or **Move to display**. The app keeps your column choice until you change it.

### Updates

The app looks for a new version on the
[Releases page](https://github.com/masoudjaafariwork/Claude-usage/releases) 30 seconds after it
starts and then every 6 hours (a small file from github.com; nothing is sent about you).

- **Windows installer and Linux AppImage:** the new version downloads in the background and is
  checked against its SHA-512 hash. When it is ready you get one notification, a small coral dot
  appears on the ⋯ button (and on the tray icon), and the menu starts with **Restart to update to
  v…**, marked with the same dot. Click it to update now, or just keep going — it installs
  quietly the next time you quit. Settings and position stay as they are.
- **macOS, the Windows portable exe and the deb package:** these can't replace themselves (the
  macOS app isn't signed with an Apple Developer ID; the portable exe isn't installed; a deb belongs
  to your package manager). You get a notification, the same coral dot appears, and the menu starts
  with **Update available (v…) — open download page**.
- **Check for updates** (menu, next to *About*) checks right away and tells you the outcome in a
  notification: up to date, downloading, or why the check failed.
- Versions before 1.0.0 have no updater: install 1.0.0 once by hand (it replaces 0.2.0 and keeps
  your settings).

## Run from source

```bash
npm install
npm start
```

It runs with your real data, like the installed app, and uses the same settings folder — quit the
installed app first (only one copy runs at a time). *Launch at login* and updates only work in the
installed app.

## Development

| Command | Purpose |
| --- | --- |
| `npm start` | Build and run with real data |
| `npm run start:mock` | Run with fake data |
| `node scripts/start.mjs --mock=critical` | Other scenarios: `normal`, `warning`, `critical`, `expired`, `no-credentials`, `rate-limited`, `offline`, `loading`, `via-desktop`, `desktop-unavailable`, `forecast`, `locked`, `other-account`, `update-ready`, `several-accounts` (two windows), `first-run`, `renewing`, `sign-in-again`, `leftover-sign-in`, `chatgpt`, `claude-and-chatgpt` (two windows), `chatgpt-sign-in`, `chatgpt-no-codex`, `chatgpt-logs`; add `--theme=light` or `--scale=1.5` to try those |
| `node scripts/start.mjs --mock=custom-groups` | After a build, try two mixed layouts and a free card. Custom mocks reset on each launch. |
| `node scripts/start.mjs --mock=custom-drag` | After a build, try dragging a free card into Work, moving it to Personal and dropping it on the desktop. |
| `node scripts/start.mjs --mock=custom-controls` | Recover locked Work, collapsed Personal and hidden Archive from the tray. Try `custom-folded` for header-only windows. |
| `node scripts/start.mjs --mock=custom-grid` | Five mock accounts in two columns. Try `custom-grid-3`, `custom-grid-four` (another frame and a free card) or `custom-grid-single` after a build. |
| `npm run screenshot` | Render every mock scenario (plus light-theme and size variants) to `screenshots/` |
| `npm run screenshot:readme` | Re-render the screenshots at the top of this README (`docs/images/`) |
| `npm run social-preview` | Render the image link previews show for this repository (`docs/images/social-preview.png`; upload it in the repository's *Settings → Social preview*) |
| `npm run site` | Preview the website (`site/`) at `http://localhost:4173/Claude-usage/` with the latest release's download links; `site:build` only builds `_site/`, `site:images` re-renders its overlay images, `site:shot` captures the page at 1280 / 1024 / 390 px into `screenshots/` |
| `npm run check` | Type-check and run unit tests |
| `npm run dist` | Build installers for the current OS into `release/` (`dist:win`, `dist:mac`, `dist:linux` for one OS) |
| `npm run make-icon` | Regenerate the app icon `build/icon.png` |
| `npm run release:check -- pre` | Release checks: `pre [version]` before tagging, `ci <version> [--wait]` for the tag's build, `post <version>` after publishing ([Releasing a new version](#releasing-a-new-version)) |

Installers are built with [electron-builder](https://www.electron.build/). A dmg must be built on a
Mac and the Linux packages on Linux; the release workflow does all three.

### Releasing a new version

Installed copies update from the **latest published, non-pre-release** GitHub Release and find the
installer through the `latest.yml`, `latest-mac.yml` and `latest-linux.yml` files attached to it.

1. Check: `npm run release:check -- pre 1.0.1` (on `main`, clean and up to date, tag still free,
   release settings intact; without a version it suggests one by Semantic Versioning from the
   commits since the last tag), then `npm run check`.
2. Bump the version (also updates `package-lock.json`) and commit:
   `npm version 1.0.1 --no-git-tag-version`, then
   `git commit -am "chore: release v1.0.1"`.
3. Push, tag and push the tag: `git push origin main`, then
   `git tag -a v1.0.1 -m "Claude Usage 1.0.1"` and `git push origin v1.0.1`.
4. GitHub Actions ([release.yml](.github/workflows/release.yml)) checks that the tag matches
   `package.json`, runs the tests, builds on Windows, macOS and Linux and attaches everything to a
   **draft** release (10–15 minutes; *Actions* tab, or `npm run release:check -- ci 1.0.1 --wait`).
5. On GitHub → *Releases*, open the draft and check the files: `Claude-Usage-Setup-<v>.exe`,
   `Claude-Usage-<v>-Portable.exe`, two `.dmg`, the `.AppImage`, the `.deb` and **`latest.yml`,
   `latest-mac.yml`, `latest-linux.yml`**. Edit the notes if you like, keep **Release label**
   on **None** (not *Pre-release*), then **Publish release**. GitHub marks the newest normal release
   as *Latest* by itself.
6. Installed copies find it within 6 hours, or at once via *Check for updates*. Publishing the
   release also rebuilds the [website](https://masoudjaafariwork.github.io/Claude-usage/), so its
   download buttons point at the new files ([pages.yml](.github/workflows/pages.yml)).
   `npm run release:check -- post 1.0.1` confirms it: the release is *Latest*, every file is there,
   each `latest*.yml` names the version and points at attached files, the website links to it.

In Claude Code, `/release` (the project skill in
[.claude/skills/release/](.claude/skills/release/SKILL.md)) runs these steps, updates the project
docs and drafts the release notes; publishing the draft stays a manual step.

Never delete or replace files of a published release: running copies may be downloading them, and
a changed installer no longer matches the hash in `latest.yml`. Fix a bad release with a new
version instead.

Project guide for AI-assisted development: [CLAUDE.md](CLAUDE.md). Status and decisions:
[docs/PROGRESS.md](docs/PROGRESS.md). Roadmap: [docs/BACKLOG.md](docs/BACKLOG.md).

## Troubleshooting

- **`claude` isn't found in a new terminal after *Install Claude Code***: Anthropic's installer puts
  Claude Code in `%USERPROFILE%\.local\bin` (`~/.local/bin` on macOS / Linux), and that folder may
  not be on your PATH yet. Add it to your user *Path* (Windows: *Edit environment variables for
  your account* → *Path* → *New* → `%USERPROFILE%\.local\bin`), then open a new terminal;
  `"%USERPROFILE%\.local\bin\claude.exe" doctor` tells you what Claude Code thinks is missing. The
  overlay finds Claude Code there without PATH, so signing in and renewal work either way.
- **"Sign in to see your limits"**: the window has no account yet — click **Sign in to Claude** or
  **Sign in to ChatGPT**. After updating from 1.9.0 or older, sign in once more: the overlay no
  longer shows the sign-in of Claude Code's and Codex's own folders (`~/.claude`, `~/.codex`).
- **Sign in / Install does nothing visible**: on Linux the overlay needs one of x-terminal-emulator,
  gnome-terminal, konsole, xfce4-terminal or xterm (it says so otherwise); run `claude auth login`
  yourself then. If Claude Code was installed while the overlay was running and isn't found, it is
  looked for again on every click — in `~/.local/bin`, npm's folder and, on Windows, WinGet's.
- **"Renewing sign-in…" and then "Sign in again"**: the background renewal didn't bring the sign-in
  back (it still tries again later, see [Signing in](#signing-in)); the log says why. Click **Sign
  in** — your browser opens and the numbers return as soon as you're done. Renewal needs Claude Code
  2.1.283 or newer — update it (`claude update`).
- **"No Claude Code on this plan"**: the account is on the free plan, which doesn't include Claude
  Code. Sign in with a Pro, Max, Team or Enterprise account.
- **The overlay vanished and nothing brings it back** (tray click, *Show overlay*, the shortcut):
  menu → *Restart Claude Usage*. Since 1.2.0 the app switches off Chromium's window-occlusion
  tracking on Windows — it hid the overlay for good after a full-screen capture overlay such as
  Win+Shift+S — and rebuilds its window or restarts itself if it still happens; the log says so.
- **The overlay goes behind other windows although *Always on top* is on** (Windows): update to
  1.3.0 or newer. Versions up to 1.2.0 lost their always-on-top state whenever the taskbar itself
  wasn't on top.
- **"Not signed in to Claude Code"**: that account's folder has no sign-in — click **Sign in**.
  Signing in from VS Code's Claude Code panel or `claude` → `/login` in a terminal doesn't help: that
  signs Claude Code's own `~/.claude` in, which the overlay doesn't use.
- **"No recent data from Claude Desktop"**: the desktop app isn't running, or the computer was idle
  (it doesn't sample then). Open it and use it for a moment; the overlay picks the new sample up
  within seconds.
- **ChatGPT card: "Codex isn't installed"** although you use Codex: the overlay looks for the `codex`
  command (also npm's copy), the Codex app (`%LOCALAPPDATA%\OpenAI\Codex\bin` on Windows,
  `/Applications/Codex.app` on macOS) and the Codex extension of VS Code, Cursor, Windsurf and
  VSCodium. Another place isn't found yet — please open an issue.
- **ChatGPT card: "Codex uses an API key"**: Codex is signed in with an OpenAI API key, which has no
  plan limits. *Sign in* switches that Codex folder to your ChatGPT account.
- **ChatGPT card: "This Codex is too old to report your limits"**: update Codex; meanwhile *Auto*
  shows the limits from Codex's session logs while you use Codex.
- **"Windows keeps ChatGPT's sign-in port closed"**, or *"failed to start login server … (os error
  10013)"*: Codex's browser sign-in listens on port 1455 of your computer, and Windows has reserved
  it — Hyper-V, WSL and Docker reserve ranges of ports, and they land on low ports when the dynamic
  port range starts at 1024 (`netsh int ipv4 show dynamicport tcp`; Windows' default is 49152).
  **Free the port** fixes it for good: with your OK in Windows' administrator prompt, the overlay
  stops Windows' NAT service (WSL and Docker networking pause for a few seconds), reserves port 1455
  for programs (an "administered" exclusion, which Hyper-V then leaves alone) and starts the service
  again. Or choose the one-time code — some ChatGPT workspaces don't allow it (*"Please contact your
  workspace admin to enable device code authentication"* on ChatGPT's page). If the port stays
  closed, set Windows' default range in an administrator terminal —
  `netsh int ipv4 set dynamicport tcp start=49152 num=16384` — and restart.
- **"Signed in, but Codex can't check the account"**, or a ChatGPT card saying *"workspace routing
  discovery failed"*: the sign-in worked, but right after it (and before every reading) Codex asks
  ChatGPT's servers about the account, and that request from Codex to chatgpt.com doesn't go
  through. Codex's own app and terminal show the same error then. The usual causes:
  - a VPN or proxy that your browser uses but Codex doesn't — switch the VPN to its whole-system
    (TUN) mode, or set `HTTPS_PROXY` (e.g. `http://127.0.0.1:<port>` of your proxy) as a user
    environment variable and restart Claude Usage (it passes it on to Codex). Codex can also follow
    the system proxy settings: put `[features]` and `respect_system_proxy = true` (two lines) into
    `config.toml` in the account's folder (`~/.codex-account-N`) — an experimental Codex option;
  - an antivirus that inspects secure (HTTPS) connections — turn that off for Codex;
  - a problem on OpenAI's side (*"Workspace routing is unavailable"*, HTTP 432) — it usually passes.

  The overlay keeps the account and shows its limits as soon as Codex gets through; no new sign-in
  is needed. (Up to 2.2.0 every attempt left a signed-in `~/.codex-account-N` behind: add one of
  them with *Add Codex folder…* and delete the others.)
- **"Couldn't check for updates"**: *No connection to GitHub* — check your connection, VPN or proxy
  (update checks use the system proxy settings too); *No update information on GitHub* — the latest
  release has no `latest*.yml`, or only pre-releases exist. The app tries again after an hour, or
  use *Check for updates*. Details are in the log.
- **The overlay covers part of my work (one monitor)**: give it virtual desktops of its own — menu
  → *Show on desktops…*, untick the desktops you work on (`Win+Ctrl+D` adds one), then switch to one
  of the others when you want to look ([Virtual desktops](#virtual-desktops)). Or lock it
  (click-through) and lower its opacity.
- **The overlay has a taskbar button now** (Windows): it isn't on all virtual desktops, and Windows
  needs the button to tie it to one. Menu → *Show on desktops…* → *All desktops* removes it.
- **"Show on desktop: Not available on this computer"** (Windows): the virtual-desktop calls failed
  (the log says why, e.g. on Windows Server without Task View); the overlay stays on every desktop.
- **A group is missing or only its header is visible.** Select *Grouping → Custom* and open
  *Custom Groups* in the tray. Check the open count. Reopen an assigned account if it is zero.
  Choose *Show Group* and then *Expand Group* if offered. Check *Show on desktops…* on Windows
  and use *Reset position* after disconnecting a monitor. The global shortcut preserves local
  hide and collapse settings.
- **The overlay ignores clicks**: it is locked (a lock icon replaces its buttons). Unlock it from
  the tray menu (*Lock (click-through)*) or press `Ctrl+Alt+Shift+U`. For an individually locked
  group use *Custom Groups → the group name → Unlock Group* too.
- **No notifications**: menu → *Notifications* → *Send a test notification*. If nothing appears,
  check Focus Assist / Do not disturb and the OS notification settings for *Claude Usage*
  (macOS asks for permission the first time). On Windows, notifications from `npm start` show
  properly only when the app has been installed once (its Start menu shortcut registers the name).
- **A shortcut doesn't work**: menu → *Keyboard shortcuts* says "in use by another app" when
  another program owns the keys; pick others in `settings.json`. On Linux under Wayland global
  shortcuts aren't available. On keyboard layouts where AltGr is Ctrl+Alt, `Ctrl+Alt+U` can block
  an AltGr character — change or disable the shortcut.
- **"Can't reach Anthropic"**: requests use your system proxy settings. Check your connection or VPN.
  It also shows when Anthropic refuses the connection itself (HTTP 403 — e.g. a VPN exit or a region
  it doesn't serve, often for a moment while a VPN reconnects): your sign-in is fine, and the overlay
  tries again by itself (an expired sign-in is renewed as soon as Anthropic answers). The log shows
  the refusal's reason next to the status.
- **macOS Keychain prompt**: choose *Always Allow* so the overlay can read Claude Code's sign-in.
- **Linux (GNOME)**: the tray icon needs the AppIndicator extension. On Wayland, always-on-top and
  window positioning depend on the compositor.
- **Anything else**: menu → *Open logs folder* → `claude-usage.log`. Tokens, cookies and e-mail
  addresses are removed before anything is written, so the log is safe to share.

## License

[MIT](LICENSE)
