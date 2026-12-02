# Phase 13 — Claude usage through Claude Code's own `/usage`

| | |
| --- | --- |
| **Status** | Planned |
| **Depends on** | Phase 8 (hidden `/usage` renewal), Phase 12 (the same pattern for ChatGPT) |
| **Size** | One Claude Code session |

## Goal

The app reads a Claude account's limits by letting the user's own Claude Code ask (its `/usage`
command) instead of taking Claude Code's OAuth token and calling the usage endpoint itself. After
this phase the app never reads or sends a Claude token, the same as it never handles a ChatGPT
token (hard rule 9).

## Background

- Today the `claude-code` source (`usage-source.ts`, `usage-api.ts`, `credentials.ts`) reads
  `accessToken` from `.credentials.json` (or the Keychain) and calls
  `https://api.anthropic.com/api/oauth/usage` with it (hard rules 1 and 2, D3).
- Anthropic's Claude Code legal page (`https://code.claude.com/docs/en/legal-and-compliance`) says
  developers "may not collect, store, or intermediate Claude.ai credentials or session tokens". The
  endpoint is also unofficial: it can change shape or be closed at any time. The owner decided on
  2026-11-30 to move to Claude Code's own `/usage`, as Phase 12 did for ChatGPT with the user's own
  Codex.
- The hidden run already exists for renewal (`claude-code-renewal.ts`: `RENEWAL_ARGS`,
  `classifyUsageOutput`, `usagePathClash`; D34, D67).

### Measured on 2026-11-30 (Claude Code 2.1.291, Windows)

`claude -p "/usage" --output-format stream-json --verbose --no-session-persistence
--strict-mcp-config --settings {"disableAllHooks":true}`, spawned directly from `%TEMP%` with
`CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT`, `CLAUDE_CODE_EXECPATH`, `CLAUDE_EFFORT` removed:

- No model request (`total_cost_usd: 0`, zero tokens, `num_turns: 0`, `local_command: "usage"`);
  `duration_ms: 2809`, about 6 s wall time in all.
- A synthetic `assistant` message carries the text and, **beside `message`**, a top-level field
  `usage_report` — Anthropic's "structured twin of the /usage report", type `SDKUsageReport` in the
  Agent SDK 0.3.291's `sdk.d.ts` (marked experimental; "Classify a row on this [`kind`], never on a
  label"). Its `rate_limits` that day:

  ```json
  {
    "limits": [
      { "kind": "session", "group": "session", "percent": 95,
        "resets_at": "2026-11-30T13:40:00.588827+02:00", "scope": null,
        "severity": "critical", "is_active": true },
      { "kind": "weekly_all", "group": "weekly", "percent": 46,
        "resets_at": "2026-12-05T03:00:00.588848+02:00", "scope": null,
        "severity": "normal", "is_active": false }
    ],
    "extra_usage": { "is_enabled": false, "monthly_limit": null, "used_credits": null,
                     "utilization": null, "currency": null }
  }
  ```

  The row fields are the endpoint's `limits[]` fields (plus `group`, `severity`, `is_active`), so
  `usage-parse.ts`'s `limits[]` path fits. A `weekly_scoped` row carries
  `scope.model.display_name` (e.g. "Fable").
- **Not in it:** `seven_day_breakdown` (the per-surface split the card shows) and the legacy keys.
- The same numbers as text (`message.content[0].text`, `result.result`):
  `Current session: 95% used · resets Nov 30, 1:40pm (Europe/Kyiv)`, then a local "What's
  contributing" section.
- The global npm install of Claude Code 2.1.283 on the owner's machine is broken
  (`bin\claude.exe` missing, only `claude.exe.old.1794745692722`, an update interrupted around
  2026-11-15). The app must cope with an unusable Claude Code (below); do not repair the machine.

## Scope

- [ ] The `claude-code` source asks the account's Claude Code (the binary `claude-code-launcher.ts`
      finds, the account's config folder, `runHidden`, `userData/claude-code-runs`, the
      `usagePathClash` check) with the flags above, and parses in this order: `usage_report` →
      the text lines → no snapshot (a clear status), never a guessed number.
- [ ] One hidden run serves renewal and reading; single-flight per account; never two runs at once
      for one account; the poll interval's minimum raised if 6 s per run needs it (decide and
      record a D-number).
- [ ] No code reads `accessToken` any more; `usage-api.ts` and the token parts of `credentials.ts`
      go. The credentials watch may keep watching the file's time (as for Codex's `auth.json`).
- [ ] `seven_day_breakdown`: find out whether any Claude Code channel still gives it. If none
      does, **ask the owner** before removing the breakdown from the card (a visible change).
- [ ] Hard rules 1, 2 and 7 rewritten (the app never touches a Claude token; the endpoint is no
      longer called), the Electron book and the website's FAQ if they describe the endpoint.
- [ ] Fixtures (`src/main/fixtures/`) from the sample above and a text-only sample; tests for the
      parser, the fallback order and the shared run.

## Out of scope

- Claude Desktop's source (`desktop-source.ts`) stays as it is (no token, no network).
- Repairing the owner's Claude Code install.
- The Auto Meta Harness repository (it has its own phase 21).

## Technical notes

- The Agent SDK also has a control method `usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET`
  (`get_usage`, can skip the local transcript scan). Its name says not to rely on it; use it only
  with a strong reason recorded as a D-number.
- Proxy: Claude Code's own network does not use Electron's `net.fetch` (hard rule 4). It is the
  user's own Claude Code with its own settings, as in the renewal run; record the difference.
- Claude Code without a usable plan sign-in prints only the cost block (`NO_SIGN_IN` in
  `claude-code-renewal.test.ts`): that is "not signed in", not a parse error.
- No binary found or a broken install (as on the owner's machine): status "Claude Code not found /
  not working", the Desktop source in Auto mode, the existing install help.

## Acceptance criteria

- No source file reads a Claude access token or calls `api.anthropic.com/api/oauth/usage`.
- A Claude window shows the same meters as before from `/usage`; with `usage_report` removed it
  shows them from the text; with both broken a clear status and Desktop's samples in Auto mode.
- `npm run check` passes; `npm run screenshot` reviewed; README images re-rendered if the card
  changed.
- `docs/PROGRESS.md`, `docs/BACKLOG.md` and this file's **Result** section updated; this file
  moved to `docs/archive/phases/` (`git mv`) and the links pointed there (D88).

## Manual test checklist (for the user)

- [ ] The Claude window shows the same percentages and reset times as `/usage` in Claude Code.
- [ ] With Claude Code closed and not running, the window still refreshes.
- [ ] An expired sign-in renews and the numbers come back.

## Prompt

Paste into a new Claude Code session opened in this repository:

```text
Implement Phase 13 of Claude Usage as specified in docs/phases/phase-13-usage-through-claude-code.md.
Read CLAUDE.md, docs/PROGRESS.md and that phase file first. Add its row to the phase table in
docs/BACKLOG.md. Follow its Scope, Out of scope, Technical notes and Acceptance criteria. If
something in the plan turns out to be wrong or risky, stop and ask me before deviating. When done:
fill in the phase file's Result section, set its status, move it to docs/archive/phases/, update
docs/PROGRESS.md and docs/BACKLOG.md, and give me the manual test steps. Answer me in Persian.
```

## Result

_Filled in when the phase is done: what was delivered, deviations from the plan and why,
follow-ups, and what was / wasn't verified._
