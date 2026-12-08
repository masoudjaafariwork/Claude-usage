# Phase 12 — ChatGPT limits through the user's own Codex

| | |
| --- | --- |
| **Status** | ✅ Done (2026-11-29) — released as 1.7.1 (1.7.0 built, not published; 1.7.1 adds the products' marks, D97); fix D113 (sign-in with a one-time code when port 1455 is reserved) in 2.1.2, D115 (free port 1455 with one click) in 2.2.0, D117 (a sign-in Codex stored but couldn't check with OpenAI is kept, not released yet); browser sign-in to the end, a second ChatGPT account and macOS / Linux: owner's manual tests |
| **Depends on** | Phases 6–8 (accounts, a window per account, sign-in through the user's own tool) |
| **Size** | One Claude Code session (planned and built in the same session, at the owner's request: "do it the best way, show your best creativity") |

## Goal

The user can add a **ChatGPT account** and see its own limits in a window of its own, next to their
Claude windows: the ChatGPT plan's 5-hour and weekly Codex windows, per-model limits, credits and
banked resets — with the same rings, pill, pace forecast, notifications and tray ring as Claude's.

## Background

- The owner's request (2026-11-29): "add ChatGPT too — the user can add a ChatGPT account and see its
  own stats. Codex looks like the same thing to add."
- What a ChatGPT plan has to show: OpenAI's help article *Using Codex with your ChatGPT plan* (read
  2026-11-29): Codex is in every ChatGPT plan (Free and Go too); "Codex, ChatGPT Work, ChatGPT for
  Excel, and Workspace Agents use a shared allowance and credit pool"; the numbers are shown at
  `chatgpt.com/codex/settings/usage` and by Codex's `/status`; banked "full resets" refresh the
  5-hour and weekly windows. Regular chat usage isn't part of it — so "ChatGPT's limits" here are
  this allowance, which is also what the competitor CodexBar shows.
- How to read them without a login of our own (the spirit of D28 / D66): the user's own Codex. Its
  **app server** (`codex app-server`, JSON-RPC over stdio) is the interface OpenAI documents for
  products that integrate Codex; the OpenAI ChatGPT desktop app and the VS Code extension use it
  themselves (seen: `codex.exe … app-server` children of `ChatGPT.exe` and `Code.exe` on the owner's
  machine). `account/rateLimits/read` returns every limit bucket; Codex uses and renews its own
  ChatGPT sign-in for it. The direct REST endpoint (`chatgpt.com/backend-api/wham/usage` with the
  token from `auth.json`) is "not a public REST API with a compatibility guarantee" and would mean
  handling a ChatGPT token — rejected (D89).
- Research of this session: `docs/PROGRESS.md` → *Codex notes*.

## Scope

- [x] Account keys for ChatGPT accounts in the existing window list (`codex:default`,
      `codex:<CODEX_HOME>`), `settings.codexHomes`, `settings.codexSource`; a window can show a
      Claude or a ChatGPT account and switch between them (D91).
- [x] `CodexSource`: the user's Codex run hidden per poll — `initialize` → `account/read` →
      `account/rateLimits/read` → stdin closed (D89, D90).
- [x] `CodexLogsSource`: the newest `rate_limits` record of Codex's session logs, same account only,
      as Auto's fallback and as *Codex session logs only* (D92).
- [x] Parsing every bucket (main + per-model), plan names, banked resets, credits, workspace notices,
      spend control; tolerant, with fixtures of real answers (D94).
- [x] Sign-in through Codex's own `account/login/start` in the system browser; *Add account (sign
      in)…* with `~/.codex-account-N`; *Add Codex folder…*; *Get Codex* (D93).
- [x] Finding the user's Codex: command-line tool (also npm's), Codex app, editor extension (D95).
- [x] Card, pill, menus, tray, notifications for ChatGPT windows (D94); mock scenarios.
- [x] README, website, social preview, CLAUDE.md, Electron book.

## Out of scope

- ChatGPT chat message caps (no meter exists for them), Gemini, Cursor and other providers.
- Redeeming a banked reset or buying credits (the overlay only shows them; never calls
  `account/rateLimitResetCredit/consume`).
- Keeping one Codex app server running between polls (measured: 26 MB private memory each; a run per
  poll costs nothing between polls and picks up Codex updates by itself).
- A combined card with Claude and ChatGPT in one window (BACKLOG idea).

