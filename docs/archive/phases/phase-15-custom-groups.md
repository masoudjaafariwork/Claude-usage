# Phase 15 — Custom account groups

| | |
| --- | --- |
| **Status** | ✅ Done (2026-12-28). Tasks 15.1–15.7 complete on `feature/custom-groups`. Unreleased. Platform checks remain open below. |
| **Depends on** | [Phase 14](phase-14-groups.md), including desktop support from Phases 10–11 |
| **Size** | Seven sequential tasks, one per session, on `feature/custom-groups` |

## Goal

Arrange Claude and ChatGPT account cards by purpose. For example, put a work Claude account and
a work ChatGPT account in a two-column Work frame, stack two more Claude accounts in Personal,
and keep a fifth card free. Move each frame independently and restore the arrangement on restart.

## Background

Version 2.3.0 keys settings, frames, menu actions, desktop membership and screenshots by provider.
That limits each provider to one frame. Keep the separate Electron windows and fitted sizes from
D119 and D121. Preserve D120 and D122 in Auto mode. Custom mode changes who belongs to a frame
and where a drop can go. Phase 13 is independent.

## Scope and session order

- [x] **15.1** Save and resolve groups, migrate settings and test membership rules.
- [x] **15.2** Run multiple independent frames and verify mixed groups with mock data.
- [x] **15.3** Add mode selection, named groups and menu-based account moves.
- [x] **15.4** Add configurable grids and grid reordering.
- [x] **15.5** Drag cards across groups and between a group and the desktop.
- [x] **15.6** Add group appearance, compact/expanded actions, collapse, hide and lock.
- [x] **15.7** Verify the complete workflow, fix regressions and finish documentation.

## Proposed behaviour

These are implementation defaults for decisions left open in the request. Record any changes
and the reason in the session handoff.

| Mode | Behaviour |
| --- | --- |
| Auto | Default on upgrade and fresh installs. Keep each provider's existing on/off, order, position and layout. Two open cards are required for an automatic frame. |
| Free | All cards can move independently. Switching modes retains saved group definitions, order and frame positions. |
| Custom | A card belongs to at most one named group. New or unassigned accounts stay free. A named frame can hold one card so the user can build a group incrementally. |

- Keep Auto and Custom configurations separate. The first switch to Custom starts with unassigned
  cards at their current coordinates. Switching out restores normal card visibility and interaction.
- Use stable group IDs and existing account keys. A window without an account stays free. Closing
  a window preserves its assignment and order for reopening. Forgetting the account removes its
  assignment. A group with no open cards remains manageable from the tray without an empty frame.
- Moving a card updates both groups in one operation. Ungrouping deletes the definition and frees
  the cards in place. Neither operation closes a window or changes the account's data.
- A group shares one virtual desktop set. The first member establishes it. A joining card inherits
  the destination's set even when inserted first. Reordering cannot change the set. A departing
  card keeps its current set.

## Technical notes and completion criteria per session

### 15.1 — Settings and membership

Keep the existing `groups` provider settings in `src/main/settings.ts`. Add a mode and independent
custom definitions with ID, name, ordered account keys, layout and frame position. Keep the ordered
keys as the single source of membership. Derive active groups and reverse lookup in pure TypeScript
alongside `src/main/group-core.ts`. Reserve distinct IDs for Auto frames. Keep UI labels separate
from IDs. Add fields for later controls in their own tasks.

Test a 2.3.0 fixture with one provider off, missing settings, malformed data, duplicate IDs and
memberships, unknown accounts, null accounts, several same-provider groups, a mixed group, mode
round trips, close/reopen, removal, reorder, transfer and ungroup. Sanitize on read against **known**
accounts, including closed ones. Verify a second read/write is stable. Existing app behaviour and
mock defaults stay unchanged. Hand off the schema and resolver API to 15.2.

### 15.2 — Frame lifecycle

Replace provider-only lookups in `src/main/groups.ts` and `src/main/main.ts` with resolved IDs.
Cover creation, destruction, delayed position saves, fit/drop, display moves, desktop assignment,
visibility, hover, recovery, screenshot enumeration and quitting. Keep the provider on each
overlay for account-specific actions. Update `GroupFrameState`, preload and renderer as needed
for custom titles and counts. Keep user-supplied names as text. Use fitted sizes and `setBounds`
at fractional scale. Preserve saved positions when switching modes.

Add a deterministic mock of the five-card example with two frames and a free card, initially
using horizontal and vertical layouts. Test group resolution and desktop propagation. Inspect
captures of both frames, the free card and existing Auto scenarios. Each card must appear exactly
once. Moving or rebuilding one frame must leave the others intact. Keep the existing public menus
working. User-facing group management starts in 15.3.

### 15.3 — Group management

Expose Free, Auto and Custom as one radio group in the tray and card menus. Keep provider controls
in Auto. In Custom, add **Move to Group**, **Create New Group**, **Remove from Group** and a tray
list for all groups. Support new, rename, vertical/horizontal layout and ungroup from the relevant
menus. Creating from a card assigns it. Allow managing an empty group. Use a small native-looking
editor for text input with keyboard submit/cancel, trimmed nonempty names and clear validation.
Validate actions in main, including stale menu targets. Check the build script if adding a page.

Test the complete workflow by menus alone, including cancellation, renaming without changing IDs,
persisting on restart, switching modes and recovering an empty group. Document the feature in the
README and bilingual site with a mixed-group mock image in this session.

### 15.4 — Grid

Add Grid to Custom alongside vertical and horizontal. Persist a positive integer column count per
group, bounded by the supported account count. Default to two and use only occupied columns.
Place cards row by row using each column's maximum width and each row's maximum height, with the
existing padding and gaps. Extend `groupPlan` and drop calculations in `group-core.ts`. Define a
predictable insertion index for gaps and an incomplete last row. Keep existing linear layouts intact.

Test one card, odd counts, more columns than cards, mixed compact/expanded sizes, invalid settings,
scaling, edge anchoring and reorder in both axes. Inspect grid captures and verify that the header
stays reachable on a small display. Update the layout documentation and pictures.

### 15.5 — Drag and drop

In Custom, route user drops from both grouped and free overlays through the same membership
operations as menu moves. Use the dropped card's centre in screen coordinates to resolve a visible
destination and slot. Within a frame reorder, over another frame transfer, in open space detach
and retain the drop position. Exclude hidden, collapsed and locked targets once supported. Preserve
Auto's existing snap-back and Free's independent placement. Keep menu moves available everywhere.

Review `overlay.ts` and `groups.ts` for Windows end-of-move events, macOS/Linux debouncing and
programmatic moves during layout. Suppress false drops during fit, frame drag and recovery. Test
source/destination order, overlapping candidates, negative monitor coordinates, non-target drops,
empty source and same-group reorder. Exercise real dragging where available and record platform
gaps. Screenshots alone cannot verify native drag events.

### 15.6 — Presentation and visibility

Add a header accent palette, group opacity with an inherit option, compact/expand all members,
collapse to a labelled header, hide/show and group lock. Compact/expand updates existing card
preferences. Keep frame and card opacity/hover consistent. Global lock takes precedence. Give
the tray an explicit way to show, expand and unlock each group. Hiding or collapsing cards must
leave account services running. Restore group preferences after restart.

Test transitions with global visibility, lock shortcuts, hover, desktop changes, reopening, group
deletion and mode switches. Hidden cards must stay hidden on refit or rebuild. A user must always
be able to recover a group through the tray. Check long names, light/dark, fractional scale and
collapsed header captures. Update documentation and images for these controls.

### 15.7 — Integration and handoff

Run the end-to-end checklist below with isolated mock data, including a restart with persisted
settings. Normal mock startup overrides grouping, so use a separate test fixture or isolated
test harness for the restart. Fix regressions and add focused tests. Recheck README, website,
Persian translations, screenshots, help text and project architecture notes against the final UI.
Run `npm run check`, `npm run build`, `npm run screenshot`, `npm run site:build` and
`npm run site:shot`. Review captures. List unverified OS-specific behaviours with reproduction
steps. Complete the Result and archive the plan per D88 when the scope is complete.

## Out of scope

Saved layout profiles for different workflows are a future enhancement. This phase also excludes
nested groups, duplicate windows for the same account, changes to usage collection or sign-in,
and release or deployment.

## Acceptance criteria and manual test checklist

