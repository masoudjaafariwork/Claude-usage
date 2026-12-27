# Phase 15 — Custom account groups

| | |
| --- | --- |
| **Status** | In Progress (2026-12-27). Task 15.1 complete. Next session — 15.2 |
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
- [ ] **15.2** Run multiple independent frames and verify mixed groups with mock data.
- [ ] **15.3** Add mode selection, named groups and menu-based account moves.
- [ ] **15.4** Add configurable grids and grid reordering.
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