## Technical notes

See D89–D95 and *Codex notes* in PROGRESS. Risks and how they are handled:

- The app server is marked `[experimental]` in Codex's own `--help`, although documented for
  integrations → tolerant parsing, `rateLimits` (single bucket) as a fallback for `rateLimitsByLimitId`,
  "method not found" → unavailable → Auto falls back to the session logs.
- Codex's error texts aren't an interface → loose patterns (`classifyCodexError`), unknown text shown
  as Codex's own words.
- Every hidden run touches Codex's folder (its SQLite databases, models cache) like any Codex start.

## Acceptance criteria

- `npm run check` passes (238 tests); screenshots of every ChatGPT state reviewed; README image
  `overlay-chatgpt.png`, site images `card-chatgpt.png` / `pill-claude-chatgpt*.png` and the social
  preview re-rendered and reviewed; site captured at 1280 / 1024 / 390 px.
- Real run on the owner's machine: the owner's Codex (desktop app's binary, 0.171) found, the real
  ChatGPT Plus limits shown in a real overlay window (isolated user data); an empty Codex folder says
  "not signed in"; Codex's sign-in page starts and cancels.

## Manual test checklist (for the user)

- [ ] Menu → **Show ChatGPT usage**: a ChatGPT card opens next to the Claude one with your plan,
      e-mail, 5-hour and weekly limits — the same numbers as chatgpt.com/codex/settings/usage.
- [ ] Compact pill of the ChatGPT window: "ChatGPT · e-mail" under the rings, *5h* / *Week* labels.
- [ ] ChatGPT account → **Add account (sign in)…**: ChatGPT's sign-in page opens in your browser;
      sign in with another ChatGPT account → a new window with that account's numbers. Cancel once
      instead: the new folder `~/.codex-account-N` is removed again.
- [ ] Source → ChatGPT → *Codex session logs only*: "via Codex's logs · as of …" (after using Codex).
- [ ] Tray tooltip with both windows: one line per window, the ChatGPT one starts with "ChatGPT ·".
- [ ] (macOS / Linux, when possible) the Codex app or `codex` command is found.

## Prompt

```text
Implemented in session 38 (plan and build in one session). To change or extend it, use the
"Change or bug" prompt in docs/BACKLOG.md and read D89–D95 and the Codex notes in docs/PROGRESS.md.
```

## Result

Delivered as planned in one session (session 38):

- **New modules** (all pure): `codex-accounts.ts` (keys, folders, labels, `findCodexBinary`),
  `codex-app-server.ts` (stdio JSON-RPC client, `readCodexUsage`, `startCodexLogin`,
  `classifyCodexError`), `codex-usage.ts` (parser), `codex-source.ts` (both sources, the log reader).
  `UsageService` takes the window's source order, service name and "not set up" text as functions
  (a window can switch provider) and knows `SourceFailedError` (a failure with its own card state).
- **Fixtures** from real Codex 0.171 answers: `codex-rate-limits-2026-11.json`,
  `codex-account-2026-11.json`, `codex-session-log-2026-11.json` (ids and e-mail made up). 43 new
  tests (238 in all), among them a fake Codex process for the protocol.
- **UI:** "ChatGPT Usage" card with a periwinkle accent, `5-hour limit` / `Weekly limit` / per-model
  meters, banked resets, credits and workspace notices, its own banners (Get Codex, Sign in, API key,
  sign in again, Codex's logs, can't reach OpenAI); pill with "ChatGPT ·"; menu → *ChatGPT account*,
  *Show ChatGPT usage*, Source → ChatGPT; notifications "ChatGPT · …"; About: not affiliated with
  Anthropic or OpenAI. Mock scenarios `chatgpt`, `claude-and-chatgpt`, `chatgpt-sign-in`,
  `chatgpt-no-codex`, `chatgpt-logs`.
- **Deviations:** none from the design; the logs fallback turned out to see less than expected (the
  owner's newest session log was a day old while the account's usage had moved — known issue).
- **Verified:** real limits through the owner's own Codex in a real overlay window (isolated user
  data, the installed app untouched); the not-signed-in state and the start of Codex's sign-in with an
  empty scratch folder. **Not verified:** a sign-in completed in the browser, a second ChatGPT account,
  keyring-stored Codex sign-ins, macOS / Linux, npm's Codex layout (unit-tested only), workspace
  notices and credits with real data.