Checked items describe the verification performed in 15.7. The manual hardware checks below
remain open. See [the final result](#2026-12-28--157-complete) for reproduction steps.

- [x] Migrate a 2.3.0 settings fixture with Claude horizontal and ChatGPT off. Both choices
      survive actual Electron process restarts with a disposable profile.
- [x] Build Work and Personal from the example. Move Work and change its simulated desktop set.
      Personal and the free card retain their positions.
- [x] Use Grid with three members, mixed sizes, partial rows and excess columns. Check slot
      bounds and repeated refits on Windows at native 125% and forced 100% and 150%.
- [x] Transfer via menu and simulated move events, reorder, detach, close and reopen. Check
      membership, account state, desktop inheritance and window counts.
- [x] Hide, collapse, lock and recover through tray callbacks. Toggle global visibility.
      Rebuild or restart and check preferences, placement and saved desktop selections.
- [x] Switch Custom → Free → Auto → Custom. Recover the custom arrangement. Ungroup Work
      and check released windows for visibility, independent state and positioning.
- [x] Run automated checks and inspect the app, README, social and website captures.
- [ ] Upgrade an installed 2.3.0 build in a disposable OS account and repeat the restart check.
- [ ] Use a real pointer to drag frames, reorder, transfer, detach, pause and cancel. Check
      native menus, shortcuts, click-through and recovery on the target operating systems.
- [ ] Cross mixed-DPI monitors and disconnect a display. Move a collapsed header in Task View,
      remove a selected desktop and restart. Verify recovery from an actual GPU process loss.
- [ ] Repeat applicable desktop and pointer checks on macOS and Linux, including Wayland menus.

## Prompt

For each new session use the following common instructions with **one** task line from the table.
The branch is shared across sessions. Preserve previous work, including uncommitted files.

```text
Work on feature/custom-groups in the Claude Usage repository. Confirm the branch and inspect
git status before editing. Read CLAUDE.md, docs/PROGRESS.md, docs/BACKLOG.md and
docs/archive/phases/phase-15-custom-groups.md, including the last handoff. Implement only the task
specified below. Follow its completion criteria and the shared behaviour in the plan.
Run npm run check and the applicable UI, screenshot and documentation checks from CLAUDE.md.
For visible changes update README and the English and Persian site with matching pictures.
Record results, checks, remaining gaps and the next task in the plan and project trackers.
Keep the plan active until 15.7 is complete. Commit the task changes and push feature/custom-groups to
origin. Verify the remote commit. Report in Persian with manual test steps and the commit hash.
Leave main unchanged. Merge or release only on explicit request.
```

| Session | Task line |
| --- | --- |
| 15.1 | Implement 15.1 only. Deliver settings compatibility, pure membership operations and tests. |
| 15.2 | Implement 15.2 only. Connect resolved groups to Electron and verify the multi-frame mock. |
| 15.3 | Implement 15.3 only. Deliver mode switching, group management and account moves by menu. |
| 15.4 | Implement 15.4 only. Add configurable grids with tested placement and reordering. |
| 15.5 | Implement 15.5 only. Support dragging cards between groups and the desktop. |
| 15.6 | Implement 15.6 only. Add presentation controls, group visibility, lock and tray recovery. |
| 15.7 | Implement 15.7 only. Verify the integrated feature, fix regressions and close the phase. |

## Result

All seven tasks are complete. [15.7](#2026-12-28--157-complete) supersedes the earlier handoffs.

### 2026-12-27 — 15.1 complete

**Persistent settings (D125–D126).** `src/main/settings.ts` reads these fields on startup and
sanitizes them again on each `SettingsStore.update`. No version marker or one-time rewrite is needed.

| Field | Stored value and fallback |
| --- | --- |
| `groupMode` | `'auto'`, `'free'` or `'custom'`. Missing or invalid values select Auto. |
| `groups` | Unchanged 2.3.0 provider records keyed by `claude` and `codex`. Each keeps `on`, `layout`, `position` and `order`. |
| `customGroups` | Array of `{ id, name, layout, position, order }`, empty by default. Switching mode changes only `groupMode`. |

- Callers supply a fresh stable ID such as a UUID. IDs allow 1–100 ASCII letters, digits, hyphens
  or underscores. Auto reserves `auto:claude` and `auto:codex`. Names may repeat, are trimmed and
  must be nonempty, at most 100 UTF-16 code units, without ASCII control characters.
- Ignore invalid definitions and later copies of an ID. The first valid assignment of each known
  key wins. `order` is the only membership list. It accepts Claude folder keys and `codex:<folder>`
  keys from the two saved folder lists. Invalid orders become empty. Removing a folder clears its
  assignment even in another mode. Closing a window leaves the folder and assignment intact.
- `sanitizeFrame` in `group-core.ts` accepts vertical (default) or horizontal layout. Both frames and
  cards use `sanitizePosition` in `window-core.ts` for finite coordinates rounded to whole DIPs,
  or `null` for no saved position.

**Membership API** in `src/main/group-membership.ts`

- `createCustomGroup(groups, id, label)`, `renameCustomGroup(groups, id, label)` and
  `removeCustomGroup(groups, id)` return the next definitions. Ungrouping leaves windows and
  account data intact. `customGroupForAccount(groups, key)` includes closed members.
- Apply `store.update({ customGroups: moveAccount(store.get(), key, destinationId, index) })`
  once for assignment, transfer or reorder. A null destination detaches. The optional zero-based
  index counts closed members. Omitting it appends a new member or keeps an existing slot.
  Stale destinations and unknown or null accounts leave membership unchanged.
- `resolveGroups(settings, liveWindows)` accepts objects with an `account` field, defaulting to
  `settings.windows`. Each result has `id`, `mode`, `layout`, `position` and ordered open `members`,
  plus `provider` in Auto or `name` in Custom. `groupForAccount(active, key)` returns the active
  frame description or `undefined`. Free resolves no frames. Custom needs one open member,
  Auto needs two per enabled provider. Empty definitions stay saved.

**Verification.** On Windows with Node 22.19.0, `npm run check` passed both TypeScript configs and
291 tests (277 existing and 14 new in `group-membership.test.ts`). `npm run build` passed.
An isolated 2.3.0 fixture retained horizontal Claude and disabled ChatGPT through a store restart.
The second save with custom definitions was byte-identical. Native restarts, actual window
interactions and macOS/Linux checks remain open. No UI, screenshot or release changes.

**Handoff for 15.2.** Electron still uses Phase 14 provider frames. Feed live, non-destroyed
overlays to the resolver in `groups.ts` and `main.ts`. Key frames and delayed position saves by ID.
Map open keys back to their overlays. Translate visible drop slots to saved indices before a move
so closed accounts keep their assignments. Preserve inactive configurations when tearing down
frames on a mode switch. Use the destination's desktop set before insertion, including slot zero.
Keep D121 fitted sizing and existing mock defaults (`main.ts` sets Auto with `groupsOf(cli.group)`).
Add the mixed five-card mock and verify the two frames and free card as specified above. Leave
management UI for 15.3.

### 2026-12-27 — 15.2 complete

**Runtime (D127–D129).** The 15.1 JSON schema is unchanged. All restored overlays exist before
the first poll triggers a tray update. `framePlan` in `src/main/group-lifecycle.ts` resolves live
windows into an ordered map by ID and the remaining free windows. `Groups.sync()` creates, updates
and removes frames from this plan. Each live frame holds its last resolved description for the
next transition. A frame's callbacks check the actual window instance, including after reload
and replacement. Controlled teardown flushes pending movement into the latest definition, cancels
timers and stops hover polling. Only a group that dissolves in Auto resets its Auto position.

- A fit or drop looks up the overlay's own frame. `reorderGroup` finds the target key's index in
  the saved order and uses `moveAccount` for Custom. This works with closed members on either side.
  Closing leaves assignments intact. Removing a known folder still prunes its key in every mode.
- `groupPlan` works from fitted card sizes. `frameBounds` uses the last planned width and height
  within a DIP of the native size when anchoring to the nearest edge. This fixed a 19-DIP drift
  over five compact/expanded cycles at 125%. Display moves treat each frame as one window.
- For a new group the first open member in saved order establishes its virtual desktops. On a
  later sync `groupDesktops` selects a surviving member from the previous layout before applying
  the new order. A joining member inherits that set even at index zero. `carryOver` also carries the
  last desktop within a Windows set. `Groups.adoptDesktop` shares a picker choice or an adopted
  Task View change. Leaving a group does not write desktop settings. All persisted choices still
  live on windows. With all members closed, the first one reopened establishes the next set.
- `GroupFrameState` provides the provider in Auto and the saved name in Custom through the existing
  typed preload channel. The renderer uses `textContent`, automatic text direction and ellipsis.
  Auto keeps its mark and menu. Custom has a name and count, with no management controls yet.
  The main process checks the sender and mode before opening an Auto menu.

**Mock and screenshot commands** (close an interactive mock before starting another run)

```sh
npm run build
node scripts/start.mjs --mock=custom-groups
npm run screenshot -- screenshots/target custom-groups custom-groups-light group-stacked group-side-by-side group-light several-accounts claude-and-chatgpt
```

The sample uses clean in-memory settings for every launch, including interactive runs. Ordinary
mocks keep their previous behaviour, free unless passed `--group=vertical` or `--group=horizontal`.
For a single view use `node scripts/start.mjs --mock=custom-groups --compact --theme=light --screenshot=screenshots/sample.png`.
The three outputs follow definition order, then free windows in opening order.

| Output | Expected contents at Size 100% |
| --- | --- |
| `sample.png` | Work, horizontal, `work@example.com` (Claude) and `work.chat@example.com` (ChatGPT) |
| `sample-2.png` | Personal, vertical, `home@example.com` and `study@example.com` (Claude) |
| `sample-3.png` | Unassigned Claude card `free@example.com`, below Work |

**Verification**

- Windows, Node 22.19.0, Electron 44.4.5. `npm run check` passed both TypeScript configurations
  and 305 tests (291 existing, 14 new). `npm run build` passed.
- A scratch main-process harness used only fake accounts and separate userData. Checked the seven
  native windows, stacking order, visibility, topmost state, global lock changes, independent
  movement, card refits, a synthetic drop, single and zero open members, reopen, account switch,
  forget, repeated sync, long markup-like names, rapid mode changes, Auto menu visibility,
  layout and off, single-frame replacement, recovery of an off-screen frame, tray reset, hidden
  rebuilds and simulated renderer/GPU recovery. Both provider frames coexisted in Auto with one
  checked radio per menu. A seeded mock settings file remained byte-identical. Checked the
  initial layouts at 125% on Windows and with Electron scale overrides of 100% and 150%.
  A separate two-launch fixture bypassed the mock reset and verified order and both positions
  after quitting immediately after moving. Desktop propagation also ran with fake placement
  calls, including index zero, adoption from a peer, detach and independent sets.
- `npm run screenshot` and the targeted command above passed. Inspected both custom frames,
  the free card and tray in light and dark, expanded and compact card layouts, the stacked,
  horizontal and light Auto frames and ordinary ungrouped samples. Each card appeared once,
  with the right provider, title, count and spacing. Public visuals are unchanged. README and
  bilingual site work starts with the public controls in 15.3.
- Manual checks remain for real mouse drags, unplugging a monitor, switching native desktops,
  moving windows in Task View, a real process crash, macOS and Linux. No owner windows were
  activated and no native desktop switch was requested. The local Electron book was unavailable
  at its configured path.

**Handoff for 15.3**

1. Keep this plan active and implement only the management task above. Add one uninterrupted
   radio group for Auto, Free and Custom. Update just `groupMode`, then use the existing
   `broadcast()` path so tray, picker, cards and frames agree. Keep provider actions in Auto.
2. Build the Custom tray list from all `settings.customGroups`, including empty groups. Use IDs
   for commands and names only for display. Recheck mode, sender, current account and destination
   ID when a menu action or editor response arrives. Reuse 15.1 validation and atomic moves.
3. Extend the Auto-only guards in `Groups.showMenu`, main and the frame renderer for Custom's
   own menu. Validate editor text in main and preserve the ID across renames. Check sandbox,
   preload and build wiring for a new page. Cancel must leave settings untouched.
4. Save layout or membership edits against current settings. Let the following sync propagate
   desktops from the previous frame. Do not copy the joining window's desktops into a group.
   Test creating from a card, transfers, detach, rename, ungroup in place and empty-group recovery.
5. Verify menu-only use, including stale targets and a persisted restart in isolated userData.
   The standard custom mock intentionally resets. Add the README and bilingual site explanation
   with a mixed frame image. Leave grids and cross-group dragging for 15.4 and 15.5.

### 2026-12-28 — 15.3 complete

**Public controls (D130).** The tray and every card offer *Grouping* with consecutive native
Auto, Free and Custom radio items. The mode patch changes only `groupMode`. Auto preserves
provider controls, Free releases the cards in place and Custom restores saved definitions.
An unassigned card stays free. No account-specific actions appear without an account.

- In Custom, the card's *Grouping* menu offers *Create New Group…*, *Move to Group* when
  destinations exist, and *Remove from Group* for a member. The current destination is checked
  and disabled. A move appends to the saved order, including any closed accounts.
- *Custom Groups* in the tray creates an empty definition even with one window open. The list
  includes closed and empty groups, with open and assigned counts. Repeated or shortened names
  that look alike get their list number. Each entry and the corresponding frame's ⋯ or context
  menu use the same rename, layout and ungroup items. The two layout radios are adjacent.
  Ungroup immediately deletes that definition, including closed assignments. Open windows stay
  where they are. Auto's existing Ungroup still turns off that provider.

**Name editor and action lifetime (D131–D132).** `GroupEditor` opens at the cursor with the
app's theme and Size. Its isolated, sandboxed page loads only local script and CSS, denies
navigation and popups and receives just the initial text or null and any error. The typed
preload sends a name or cancel. Main checks the exact WebContents and main frame. IPC listeners
are scoped to the editor's WebContents. Enter submits, Escape, Cancel and closing discard the
draft. Repeating a command preserves the draft. Choosing a different target cancels it. Closing,
replacement, renderer loss and shutdown invalidate the session.

- `validateGroupName` shares the 15.1 trim, ASCII control and 100 UTF-16 code unit rules.
  `GroupEdit.submit` consumes a valid submission once. A new UUID and optional `moveAccount`
  produce one complete store patch. Renaming changes only the name. The renderer uses plain text,
  automatic direction and ellipsis with space reserved for the count and menu.
- `manageGroup` rechecks the menu's mode revision, original overlay and BrowserWindow and
  account. Frame requests carry no renderer-selected ID. `Groups` resolves the sender, validates
  the live frame and lock, and refreshes the editor when a frame disappears. Pure checks in
  `group-management.ts` reject changed sources, missing destinations and obsolete rename requests.
  All patches use current settings. The existing delayed position save merges by ID.
- `broadcast()` updates cards, runs `Groups.sync()`, refreshes the tray and updates the desktop
  picker. No usage services restart. D128 still propagates the surviving destination member's set.
  A first member brings its own set. Removing or ungrouping keeps it. Desktop settings remain
  per window. D133 fixes recovery on show when a released card was outside the work area.

**Mock commands** (close an interactive mock before starting another)

```sh
npm run build
node scripts/start.mjs --mock=custom-groups
npm run screenshot -- screenshots/target custom-groups custom-groups-light group-stacked group-side-by-side group-light
npm run screenshot -- screenshots/target group-create group-rename group-rename-light group-invalid group-single
```

The five-card fixture and ordinary mock defaults are unchanged. The second screenshot command
writes one PNG per name. The single-card variant has a long Persian name and an empty definition.
For a single public render use `--group-shot=work` or `--group-shot=personal` with
`--mock=custom-groups --screenshot=<file>`. The README shows Work and the editor. The site
shows Work and Personal together, with English and Persian instructions.

**Verification** on Windows, Node 22.19.0 and Electron 44.4.5

- `npm run check` passed both TypeScript projects and 316 tests, including 10 new management tests
  and a regression test for free-card recovery. `npm run build` passed.
- A temporary harness started with five fake accounts and no definitions, disabled global
  shortcuts and activation, captured native menu objects instead of displaying popups, and ran
  their click handlers. Built Work and Personal, checked all mode and layout radios, five distinct
  overlays and two frames, an independent fifth card, provider menus only in Auto, rename without
  ID or membership changes, transfers, detach, close/reopen, tray creation, assignment to empty,
  cancel, multi-card ungroup, closed groups, duplicate labels, a one-card tray and mode round trips.
  Compared both saved configurations, positions, layouts and ordered members after a second launch
  using the same scratch file with mock initialization bypassed. Passed at native 125% and Electron
  scale overrides of 100% and 150%. Allowed async account refreshes and pending moves to settle
  before comparing bounds.
- Checked editor focus and selection in the DOM, injected Enter and Escape, invalid payloads,
  double submission, early close, cancellation, stale menus, switched and closed cards, lost
  frames, editor replacement and quitting with a draft. Verified repeated refits, independent
  frame bounds, long RTL text, global lock, opacity, topmost toggle, hide/show, position reset
  and simulated rebuilds. The picker ran with fake desktop lists and placement. No native
  desktop switch or real account access.
- Full and targeted screenshots, `npm run screenshot:readme`, `npm run site:images`,
  `npm run site:build` and `npm run site:shot` passed. Inspected Auto and Custom frames,
  free cards, tray, compact and expanded views, both themes, editor and validation, README,
  and the groups sections in nine website captures including Persian mobile in both themes.
  Fixed a missing editor close icon. Only new mock renders are included. No social preview change.
- Manual checks remain for native menu and keyboard interaction, pointer dragging, physical
  monitor changes, Task View and real desktop switches, native topmost stacking, actual process
  crashes, macOS and Linux. The local Electron book was unavailable at its configured path.

**Handoff for 15.4 — Grid Layouts**

1. Keep Phase 15 active on `feature/custom-groups`. Implement only 15.4. Keep Auto's two
   layouts, provider settings, CLI flags and D122 radios unchanged. Give Custom a distinct
   layout type if needed. Review `sanitizeFrame`, `sanitizeCustomGroups`, `ResolvedGroup`,
   `GroupFrameState`, creation defaults and round trips. Store a bounded positive column count,
   default two, and retain the preference when the active member count falls.
2. Extend the shared Custom tray/frame `customItems` in `menu.ts` and the pure patch in
   `group-management.ts`. Preserve contiguous layout radios and allow editing empty groups.
   Revalidate the definition ID on delayed clicks. Keep the existing editor scoped to names.
3. Use fitted sizes for row-major slots in `groupPlan`. Use maximum widths by occupied column
   and maximum heights by row. Keep D121, D129, header metrics and the one-DIP tolerance.
   Thread the same plan inputs through both `Groups.layout` and `Groups.dropped`. Define
   deterministic targets for gaps and the partial final row. Retain the visible-to-saved
   translation in `reorderGroup` so closed members keep their slots and desktops remain stable.
4. Cover odd counts, sparse rows, mixed sizes, both axes, malformed preferences, one card,
   empty definitions, repeated resizing near edges and monitor limits. Compare unaffected groups,
   restart with scratch persistence, and inspect grid renders at multiple scales. Refresh README
   and both website languages. Leave cross-group drag and presentation controls for 15.5–15.6.
   Keep this file in `docs/phases/` until 15.7 is complete.

### 2026-12-28 — 15.4 complete

**Configuration and menus (D134–D135)**

- `GroupLayout` and `GROUP_LAYOUTS` still cover the two provider layouts. Auto keeps its
  2.3.0 settings, minimum of two, Off and linear mock flags. `CustomGroupLayout` adds
  `'grid'`. Each saved Custom definition now has `{ id, name, layout, columns, position, order }`.
  The existing settings path sanitizes on read and update. Missing, fractional, non-numeric,
  non-finite, zero, negative and out-of-range counts become `DEFAULT_GRID_COLUMNS` (2).
  Valid integers run through `MAX_GRID_COLUMNS` (20 Claude folders plus 20 Codex homes).
  An unknown layout falls back to vertical independently of the count. No schema reset.
- The new group default is still Stacked. The frame button, frame context menu (including
  Windows system context menu) and tray share `customItems`. Stacked, Side by side and Grid
  form one uninterrupted radio group. Only Grid shows *Grid Columns (N)* because that is
  the only layout affected. The tray can configure an empty definition. Counts 1–8 are
  direct choices and 9–40 use four short ranges. Only the range containing the preference
  uses radios to avoid Electron checking the first item of every other submenu (D122).
- Each command rechecks D132's mode, window and target guards, supported values and the
  previous value of the field it changes. Column changes require Grid. Apply to the latest
  record by ID so a concurrent rename, movement or membership edit survives. A stale
  frame, deleted group, incompatible layout, changed preference or quit invalidates the
  corresponding action. `framePosition` still merges only coordinates into the latest record.
  The name editor, preload and IPC contracts need no numeric input.

**Layout, drops and recovery (D136–D137)**

- `resolveGroups` filters saved `order` to open accounts. Zero opens means no frame.
  `groupPlan(layout, sizes, scale, columns)` uses the smaller of the configured count and
  the number open. It never writes that number back. For slot i, column = i modulo the
  occupied count and row = floor(i / count). Each column takes its maximum fitted width
  and each row its maximum fitted height. Origins accumulate from the left padding and
  header with a gap between tracks. Natural card sizes, top-left alignment, minimum width,
  28 px header and 8 px gap and padding (scaled and rounded) apply to partial rows too.
- `Groups.layout` keeps the displayed slots, including the dragged card. `Groups.dropped`
  translates them to screen DIPs. For each axis, `dropIndex` groups equal origins and
  takes the furthest edge at each origin. The dragged centre selects the full cell, including
  slack around a smaller card. A gap splits halfway, exact ties left or up, with both rules
  at intersections. Header, padding and points outside extend the nearest row and column.
  Empty cells in the last row select the last visible member. Dropping back settles without
  a write. Moving inserts at that final visible index and shifts the intervening cards.
  Linear drops keep D120. At the end of 15.4 all drops stayed within their frame.
- Member fits (including content changes), assignment, close, reopen, display changes and
  Size all use the fitted plan. Grouped fits go through `Overlay.moveTo` for one bounds
  change. Dragged members are skipped until completion. Position and size remain in DIPs.
  D129 anchors using the previous plan and the usual one-DIP tolerance. At 125% with Size
  90% Windows repeatedly returned 282 × 235 for a 281 × 233 request at (23, 41).
  `placedBounds` remembers a confirmed native result up to two DIPs larger, only while the
  entire result and requested origin still match. No accumulated rounding or retry loop.
- A grid can exceed a work area. Reset keeps its leading edge visible. Shrinking from an
  oversized dimension keeps that leading coordinate instead of following a distant trailing
  edge. If the header would disappear on every monitor, recover the frame and place the
  cards at the recovered origin in the same pass. Reachable straddling remains supported.
  The tray stays available even if the ⋯ button is beyond the edge. No automatic changes
  to Size, card compactness or columns. To test, use five expanded cards on a small display,
  alternate one and five columns, drag most of the wide frame past the left edge, shrink
  again, then try tray reset, a different display, compact cards and two or three columns.

**Mock and screenshot commands**

```sh
npm run build
node scripts/start.mjs --mock=custom-grid
npm run screenshot -- screenshots/target custom-grid custom-grid-light custom-grid-3 custom-grid-four custom-grid-single
npm run screenshot -- screenshots/target custom-groups custom-groups-light group-stacked group-side-by-side group-light
npm run screenshot -- screenshots/target group-create group-rename group-rename-light group-invalid group-single
```

Close an interactive mock before screenshot runs. Custom fixtures ignore prior mock settings and
start in memory. Omit global compact/expanded flags to keep mixed sizes. The screenshot names
above produce the following Grid views.

| Name | Output |
| --- | --- |
| `custom-grid` | Projects, five accounts, two expanded providers and three compact cards in two columns |
| `custom-grid-light` | The same mock with `--theme=light`, a screenshot variant |
| `custom-grid-3` | Five accounts, three columns, two cards in the final row |
| `custom-grid-four` | Full 2 × 2, separate Research frame (`-2.png`) and free account (`-3.png`) |
| `custom-grid-single` | One compact account, four configured columns and a long Persian name |

**Verification and remaining manual checks**

- Both TypeScript checks and 333/333 unit tests passed (316 existing, 17 new). Build,
  full and targeted screenshot runs, README images, site images, bilingual site build
  and site captures passed. Reviewed mock Grid, linear, Auto, card, tray, name editor
  and validation images, README images and nine website views including Persian RTL,
  desktop, mobile, light and dark. Kept only the two new public mock images. The social
  preview still depicts the same card and pill. No deployment, release or version change.
- A local Windows harness ran Electron 44.4.5 on one display with isolated fake accounts.
  It intercepted menu popups to invoke real menu callbacks and used renderer IPC for
  card and frame menus, name editing, compact toggles and the picker. Verified Auto,
  Custom creation from a Claude card, adding ChatGPT and three more members, Grid
  selection, counts through 40, partial rows, mixed fits, horizontal, vertical and
  diagonal moves, close/reopen, rename, a second independent group, transfers, a free
  card, an empty tray group, first assignment, ungroup and stale callbacks. Separate
  persisted fixtures restored IDs, names, order, positions, layouts and counts after
  restart at each scale. Also exercised switching and forgetting accounts.
- Four cycles per display scale covered layout, column count, compactness, reorder,
  membership, hide/show, frame recreation, mode changes and app Size 90/100/115/130/150%.
  Five extra syncs at each Size issued no redundant bounds changes. The five expanded
  cards in two columns returned to identical bounds within each run at Size 100%.

  | Display scale | Work area (DIP) | Frame origin | Frame size (DIP) |
  | --- | --- | --- | --- |
  | Electron override 100% | 1920 × 1020 | (16, 0) | 648 × 870 |
  | Native Windows 125% | 1536 × 816 | (0, 0) | 648 × 867 |
  | Electron override 150% | 1280 × 680 | (0, 0) | 648 × 866 |

- Used synthetic drag events with native window bounds, simulated hover, desktop lists
  and placement, display movement/removal, a 460 × 350 work area and recovery events.
  Checked lock, click-through, opacity and topmost calls, reset, left-edge recovery and
  card/frame rebuilds. No real desktop switch or personal screen capture. Still verify
  physical pointer drags, native menu and keyboard input, OS hit testing and stacking,
  Task View, mixed-DPI monitors and unplugging, real crashes, macOS, X11 and Wayland.
  The external Electron book was unavailable at the configured path.

**Handoff for 15.5 — Cross-group Drag and Drop**

1. Keep this plan active through 15.7. Work on 15.5 only next. Preserve menu moves and
   the Auto snap-back and Free placement paths. The current `Groups.dropped` exits for a
   free source. A future Custom drop must consider free sources before that early return.
2. Use the actual dragged centre and current frame bounds in screen DIPs. Check containment
   before resolving an insertion. Today's `dropIndex` extends beyond the source frame, so it
   cannot decide which frame was hit. Consider only current visible, interactive targets on
   this desktop. Define a deterministic topmost winner for overlaps and test it. Empty
   definitions have no hit area and remain available through the tray. Keep same-frame
   drops distinct from transfers and open-space detach. Preserve the final free position.
3. `framePlan` partitions overlays, and `Frame.group.members[i]` corresponds to the fitted
   rectangle in `Frame.slots[i]` relative to the frame. Translate those rectangles as in
   `Groups.dropped`. Use the original grid axes, gap midpoints and partial-row rule above.
   For an incoming card specify when insertion is before a target or after the last card.
   A transfer has no existing source slot in the destination. Linear drops currently skip
   the original slot, and same-grid reorders clamp to an existing index.
4. `reorderGroup` translates the visible target key through `saved.order.indexOf(target)`
   for a same-frame move. It handles index zero. Keep closed keys and their relative order.
   For a transfer map the destination key into the full saved list too. An omitted index
   appends a new member as in `groupPatch`'s menu move. Recheck mode, source identity,
   account, membership and destination just before one `moveAccount(settings, key, id, index)`
   update. A null destination removes the assignment. Broadcast once and let sync retire
   a source frame that lost its last open member. Keep its saved definition.
5. Let `groupDesktops` use the previous destination's surviving member, including insertion
   at zero. D128 carries the last desktop within a multi-desktop set. A first member brings
   its own set, and detaching retains the current choice. Keep the picker in sync. Never
   persist a desktop list on the group.
6. Guard native completion against programmatic positioning. Check the original window,
   `frame.laying`, the last placement and pending timers across fit, frame movement, hide,
   recovery, mode changes and disposal. Windows uses `will-move` and `moved`. Grouped
   macOS/Linux moves away from the last placement use a 400 ms quiet period. Free cards
   have no equivalent grouping placement guard yet. Do not treat every delayed move as
   a user drop. Verify real drags, pauses, cancelled drags, mixed-DPI displays, macOS
   event ordering, X11 and Wayland restrictions alongside tests with synthetic events.

### 2026-12-28 — 15.5 complete

**Native movement and cancellation (D138)**

- Each overlay binds a fresh `CardMotion` to its BrowserWindow. On Windows the first manual
  `will-move` records the origin and live drag context. Repeated starts are part of the same
  gesture. Only `moved` consumes it, before applying deferred fits. An isolated completion,
  an unchanged origin (including returning to the start), a cancelled gesture or a duplicate
  completion cannot change membership. A header drag continues through the frame's own layout.
- macOS uses the manual start and waits for 400 ms without movement because `moved` aliases
  `move`. X11 infers a start from a changed origin under the pointer outside an app placement.
  It remembers requests and native readbacks through the quiet period, including intermediate
  placements. These are heuristics. A pause can finish a gesture and a window manager can move
  or constrain a window independently. Wayland has no reliable global coordinates here.
  Use the grouping menus on restricted desktops.
- Free and grouped cards share fitted `moveTo` for layout, free fit, recovery and display moves.
  No global hook or renderer-supplied identity or coordinates. A moving card stays assigned and
  its window is skipped by layout. Content reports still update the wanted size. A successful
  grouped drop fits via one broadcast. A no-op settles through the ordinary fit without an
  order write. An independent drop uses the native origin and the latest size.
- `Groups.dragContext` checks the current overlay, visible desktop, lock, mode, account,
  live frame IDs and windows, layouts, columns, eligible state and ordered open member windows
  against `framePlan`. Recheck during sync and before consuming the drop. A structural change
  in any live frame conservatively cancels the gesture, even if a later sync reverses it.
  Renames, content updates, frame motion and ordinary refits use the current geometry.
  Hide, lock, display recovery, account changes, desktop moves and renderer loss invalidate
  pending drops. Stopping or replacing the window retires its events and timer.

**Picking a frame (D139)**

Use the final native rectangle in screen DIPs, with no rounding of its centre. Custom considers
only current, loaded, shown, interactive frames on this desktop. A destroyed, replaced or
disappearing destination cancels the operation. Already hidden and off-desktop windows have
no footprint. An empty definition has no window. The full rectangle includes the header,
padding, gaps, cell slack and unused cells. Include left and top, exclude right and bottom.
A shared edge therefore belongs to the frame starting on it.

The source is a candidate too. For overlapping hits, Windows checks the relative z-order of
the **frame windows** with a bounded public `GetWindow` walk. Separate cards can be raised
individually and are ignored, including the dragged window. If native order is unavailable,
prefer the most recently focused or manually moved frame and break ties in definition order.
This fallback may differ from compositor order. The existing desktop check is best effort
outside Windows and when the Windows API cannot supply an answer.

**Ordering and persistence (D140)**

- Same frame uses D120/D136. Compare linear centres excluding the source, or select an
  existing Grid cell in the original plan. `reorderGroup` maps that final slot to the saved
  target index. Auto always takes this path within its provider, even outside. Free never
  considers frames. An accountless window cannot join.
- An incoming account has N + 1 choices. Subtract the frame origin from the native card
  rectangle and use the original fitted slots. Count centres strictly above the incoming
  centre in Stacked and strictly to its left in Side by side. Equality inserts before.
  Padding extends the nearest slots within the frame. A linear gap inserts between neighbours.
- Grid uses D136 track maxima. Split gaps halfway on each axis, with exact ties left and up.
  Divide the full selected column at its middle, including space beside narrower cards.
  Insert before on the left or middle and after on the right. With one occupied column use
  the row's vertical middle. The header uses the first row. Empty tail cells append. For
  two columns and A B / C, the right half of B and the left half of C both insert at 2.
  The empty cell inserts at 3. Only after resolving the destination does the grid refit.
- Insert immediately before the next visible key, or append after all saved keys. With
  A, closed-1, B, closed-2, C, closed-3, dropping before B produces A, closed-1, X, B,
  closed-2, C, closed-3. Leading closed keys also retain precedence. `validAction` and
  `moveAccount` use the latest settings. One patch updates both lists. A detach includes
  the final free position in that patch. Only an unreachable grab strip needs recovery.
- `broadcast` updates overlays, tray, frames and desktop picker. D128 uses a surviving
  destination member's set and last desktop even at index zero. Departing cards retain
  their set. Frames refit without restarting services. The last departure retires the
  frame while preserving the name, ID, layout, columns, position and closed assignments.
  Use the tray to manage it and Move to Group to repopulate it.

**Position regressions (D141)**

1. A free card at (1175, 567) reopened at (1175, 561) when a provisional 248-DIP window
   grew across a display edge. Keep an already reachable origin on first restored fit and
   on release. Ordinary subsequent fits keep the nearest edge.
2. On the 1020-DIP work area a temporary 1012-DIP Grid at Size 150% clamped from y=16 to 8.
   Shrinking then selected the opposite edge. Keep the last user anchor across refits until
   movement or a work-area change. On the 680-DIP work area reopening a member could also
   reset that anchor during its provisional fit. A settled frame now stays settled.
   Keep the D121/D129/D137 fitted sizes, tolerance, readback and oversized-header recovery.

**Mock and manual checks**

```sh
npm run build
node scripts/start.mjs --mock=custom-drag
# Close the interactive mock first.
npm run screenshot -- screenshots/target custom-drag custom-drag-transfer custom-drag-joined custom-drag-detached custom-drag-light
```

The clean fixture shows Work (Claude and ChatGPT in Grid), Personal (Home and Study stacked)
and Free. Drag Study to the right half of ChatGPT, Free to the empty fourth cell, then Study
to open desktop space. The three suffixes show the successive results. Light is a screenshot
variant of the start. Each output starts with Work, then Personal (`-2`) and any free card
(`-3`). Also try inserting first, dragging back to Personal, moving the header across Work,
transferring the last member and repopulating the empty frame from a card menu.

**Verification**

- Windows, Node 22.19.0, Electron 44.4.5. Both TypeScript projects and 370/370 tests passed
  (333 baseline and 37 new). Pure tests cover all nine layout pairs, all incoming boundaries,
  negative coordinates, midpoint ties, closed assignments, transient movement and regression
  cases. No settings schema, preload, authentication or dependency change.
- A scratch main-process harness used five fake accounts, separate userData, disabled
  shortcuts and intercepted native menus. Real menu callbacks and renderer IPC created,
  assigned, configured and renamed Work and Personal. Synthetic `will-move` and `moved`
  surrounded actual BrowserWindow placements. Verified free join, both transfer directions,
  index zero, partial rows, reorder, detach, rejoin, last departure, menu reassignment,
  close/transfer/reopen, rename, Free/Auto/Custom round trips, restart with saved settings
  instead of mock reset, ungroup and subsequent movement. Checked unique overlays, service
  identity during transfers and native bounds. No physical or automated pointer input.
- Also exercised overlapping windows, header motion, independent free placement, content
  changes during a gesture, repeated sync, lock/click-through, opacity, simulated hover,
  topmost toggles, hide/show, reset, stale completions and simulated renderer/frame loss.
  The real picker used simulated desktops including multi-selection and off-desktop exclusion.
  Simulated display movement/removal and a 460 × 350 work area. No activation of owner
  windows or real desktop switch.
- Four cycles per scale included Size 90/100/115/130/150%, all layouts, compact changes,
  moves, close/reopen, visibility, rebuilds and mode switches. Five extra syncs at each Size
  made no redundant native placement calls. Equivalent end states at Size 100% were stable.

  | Display scale | Work area in DIPs | Grid origin | Grid size in DIPs |
  | --- | --- | --- | --- |
  | Electron override 100% | 1920 × 1020 | (16, 16) | 648 × 678 |
  | Native Windows 125% | 1536 × 816 | (16, 16) | 648 × 676 |
  | Electron override 150% | 1280 × 680 | (16, 5) | 648 × 676 |

- Build, full and targeted screenshots, README and site images, bilingual build and nine
  site captures passed. Slow Electron exits and intermittent capture failures required
  isolated retries with a longer timeout. Reviewed the Auto, linear, Grid, editor, transfer,
  free and detached views, both themes, README and English/Persian desktop and mobile layouts.
  Only the two new mock group images are included. No social preview change or deployment.
  The external Electron book was absent at its configured path.
- Still manual on target hardware: physical dragging, interruption during an OS move loop,
  native menu input, Task View, mixed-DPI displays and unplugging, real crashes, macOS,
  X11 and Wayland. The Windows overlay check exercised application handlers and native
  geometry. It cannot establish physical input behaviour on other systems.

**Handoff for 15.6 — Presentation and Visibility**

1. Implement only 15.6 next on `feature/custom-groups`. Keep this plan active through 15.7.
   `CustomGroup` is the saved definition. Extend its sanitizer and creation defaults with
   validated presentation choices, testing old and malformed files. Keep `order` as the sole
   assignment list. `resolveGroups` supplies ordered open accounts and `framePlan` maps them
   to live overlays. A frame exists from one open member. An empty definition has no frame.
   Keep hidden or collapsed members in that partition, out of the free window list.
2. Project only validated preferences into Custom frame state. A small palette of tokens
   can select predefined CSS classes in the sandboxed header. Use plain text for titles,
   typed preload data, no raw CSS or renderer-selected IDs. Keep Auto unchanged.
3. Compute effective opacity from an explicit group value or global inheritance. Share it
   between `Groups.send`, `Overlay` state, both hover watches and lock handling. Restore
   global values on release or mode switch. Keep account compactness in `settings.windows`.
   Apply Compact/Expanded to the current members in one update and broadcast, then let
   fitted content reports drive layout. Avoid replacing services or storing a second view flag.
4. Collapse needs a reachable labelled header with its own geometry. Hide members, skip
   their normal slots and preserve their latest fitted sizes for expansion. Hide suppresses
   frame and cards. Neither changes assignments or stops polling. Centralize visibility so
   first fit, `showAll`, desktop placement, hover, raises, GPU rebuild and mode changes cannot
   reveal suppressed cards. Reapply desktop placement on a real show. Remember that
   `moveTop()` can show hidden windows.
5. Compose global lock with group lock on the frame and every card, using click-through,
   menu checks and hover policy. Keep tray actions for Show, Expand and Unlock available
   without interacting with that group. Recheck stable IDs and mode on stale clicks and
   retain access to empty definitions.
6. Extend `Groups.eligible` and drag start checks to exclude hidden, collapsed and locked
   groups as targets and their cards as sources. Invalidate gestures on state transitions.
   Test the intersection of group visibility, global hide/show, desktop switches, lock
   shortcuts, menu moves, release, mode switches, rebuild and restart. Verify pointer pauses
   and cancellations on Windows, macOS and X11, actual native stacking, Task View, mixed-DPI
   monitors and the Wayland menu fallback. Keep physical checks separate from synthetic ones.

### 2026-12-28 — 15.6 complete

**Saved preferences and commands (D142)**

- Every Custom definition retains its ID, order including closed accounts, layout, columns and
  position. Added `accent` (default, teal, blue, violet, rose or amber), `opacity` (null inherits
  global opacity, otherwise 0.5 through 1 in steps of 0.1), `hidden`, `collapsed` and `locked`.
  Only literal true sets a flag. Each invalid or missing field defaults independently. Provider
  definitions and global opacity validation stay compatible with 2.3.0.
- Use the frame menu or *Custom Groups → name* in the tray. Both menus use the same validated
  actions. Main checks mode, current target and previous value before patching the latest group.
  The sandbox receives a typed accent and collapse flag. The name uses text, automatic direction
  and ellipsis, with room reserved for count, accent and the menu or lock. CSS supplies both themes.
- *Compact All* and *Expand All* update open members in one windows patch and broadcast. Individual
  card changes still work. A group never enforces a view on future members. As before, closing a
  window removes its view record. The saved assignment and group settings survive.

**Visibility and recovery (D143)**

- Keep suppressed members in `framePlan`. An empty group still has a tray entry and no frame.
  A collapsed frame has a 328 × 40 CSS pixel plan with no slots. It remains draggable when
  unlocked, with its own menu. Expansion uses the latest fitted dimensions and saved order.
  Hiding suppresses header and cards without clearing collapse or lock. Neither operation stops
  the usage service, notification processing or tray updates.
- `Overlay.requested` is the transient show/hide request. `Overlay.applyPresentation` reconciles
  native lock, fit on release, visibility and hover. First fit, timeout and rebuild all return
  through sync. Do not copy native visibility back over the request during GPU recovery. Check
  visibility before raising. Reapply the desktop selection on show. When only a collapsed frame
  is visible, `Groups.syncHeaders` reads its desktop for members before hide, teardown and follow.
  The desktop selection stays on window records.
- A global toggle includes headers on the current desktop. Global show never clears local hide
  or collapse. Global lock changes in Custom preserve transient visibility. Auto and Free keep
  their show-on-lock behaviour. The tray can *Show Group* even after a global hide. This restores
  only that group on its selected desktops. *Expand Group* and *Unlock Group* clear separate local
  flags. Global lock still wins. Use the existing desktop picker and reset for misplaced windows.
  A menu transfer to an existing frame inherits a surviving member’s visibility, avoiding a lone
  exposed card when the other members are temporarily hidden.

**Hover and interaction (D144–D145)**

- Frame and members resolve the same opacity and effective lock. One Custom frame hover watch
  covers header, gaps and cards. It distributes changes to the visible members. Joining and
  rebuilt cards receive the current state. An opacity change holds the new value until leave.
  Lock disables hover and uses native click-through. Free and Auto retain independent watches.
- Block hidden, collapsed and locked members as drag sources and frames as targets. Include
  presentation flags in drag validation and check saved definitions again before applying a drop.
  In testing a drop on a locked frame alone detached the source as if dropped on open desktop.
  Now the grouped source snaps back. An eligible overlapping frame can still receive a drop.
  Hidden and off-desktop windows have no footprint. Explicit menu moves remain available.

**Reproduction**

```sh
npm run build
node scripts/start.mjs --mock=custom-controls
# Quit before starting another mock or screenshot run.
node scripts/start.mjs --mock=custom-folded
npm run screenshot -- screenshots/target custom-controls custom-controls-light custom-folded custom-folded-light
```

1. In *custom-controls*, Work is teal, compact, locked and 90% opaque. Personal is a violet
   header with two open accounts in Grid. Archive has one open account and is hidden. Check
   all five via the tray. Try the three recovery actions from their individual tray menus.
2. Select another accent and 70% opacity on Work. Move the pointer off and back over the
   header, gap and cards. Check that the entire group changes together. Change global opacity,
   try inheritance, then lock the group and toggle the global lock twice.
3. Mix card sizes, collapse, move and expand. Check order, layout and sizes. Repeat with
   *Compact All* and *Expand All* while collapsed. Hide one group and toggle global visibility.
   Show only one through the tray. Try moving a card into a suppressed group via menus.
4. In *custom-folded*, only the two headers appear, including a long Persian name. Toggle
   from the tray, recover Work and switch modes. Each screenshot pair contains Work then
   Personal. Archive produces no PNG. The light variants use Size 115%.
5. For a restart use an isolated settings store. Normal Custom mocks deliberately reset
   settings every launch. Never reuse the installed app’s data for these checks.

**Verification**

- Windows 11, Node 22.19.0, Electron 44.4.5. Both TypeScript projects and 382/382 tests passed
  (370 existing, 12 new). Tests cover defaults, validation, stale commands, flag combinations,
  compact patches, restart, membership, blocked drops, scaled geometry and fixtures.
- A scratch Electron harness used a separate userData directory, five mock accounts, no
  registered shortcuts, and a temporary SettingsStore file. On the second launch it skipped
  the mock settings update. At Windows 125% and Electron overrides 100% and 150%, verified
  persisted preferences and compact flags, initial suppression, independent tray recovery,
  global shortcut callbacks, all accent choices, hover and opacity inheritance, repeated
  collapse cycles, native click-through flags and card stacking, Size change, always-on-top,
  window rebuilds, service identity and successful mock polls while suppressed. Compared
  compact sizes after the unlocked buttons had returned, since the lock badge is narrower.
- Exercised real menu callbacks with simulated frame context menus, cursor positions, drag
  starts and completions around native window moves, off-desktop checks and desktop adoption.
  Tested cancellation across a collapse and expand, a blocked drop, a successful transfer,
  transfers by menu, last-member close and reopen, empty group edits, stale actions, Free and
  Auto round trips and deletion of a hidden locked group. No physical input or desktop switch.
- `npm run check`, `npm run build`, `npm run site:build` and `npm run site:shot` passed.
  The full `npm run screenshot` exited 1 after an Electron `UnknownVizError` for update-ready/tray.
  Retried that capture successfully in isolation, giving 120 fresh PNGs. Also reran update-ready
  with the four 15.6 variants. Rendered README and the two new site images with the project
  scripts in a scratch copy with separate mock userData during the long screenshot run.
- Reviewed the two new README and website images, the Custom fixtures, long RTL title, both
  themes and nine English and Persian site captures. The social preview’s standalone card and
  pill did not change. The local Electron book at `D:\Clade usage\electron-book.html` was
  unavailable on this machine. No dependencies, collector or sign-in changes.

**Handoff for 15.7 — Integration and handoff**

1. Continue on `feature/custom-groups`. Confirm branch, status and remotes, preserve existing
   work and read D119–D122 and D125–D145. This file remains active. Run the entire acceptance
   checklist above in 15.7, including the upgrade from 2.3.0. The task-specific observations
   above leave the phase-wide checklist open.
2. Use *custom-groups* for mixed frames and a free card, *custom-grid* for fitted rows,
   *custom-drag* for the transfer sequence, and the two 15.6 fixtures for suppression and
   recovery. Also create groups from scratch using menus. Verify duplicate and long labels,
   invalid edits, empty definitions, closed assignments, forgetting a folder, reassignment
   and deletion while members are suppressed. Check the tray with only one window left.
3. Use a disposable userData path and a disk-backed SettingsStore for restart. Seed only once,
   keeping fake sources on subsequent launches. Disable real shortcuts and notifications.
   Check saved order, position, layout, columns, desktop sets, all five new preferences,
   individual open-window sizes and provider choices. Compare equivalent settled states after
   renderer fits. Check that no group-only preference leaks into Free or Auto.
4. Verify real dragging, overlap, pauses and cancellation in native move loops. Test mixed-DPI
   monitors, unplugging and oversized frames. Exercise Task View with just a collapsed header,
   a multi-desktop set, a removed desktop and restart. Try actual shortcut registration,
   click-through, tray input, renderer loss and GPU recovery. These remain unverified on hardware.
   Repeat on macOS and X11, including the 400 ms pause heuristic. On Wayland verify menu moves
   and record compositor restrictions. Never switch the owner’s desktop in an automated test.
5. Check documentation, screenshots, help text and both languages against the final UI.
   Rerun the five project checks plus affected image scripts, inspect fresh PNGs and record
   failures and retries separately. Commit and verify the feature branch. Only when 15.7 is
   complete should the plan be archived and links updated per D88. Keep main, release and
   deployment separate from the task.

### 2026-12-28 — 15.7 complete

**Outcome.** The branch retains Auto on upgrade and supports independent Free and Custom
arrangements. A custom frame can contain Claude and ChatGPT together. Management, linear and
grid layouts, cross-frame drops, desktop inheritance and presentation work with the existing
per-account services. No known blocking integration defect remains in the exercised paths.
The application version stays at 2.3.0. Merge, packaging and publication are separate decisions.

#### Issues reproduced and fixed

- **D146.** Removing the first card via the menu let the next card cover it. Collapse Group →
  Expand All → Ungroup could release two expanded cards at the old pill spacing (75 DIPs).
  Calculate the expanded slots at the header before tearing down a collapsed frame, including
  on a switch to Free. For a covered menu removal, or a late measurement after a compact or
  lock change, look for a clear spot on the same display, including below an occupied row.
  Leave a clear card or an explicit drag position alone. With no suitable space available,
  retain the position. Separate frames can still deliberately overlap.
- **D147.** A right/bottom frame moved two DIPs after a fold cycle at 125%. Anchor from
  the prior plan when the enclosing native size differs by up to two DIPs. At forced 100%
  Windows returned 47 DIPs for a requested 40-DIP header. Reuse that unchanged native
  readback only for a collapsed header. Twelve idle syncs made twelve writes before the fix
  and zero afterwards. A changed origin, width or readback still invalidates the placement.
- **D148.** Reloading a hovered frame left its cards highlighted but the header dim. Replay
  active hover on page load. The existing watcher continues to own the group.
- **D149.** Two Work groups and a literal “#1 · Work” could share a menu label. Number
  literal prefixes as well as duplicate and equally shortened labels. Commands still use IDs.

#### Automated and Windows runtime evidence

`npm run check` passed both TypeScript projects and 392 tests, up ten from 382. The additions
cover missing/truncated/partial files on disk, two release layouts, two native sizing cases,
three covered-card cases, hover replay and the menu prefix collision. `npm run build` passed.

Windows 11, Node 22.19.0, Electron 44.4.5. A temporary test build instrumented the main
process with real BrowserWindows, built preloads and pages, native Menu item callbacks,
editor DOM and IPC. It used mock sources, separate userData directories, disk-backed
SettingsStore files, disabled notifications and shortcut registration, inactive window
showing and a simulated desktop adapter with activation disabled. No installed settings,
credentials or real accounts were used. The harness and logs are local test artifacts.

| Scenario | Checks and observations |
| --- | --- |
| `custom-groups` | Three successive processes per display scale. Seed a 2.3.0-format file once with Claude horizontal in a non-default order at (50,42), ChatGPT off, light theme, opacity 80% and 300 s refresh. Bypass mock reseeding. Compare the complete state after restarting. Create Work and Personal from the menu, move Work independently, change to a three-column grid, assign and close a member. Quit immediately after moving Work to (53,47). Restart again and compare the entire saved state, including IDs, member order, open windows, compact choices, layout, columns, desktop sets, accent, opacity, lock, hidden and collapsed flags. Reopen the closed member and verify order and desktop inheritance. All three scales passed. This exercises the settings format and actual restarts. Installer migration remains manual. |
| Management | Tray and frame callbacks, empty and duplicate groups, blank and over-limit input, trimming, a long Persian name, cancellation, stale commands after deletion, replacement and mode changes, removal and reassignment. Managed an empty group with only one window left. Forgetting mock Claude and Codex folders removed their assignments. |
| `custom-grid` | Native 125% (1536×816 DIP work area), forced 100% (1920×1020) and 150% (1280×680). Three cycles through Size 90/115/130/150/100%, mixed cards, partial rows, 40 columns, oversized stack, reset and four bottom-right fold cycles. Checked fitted slots, no intra-frame overlap, stable return to the original position and zero repeated setBounds on 12 settled syncs. Single-member layouts also covered by fixtures and tests. An oversized layout can extend beyond the work area. Its header stayed reachable. |
| `custom-drag` | Synthetic Windows will-move and moved events around real bounds changes exercised reorders in each layout, joins, transfers, empty cells, detach, duplicate endings, interrupted moves, blocked targets, stale windows, menu fallback and twenty programmatic moves. Used native window order for deliberate overlaps. Gap boundaries and cancelled moves also have unit coverage. |
| `custom-controls` | Six accents in each theme, opacity inheritance and override, hover with injected pointer positions, Compact All and Expand All, independent locks and global precedence, tray recovery and visibility callbacks. Inspected the Windows click-through flag. Deleted a hidden, collapsed and locked group. Custom → Free → Auto → Custom retained preferences and live services. A separate timed run at native 125% observed exactly one successful scheduled poll each for a hidden and a collapsed account over 63 s at a 60 s interval. Both stayed invisible and rescheduled. |
| `custom-folded` and recovery | Toggled header-only visibility, checked the long title and count, destroyed and recreated a frame, and switched to Free after resizing folded cards. Reloaded a hovered frame and forced a mock card renderer to crash and recover. Injected the GPU child-loss event and display change/removal events after off-screen placement. Simulated desktop propagation, header adoption and desktop removal. Verified replacement windows, service and timer identity across grouping, expected live counts and disposed timer cleanup. These bounded runs cannot establish long-term leak freedom. |

**Failures and reruns.** Repeated the failing integration sequences above after their fixes.
At forced 150% the horizontal reorder target initially overlapped another frame. Separated
the frames for that assertion and exercised overlap separately with an explicit top frame.
A later 150% grid sample at Size 115% after 250 ms differed from the planned origin by one
DIP horizontally and two vertically during a refit. Reran the grid and remaining scenarios
with 750 ms for Size changes to settle. All passed without widening the slot tolerance.
No physical pointer or keyboard input, owner desktop activation, physical monitor change
or actual GPU failure was part of these runs.

#### Images, help and documentation

- Two complete `npm run screenshot` passes produced 120 PNGs each. An additional targeted
  run produced 26 Custom and ChatGPT images including tray cards. Reviewed ordinary cards,
  compact pills, Auto frames, mixed layouts, drag stages, editors, collapsed Persian headers,
  both themes and separate captures of all six accents. No capture failed or required a retry.
- `npm run screenshot:readme` produced 11 images. `npm run site:images` produced 29 renders
  and four icons. Reviewed those assets and the regenerated 1280×640 social preview from
  `npm run social-preview`. The owner still needs to upload it in GitHub Settings → General
  → Social preview (D58).
- The first `npm run site:build` failed Persian validation for the Auto and Custom UI names
  in the FAQ. Marked the labels consistently and rebuilt successfully with v2.3.0 metadata.
  `npm run site:shot` passed on its first run. Reviewed all nine full pages, English and
  Persian at 1280 and 390 px in both themes plus English at 1024 px in dark mode. No new
  clipping or broken layout was visible. The mobile image carousel scrolls horizontally.
- Updated README, troubleshooting, About, both site languages, the illustrated editor,
  architecture notes, decisions and project indexes. Archived this plan per D88.
  The local Electron book at `D:\Clade usage\electron-book.html` was inaccessible because
  this machine had no D: drive. Its chapter and changelog update remain outstanding.

#### Manual acceptance still to run

1. Use a disposable test session. Build with `npm run build`, then launch
   `node scripts/start.mjs --mock=custom-groups`. Quit between scenarios. Normal mocks
   reset each time. Use an isolated persistent test profile for the upgrade step below.
2. Select Grouping → Custom. Ungroup the fixtures and recreate Work from a Claude card.
   Move ChatGPT into Work. Create Personal in the tray and assign two Claude cards. Leave one
   free. Drag Work by its header. Confirm the other windows stay put. Try duplicate names,
   Persian text, a blank name, Enter and Escape. Close and reopen an assigned account.
   Forget only a mock account. Close all but one window and manage an empty group in the tray.
3. Launch `custom-grid`. Mix compact and expanded cards. Test one, two, three and forty
   columns. Reorder into an incomplete row. At each display scale try all five Size options.
   Move the frame to a trailing edge and repeat collapse and expand. Check that the header
   remains reachable and that settled cards neither overlap nor drift. Try Reset position.
4. Launch `custom-drag`. Drag a free card by its body, aiming its centre at Work, then at
   Personal and finally at clear desktop space. Reorder in all three layouts. Test gaps,
   overlapping frames, pauses and cancellation. Verify a locked or collapsed target rejects
   drops, a hidden target cannot receive them and Move to Group still works.
5. Launch `custom-controls`. Use the tray to unlock Work, expand Personal and show Archive.
   Check synchronized hover, both themes, all accents, inherited and explicit opacity.
   Compare Compact All with Collapse Group. Try the visibility and lock shortcuts and click
   through a locked window. Verify each local preference survives. Collapse, Expand All and
   immediately Ungroup. Check for covered cards. Repeat with `custom-folded` and switch
   Custom → Free → Auto → Custom.
6. In a separate Windows test session, move a frame between different-DPI displays and unplug
   one. Assign two virtual desktops, move a collapsed header in Task View, expand it, remove
   a selected desktop and reopen. Check its members follow while unrelated frames stay put.
   Verify tray and shortcut recovery. Test real GPU recovery in a disposable environment.
7. For the installer check, use a throwaway OS profile with test accounts on 2.3.0. Save Claude
   side by side and turn ChatGPT grouping off. Upgrade to a test build, restart, verify Auto,
   create custom groups, change their settings and quit immediately after moving a frame.
   Restart again and compare the positions, ordering, desktops and presentation. Check the
   original provider arrangements in Auto. Never use normal reseeded mocks for this step.
8. Repeat input and recovery tests on macOS and X11, including a pause over 400 ms. Verify
   menu-based transfers on Wayland where the compositor can restrict placement and dragging.
