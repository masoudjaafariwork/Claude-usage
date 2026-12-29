# Phase 14 — Groups: every window of one company in one frame

| | |
| --- | --- |
| **Status** | ✅ Done (2026-12-22, groups by default since 2026-12-23, D122) — released as 2.3.0, Windows stacking fix in 2.4.1 (D151). Manual checks pending for frame and card dragging, macOS and Linux. |
| **Depends on** | Phase 7 (a window per account), Phase 12 (ChatGPT windows), Phases 10–11 (virtual desktops) |
| **Size** | One Claude Code session |

## Goal

The user can pack every overlay window of one company — all Claude accounts, or all ChatGPT accounts
— into one group: a frame with a background of its own, the windows in it stacked or side by side at
fixed places and gaps. Moving the frame moves every window in it; a window dragged inside the group
goes into the place it is dropped at. The free mode — every window wherever the user puts it — stays.

## Background

- Owner's request (2026-12-22): "all AI accounts of one company in one packed group (under each
  other or horizontal); moving the group moves all widgets in it, as if packed in one frame; every
  frame has its own background. Both modes: free placement as today, and the packed one, where a
  widget is moved inside its group, but only to fixed, tidy places at a fixed distance."
- Every account has a window of its own (`overlay.ts`, D62); windows are placed freely and
  remembered one by one (`settings.windows[].position`). With three or four accounts, lining them up
  and moving them together was done by hand, window by window.

## Scope

- [x] Setting `groups`: per company (`claude`, `codex`) `null` (free) or `{ layout, position, order }`.
- [x] A frame window per grouped company behind its cards (`groups.ts`): background, header strip
      (mark, name, "N accounts", ⋯), the whole frame a drag region.
- [x] Layout math without Electron (`group-core.ts`): frame size and slots for stacked / side by
      side, the slot a dropped window goes to, order handling, settings sanitizing — unit-tested.
- [x] Dragging the frame moves its windows; a size change of a window (compact / expanded, new data,
      Size) re-packs the group; the frame keeps the edge nearest the screen border, like a card.
- [x] Dragging a window inside the group: it snaps into the slot it was dropped at, the others make
      room; it can't leave the group.
- [x] Menu → *Group Claude windows* / *Group ChatGPT windows* (Stacked / Side by side / Off) in the
      window and tray menus; the frame's own menu (⋯, right-click): layout and *Ungroup*.
- [x] Lock, always on top, Size, Opacity + opaque on hover, show / hide, *Move to display*, *Reset
      position*, displays changed, virtual desktops, a rebuilt window after a GPU death: the frame
      follows its windows.
- [x] Mock flag `--group=<vertical|horizontal>`; screenshot runs render a group as one picture;
      `group-*` variants in `npm run screenshot`; README image `overlay-group.png`.
- [x] README, website line, PROGRESS, BACKLOG, CLAUDE.md, Electron book.

## Out of scope

- Groups the user composes freely (any windows, several groups per company, Claude and ChatGPT
  mixed), named groups, collapsing a group: one group per company is what was asked for.
- A grid (rows × columns) layout; aligning windows of different widths other than left / top.
- Dragging a window out of its group to ungroup it, or onto a group to join it.
- A live preview of the new order while a window is being dragged (the others move at the drop).
- One window that draws several accounts (BACKLOG idea "one combined card").

## Technical notes

- **A frame window, not one big window.** Each card stays the `BrowserWindow` it is — its page,
  service, menu, rebuild and watchdog are untouched. The frame is one more transparent, frameless
  window; `Groups.layout()` sizes it around the cards and puts every card into its slot.
- **Stacking order.** All are topmost windows of the same level; which is above which is the order
  they were last raised in. The cards are put above their frame (`moveTop()`, no focus) whenever the
  frame is shown, gets the focus (a click on it raises it), gets its always-on-top state, or the set
  of shown cards changes (a card shown for the first time keeps its place — possibly under a frame
  made after it). Not parent / child windows: on Windows an owned window follows its owner's virtual
  desktop and has no taskbar button, which Phase 10's per-window desktops are built on.
- **Following a drag.** The frame's `move` event (Windows: throughout a drag) → `layout()` → every
  card `setBounds` to frame position + slot. A layout that moves the frame itself is flagged
  (`laying`) so its own `move` events need no answer.
- **The end of a card's drag.** Windows: `moved` (once, at the end) → `host.dropped()` before the
  fit. macOS: `moved` is `move`; Linux has neither — there the 400 ms position-save debounce counts
  as the drop.
- **Display scaling.** `setPosition` on a 125 % display reads the size back in rounded DIPs and
  writes it again; the window grows by a pixel per move. Grouped cards are placed with `setBounds`
  at their fitted size (`Overlay.size`, from the content size), and the plan uses that size, not
  `getBounds()`. A one-pixel difference between wanted and actual size is rounding, not a change.
