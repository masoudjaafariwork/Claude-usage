# Phase 15 — Custom account groups

| | |
| --- | --- |
| **Status** | In Progress (2026-12-28). Tasks 15.1–15.4 complete. Next session — 15.5 |
| **Depends on** | [Phase 14](../archive/phases/phase-14-groups.md), including desktop support from Phases 10–11 |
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
- [ ] **15.5** Drag cards across groups and between a group and the desktop.
- [ ] **15.6** Add group appearance, compact/expanded actions, collapse, hide and lock.
- [ ] **15.7** Verify the complete workflow, fix regressions and finish documentation.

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

- [ ] Upgrade from 2.3.0 with Claude horizontal and ChatGPT off. Both choices survive a restart.
- [ ] Build Work and Personal from the example. Move Work and change its monitor or desktops.
      Personal and the free card remain where they were.
- [ ] Set Work to Grid, add a third card and reorder it. Resize a card. Check for overlap or
      position drift at 100%, 125% and 150% display scaling where available.
- [ ] Transfer a card via menu and by drag, detach it, then close and reopen an assigned account.
      No card appears twice or loses its account-specific state.
- [ ] Hide one group, collapse another, lock and recover through the tray. Toggle global visibility.
      Rebuild or restart and check preferences, placement and desktop membership.
- [ ] Switch Custom → Free → Auto → Custom. Recover the custom arrangement. Ungroup Work and
      confirm all its open cards remain visible and independently movable.
- [ ] Automated checks pass. Record which native interactions and operating systems were verified.

## Prompt

For each new session use the following common instructions with **one** task line from the table.
The branch is shared across sessions. Preserve previous work, including uncommitted files.

```text
Work on feature/custom-groups in the Claude Usage repository. Confirm the branch and inspect
git status before editing. Read CLAUDE.md, docs/PROGRESS.md, docs/BACKLOG.md and
docs/phases/phase-15-custom-groups.md, including the last handoff. Implement only the task
specified below. Follow its completion criteria and the shared behaviour in the plan.
Run npm run check and the applicable UI, screenshot and documentation checks from CLAUDE.md.
For visible changes update README and the English and Persian site with matching pictures.
Record results, checks, remaining gaps and the next task in the plan and project trackers.
Keep the plan active through 15.6. Commit the task changes and push feature/custom-groups to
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
  Linear drops keep D120. All drops still stay within their frame.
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