- **Virtual desktops.** A group has one set — its first window's; `setDesktops` on a grouped window
  applies to all, and the frame is placed (`VirtualDesktops.place`) like a card.

## Acceptance criteria

- Grouping two Claude windows shows a frame around them; they are stacked / side by side 8 px apart.
- Moving the frame moves both cards; they stay above the frame.
- A card dropped past another one changes places with it; dropped anywhere else it snaps back.
- *Ungroup* removes the frame and leaves the cards where they are, free again.
- Without a group everything is as in 2.2.1.
- `npm run check` passes; screenshots reviewed.

## Manual test checklist (for the user)

- [ ] First start after the update, with two or more windows of one company: they are in a frame
      around the first of them, one under another, without choosing anything (D122). A company with
      one window: no frame, and no *Group … windows* in the menu.
- [ ] Menu → *Group Claude windows*: exactly one of *Stacked* / *Side by side* / *Off* is checked,
      whichever is chosen. *Off*, then *Stacked* again: the frame appears around the first window;
      the others line up under it.
- [ ] Drag the frame by its header: all windows follow without lagging behind noticeably.
- [ ] Drag a window below / above another one and drop it: they change places. Drop it far outside
      the frame: it snaps back into the group.
- [ ] Switch a grouped window between compact and expanded: the frame resizes, the gaps stay.
- [ ] Frame ⋯ → *Side by side*, then *Ungroup*.
- [ ] Add an account while its company is grouped: its window joins the group.
- [ ] Lock, Opacity 70 % (hover the frame), hide / show from the tray, *Show on desktops…* for a
      grouped window (all windows of the group and the frame move together).
- [ ] Restart: the group comes back at the same place, in the same order.
- [ ] macOS / Linux: the same (a dragged window snaps a moment after it stops).

## Prompt

```text
Implement Phase 14 of Claude Usage as specified in docs/phases/phase-14-groups.md.
Read CLAUDE.md, docs/PROGRESS.md and that phase file first. Follow its Scope, Out of scope,
Technical notes and Acceptance criteria. If something in the plan turns out to be wrong or
risky, stop and ask me before deviating. When done: fill in the phase file's Result section,
set its status, move it to docs/archive/phases/, update docs/PROGRESS.md and docs/BACKLOG.md,
and give me the manual test steps.
```

## Result

Delivered on 2026-12-22 (session 59), in the session that planned it — the owner asked for the
feature directly, so plan and implementation are one commit and this file was written straight into
the archive.

- New: `src/main/group-core.ts` (+ tests, 7), `src/main/groups.ts`, `src/preload/group-preload.ts`,
  `src/renderer/group.html` / `group.css` / `group.ts`; `settings.groups`; `Overlay.grouped`,
  `.size`, `.moveTo()`, host hooks `fitted` / `dropped`; menu items and `buildGroupMenu`;
  `--group=`; `captureGroup` for screenshot runs. Decisions D119–D121.
- Verified on Windows 11 (125 % display, four monitors) in mock runs driven through the main
  process's inspector: the cards follow a moved frame, stay above it after the frame was raised and
  focused, a card "dropped" past the other changes places, *Side by side* and *Ungroup* from the
  frame's menu. Found and fixed on the way: a new frame above the screen's top edge, a second card
  under the frame, windows growing a pixel per move (D121). 276 unit tests pass.
- Not verified: a real mouse drag of the frame and of a card (smoothness; whether a click without a
  move leaves anything behind), the real app with real accounts, a restart with a saved group,
  virtual desktops with a group, macOS and Linux (the drop is a 400 ms debounce there).
- Follow-ups (ideas): a live preview of the new order during a drag; grids; dragging a window out of
  / into a group.

**Follow-up, 2026-12-23 (session 60, D122)** — after the owner's first try of the build:

- Groups are the default: every company's windows are packed (stacked) unless turned off. The
  setting is `{ on, layout, position, order }` per company, never `null`; a missing, unreadable or
  `null` entry is the default (this also turns yesterday's stored `null` into "grouped").
- A group is two windows or more: one window of a company has no frame and no menu entry — so a
  user with one account sees the app as before. (This replaces "a frame … for a company that has a
  window" above; the acceptance line "Without a group everything is as in 2.2.1" now reads "with
  *Off*, or one window per company".)
- Fixed: *Stacked* and *Off* both shown as checked in *Group … windows* — a separator had split the
  three radio items into two radio groups.
- Verified in mock runs through the inspector: one checked item in each of the three states, *Off* /
  *Side by side* from the main menu, one of two windows closed (frame gone, the other stays, free),
  one window per company with `--group` (no frame). 277 unit tests pass.
- New known limit, since it now happens by default: a group is not wrapped, so many expanded
  windows stacked can be higher than the display (PROGRESS → Known issues). Idea: wrap into a
  second column / row, or pick the layout that fits when a group forms by default.
