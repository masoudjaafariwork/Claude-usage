// One frame behind each active group. Cards keep their own windows, services and provider.
// Only sync reconciles membership. A frame's last resolved group identifies its previous occupants
// during that transition, while the settings retain the full order (including closed accounts).
import { BrowserWindow, ipcMain, screen, type Display, type IpcMainEvent, type Rectangle } from 'electron';
import { join } from 'node:path';
import type { GroupFrameState } from '../shared/types';
import { collapsedPlan, GROUP_METRICS, groupPlan, type GroupPlan } from './group-core';
import { containsCard, destination, dropPatch, validBounds } from './group-drop';
import { frameBounds, framePlan, framePosition, groupDesktops, resetOnRemoval, restoreCardOrder, unfoldedSlots } from './group-lifecycle';
import { groupForAccount, type ResolvedGroup } from './group-membership';
import { presentation } from './group-presentation';
import { HoverWatch } from './hover';
import type { RotatingLog } from './log';
import type { Overlay } from './overlay';
import { AttemptBudget, isCleanExit } from './recovery-core';
import type { SettingsStore } from './settings';
import type { VirtualDesktops } from './virtual-desktops';
import type { DesktopSet } from './virtual-desktops-core';
import { APP_ICON_PATH, applyAlwaysOnTop, applyLocked, isReachable, topFrame, windowsFromTop } from './window';
import { freeSpot, releaseBounds, type Placement } from './window-core';

export interface GroupsHost {
  readonly settings: SettingsStore;
  readonly log: RotatingLog;
  /** Screenshot run: no hover, no virtual desktops. */
  readonly screenshot: boolean;
  readonly desktops: VirtualDesktops;
  /** The open overlay windows. */
  overlays(): readonly Overlay[];
  /** The group's own menu (layout, ungroup), for its ⋯ button and a right-click on the frame. */
  showMenu(group: ResolvedGroup, win: BrowserWindow, current: () => boolean): void;
  /** Invalidate an editor tied to the old frame even on a standalone rebuild. */
  frameRemoved(): void;
  broadcast(): void;
  isQuitting(): boolean;
}

interface Frame {
  group: ResolvedGroup;
  /** Ignore only this frame's own setBounds events. */
  laying: boolean;
  activation: number;
  size: { width: number; height: number };
  /** The slots actually laid out, including the member being dragged. */
  slots: GroupPlan['slots'];
  placement?: Placement;
  /** Last user placement at its fitted size, before growth can clamp it to a different edge. */
  anchor?: { bounds: Rectangle; area: Rectangle };
  readonly win: BrowserWindow;
  readonly hover: HoverWatch;
  hovered: boolean;
  /** The page is there: the frame may be shown, and gets its state. */
  loaded: boolean;
  /** Sized around its windows once, all of them at their real size: from then on a size change keeps the edge nearest the screen border. */
  settled: boolean;
  /** What was applied last, so a sync only touches what changed. */
  scale: number;
  locked: boolean | null;
  onTop: boolean | null;
  desktops: string | null;
  sent: string | null;
  /** The shown windows that were put above the frame last (their ids). */
  above: string;
  orderTimer?: NodeJS.Timeout;
  saveTimer: NodeJS.Timeout | null;
}

function planFor(group: ResolvedGroup, members: readonly Overlay[], scale: number) {
  if (group.mode === 'custom' && group.collapsed) return collapsedPlan(scale);
  return groupPlan(group.layout, members.map((m) => m.size), scale, group.mode === 'custom' ? group.columns : undefined);
}

export class Groups {
  private readonly frames = new Map<string, Frame>();
  private disposed = false;
  private activation = 0;

  constructor(private readonly host: GroupsHost) {
    ipcMain.on('group:menu', this.onMenu);
  }

  private readonly onMenu = (event: IpcMainEvent) => {
    const frame = [...this.frames.values()].find((f) => !f.win.isDestroyed() && event.sender === f.win.webContents);
    if (frame && event.senderFrame === event.sender.mainFrame) this.showMenu(frame);
  };

  private look({ group }: Frame) {
    return presentation(this.host.settings.get(), group.mode === 'custom' ? group : undefined);
  }

  private showMenu(frame: Frame): void {
    const current = () => this.current(frame) && frame.group.mode === this.host.settings.get().groupMode &&
      frame.win.isVisible() && !this.look(frame).locked && this.look(frame).frame;
    if (current()) this.host.showMenu(frame.group, frame.win, current);
  }

  private current(frame: Frame): boolean {
    return this.frames.get(frame.group.id) === frame && !frame.win.isDestroyed() && !this.host.isQuitting();
  }

  private frameFor(overlay: Overlay): Frame | undefined {
    if (!overlay.grouped || overlay.win.isDestroyed()) return;
    const group = groupForAccount([...this.frames.values()].map((f) => f.group), overlay.account);
    return group && this.frames.get(group.id);
  }

  private members(frame: Frame): Overlay[] {
    const live = this.host.overlays().filter((o) => !o.win.isDestroyed());
    return frame.group.members.flatMap((key) => live.find((o) => o.account === key) ?? []);
  }

  /** A desktop picker change or a move in Task View affects just this window's current group. */
  adoptDesktop(overlay: Overlay, set: DesktopSet): void {
    const frame = this.frameFor(overlay);
    if (!frame) return;
    const members = this.members(frame);
    for (const member of members) {
      if (member === overlay) continue;
      this.host.desktops.carryOver(overlay.win, member.win);
      member.setDesktops(set);
    }
    if (this.current(frame) && frame.win.isVisible()) this.placeOnDesktop(frame, members);
  }

  windows(): BrowserWindow[] {
    return [...this.frames.values()].map((f) => f.win).filter((win) => !win.isDestroyed());
  }

  /** A collapsed frame stands in for its cards when toggling the current desktop. */
  visibleHere(): Overlay[] {
    const here = this.host.overlays().filter((o) => o.isVisibleHere());
    for (const frame of this.frames.values()) {
      if (frame.group.mode === 'custom' && frame.group.collapsed && this.current(frame) &&
          frame.win.isVisible() && this.host.desktops.isOnCurrentDesktop(frame.win)) here.push(...this.members(frame));
    }
    return here;
  }

  /** Only on explicit reveal when there is no visible card to activate. */
  activateHeader(): void {
    const visible = [...this.frames.values()].find((f) => this.current(f) && f.win.isVisible());
    if (visible) this.host.desktops.activate(visible.win);
  }

  holdHover(id?: string): void {
    for (const { group, hover } of this.frames.values()) {
      if (id ? group.id === id : group.mode === 'auto' || group.opacity === null) hover.holdUntilLeave();
    }
  }

  /** Capture in resolution order even when frames finished loading or were reopened in another order. */
  screenshots() {
    const { packed, free } = framePlan(this.host.settings.get(), this.host.overlays());
    return [
      ...[...packed.values()].flatMap(({ group, members }) => {
        if (group.mode === 'custom' && group.hidden) return [];
        const frame = this.frames.get(group.id);
        if (!frame?.loaded || !this.current(frame)) throw new Error('Group frame is not ready');
        return { frame: frame.win, members: this.look(frame).cards ? members.map((o) => o.win) : [] };
      }),
      ...free.map((o) => o.win),
    ];
  }

  /** Reconcile once per tray update. No inactive configuration is cleared on a mode switch. */
  sync(): void {
    if (this.disposed || this.host.isQuitting()) return;
    this.syncHeaders();
    const { settings } = this.host;
    const { packed, free } = framePlan(settings.get(), this.host.overlays());
    for (const overlay of this.host.overlays()) overlay.revalidateDrag();
    for (const frame of this.frames.values()) {
      if (packed.has(frame.group.id) && !frame.win.isDestroyed()) continue;
      const { group } = frame;
      if (group.mode === 'custom' && group.collapsed && this.current(frame)) {
        const released = this.members(frame).filter((o) => free.includes(o));
        if (released.length) {
          const header = frame.win.getBounds();
          const slots = unfoldedSlots(group, released.map((o) => o.size), settings.get().scale,
            header, screen.getDisplayMatching(header).workArea, isReachable, frame.anchor?.bounds);
          slots.forEach(({ x, y }, i) => released[i]!.moveTo(x, y));
        }
      }
      const reset = !packed.has(frame.group.id) && resetOnRemoval(settings.get(), frame.group);
      this.destroy(frame, reset);
    }
    for (const overlay of free) overlay.applyPresentation(false);
    for (const [id, { group, members }] of packed) {
      const existing = this.frames.get(id);
      const { source, set, changes } = groupDesktops(members, existing?.group);
      // A menu transfer after showing just one group must not expose one slot of a hidden
      // destination. A newly formed frame with a mix of requests shows all of its cards.
      const requested = existing ? source.requested : members.some((m) => m.requested);
      for (const member of members) member.requested = requested;
      for (const member of changes) {
        this.host.desktops.carryOver(source.win, member.win);
        member.setDesktops(set);
      }
      const frame = existing ?? this.create(group, members);
      frame.group = group;
      this.layout(frame, members);
      for (const member of members) member.applyPresentation(true);
      this.applyLook(frame, members);
      this.applyVisibility(frame, members);
      this.send(frame, members.length);
      if (group.mode === 'custom') {
        for (const member of members) member.setHovered(frame.hovered && member.isVisible());
      }
    }
  }

  fitted(overlay: Overlay): void {
    const frame = this.frameFor(overlay);
    if (frame) this.layout(frame);
  }

  /** After a menu detach the remaining members may have filled the old slot.
   * Never adjust an explicit drag-to-desktop position this way. */
  clearReleasedSlot(account: string, source: string): void {
    const frame = this.frames.get(source);
    const card = this.host.overlays().find((o) => o.account === account);
    if (!frame || !card || card.grouped || !card.isVisible()) return;
    const current = card.win.getBounds();
    const area = screen.getDisplayMatching(current).workArea;
    const others = this.units().filter((u) => u !== card && u.win.isVisible()).map((u) => u.win.getBounds());
    const next = releaseBounds(area, current, others);
    if (next !== current) card.moveTo(next.x, next.y);
  }

  /** Compare identities and assignments, never labels, content sizes or moving origins.
   * Check on sync as well as release so a mode round trip cannot revive an old gesture. */
  dragContext(overlay: Overlay): string | null {
    const { host } = this;
    const state = host.settings.get();
    const live = host.overlays();
    if (this.disposed || host.isQuitting() || host.screenshot || state.locked || !live.includes(overlay) ||
        !overlay.interactive || !overlay.isVisibleHere() || !overlay.fitted) return null;
    const { packed } = framePlan(state, live);
    if (packed.size !== this.frames.size) return null;
    const frames = [];
    for (const [id, { group, members }] of packed) {
      const frame = this.frames.get(id);
      if (!frame || !this.current(frame) || frame.laying || frame.group.layout !== group.layout ||
          frame.group.members.length !== members.length || frame.group.members.some((k, i) => k !== group.members[i])) return null;
      if (!frame.loaded && frame.win.isVisible()) return null;
      if (group.mode === 'custom' && (frame.group.mode !== 'custom' || frame.group.columns !== group.columns ||
          frame.group.hidden !== group.hidden || frame.group.collapsed !== group.collapsed || frame.group.locked !== group.locked)) return null;
      const eligible = this.eligible(frame);
      if (members.includes(overlay) && !eligible) return null;
      const controls = group.mode === 'custom' && [group.columns, group.hidden, group.collapsed, group.locked];
      frames.push([id, frame.win.id, group.layout, controls, eligible, members.map((o) => [o.account, o.win.id])]);
    }
    return JSON.stringify([state.groupMode, overlay.account, overlay.win.id, frames]);
  }

  private eligible(frame: Frame): boolean {
    return this.current(frame) && frame.loaded && !frame.laying && frame.locked === false && this.look(frame).draggable &&
      frame.win.isVisible() && this.host.desktops.isOnCurrentDesktop(frame.win);
  }

  /** Resolve from final native bounds before applying deferred sizes or changing either frame. */
  dropped(overlay: Overlay): boolean {
    const { host } = this;
    const state = host.settings.get();
    if (!overlay.account || state.groupMode === 'free' || this.dragContext(overlay) === null) return false;
    const source = this.frameFor(overlay);
    if (source && !this.eligible(source)) return false;
    const card = overlay.win.getBounds();
    const frames = state.groupMode === 'custom' ? state.customGroups.flatMap(({ id }) => this.frames.get(id) ?? [])
      : [...this.frames.values()];
    const candidates = frames.map((f) => ({
      group: f.group, win: f.win, bounds: f.win.getBounds(), slots: f.slots,
      eligible: this.eligible(f), activation: f.activation,
    }));
    if (candidates.some((f) => f.eligible && !validBounds(f.bounds))) return false;
    const target = state.groupMode === 'auto'
      ? candidates.find((f) => f.win === source?.win)
      : destination(candidates, card, topFrame);
    // A blocked frame cannot accept a card. Do not detach a grouped source by accident either.
    if (!target && source && candidates.some((f) => f.win.isVisible() && containsCard(f.bounds, card) &&
        host.desktops.isOnCurrentDesktop(f.win))) return false;
    const patch = dropPatch(state, overlay.account, source?.group.id ?? null, target, card);
    if (!patch) return false;
    host.settings.update(patch);
    host.broadcast();
    return true;
  }

  /** In Task View a collapsed frame is the only window that can be moved. Read its
   * desktop before hiding or replacing it and pass its last location back to the cards. */
  syncHeaders(): void {
    if (this.host.screenshot) return;
    const { desktops } = this.host;
    for (const frame of this.frames.values()) {
      if (frame.group.mode !== 'custom' || !frame.group.collapsed || frame.win.isDestroyed() || !frame.win.isVisible()) continue;
      const members = this.members(frame);
      const set = members[0]?.view.desktops;
      if (!set || frame.desktops !== JSON.stringify(set)) continue;
      const actual = desktops.actualDesktop(frame.win, set);
      for (const member of members) {
        desktops.carryOver(frame.win, member.win);
        if (actual) member.setDesktops(actual);
      }
    }
  }

  /** A frame follows its cards on a virtual desktop switch (Phase 11). */
  followDesktop(): void {
    this.syncHeaders();
    for (const frame of this.frames.values()) {
      if (this.current(frame) && frame.win.isVisible()) this.placeOnDesktop(frame, this.members(frame));
    }
  }

  /** One unit per frame or free card for display moves, monitor removal and the tray's reset. */
  private units() {
    const frames = [...this.frames.values()].filter((f) => this.current(f));
    return [...frames, ...this.host.overlays().filter((o) => !o.grouped && !o.win.isDestroyed())];
  }

  moveToDisplay(display: Display, target: Overlay | null): void {
    const units = this.units();
    const wanted = target && (this.frameFor(target)?.win ?? target.win);
    const others: Rectangle[] = wanted ? units.filter((u) => u.win !== wanted).map((u) => u.win.getBounds()) : [];
    for (const unit of units) {
      const { win, size } = unit;
      if (wanted && win !== wanted) continue;
      const position = freeSpot(display.workArea, size, others);
      if ('group' in unit) {
        unit.anchor = undefined;
        for (const member of this.members(unit)) member.cancelDrag();
        win.setBounds({ ...position, ...size });
      } else {
        unit.cancelDrag();
        unit.moveTo(position.x, position.y);
      }
      others.push(win.getBounds());
    }
    this.sync();
  }

  ensureOnScreen(): void {
    for (const frame of this.frames.values()) {
      if (!this.current(frame) || isReachable(frame.win.getBounds())) continue;
      const first = this.members(frame)[0];
      if (first) this.moveToDisplay(screen.getPrimaryDisplay(), first);
    }
  }

  /** GPU recovery replaces every frame. A single lost frame is replaced by the next sync. */
  recreate(): void {
    this.syncHeaders();
    for (const frame of this.frames.values()) this.destroy(frame);
    this.sync();
  }

  dispose(): void {
    this.disposed = true;
    ipcMain.removeListener('group:menu', this.onMenu);
    for (const frame of this.frames.values()) this.destroy(frame);
  }

  // --- A frame -----------------------------------------------------------------------------------------

  private create(group: ResolvedGroup, members: readonly Overlay[]): Frame {
    const { host } = this;
    const { scale } = host.settings.get();
    const plan = planFor(group, members, scale);
    // Where it was; a new group goes around its first window, where that one is.
    const saved = group.position;
    const first = members[0]?.win.getBounds();
    const around = first
      ? { x: first.x - Math.round(GROUP_METRICS.padding * scale), y: first.y - Math.round(GROUP_METRICS.header * scale) }
      : screen.getPrimaryDisplay().workArea;
    // … but on its display: a window at the screen's top edge has no room above it for the header.
    const area = screen.getDisplayMatching(first ?? { ...around, width: plan.width, height: plan.height }).workArea;
    const position =
      saved && isReachable({ ...saved, width: plan.width, height: plan.height })
        ? saved
        : {
            x: Math.max(area.x, Math.min(around.x, area.x + area.width - plan.width)),
            y: Math.max(area.y, Math.min(around.y, area.y + area.height - plan.height)),
          };

    const win = new BrowserWindow({
      ...position,
      width: plan.width,
      height: plan.height,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      title: 'Claude Usage',
      ...(process.platform === 'linux' ? { icon: APP_ICON_PATH } : {}),
      webPreferences: {
        preload: join(__dirname, '../preload/group-preload.js'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        spellcheck: false,
        zoomFactor: scale,
      },
    });
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

    // As for the cards (overlay.ts): physical pixels on Windows and Linux.
    const physical = process.platform !== 'darwin';
    const frame: Frame = {
      group,
      laying: false,
      activation: 0,
      size: { width: plan.width, height: plan.height },
      slots: plan.slots,
      win,
      hovered: false,
      hover: new HoverWatch({
        cursor: () => (physical ? screen.dipToScreenPoint(screen.getCursorScreenPoint()) : screen.getCursorScreenPoint()),
        bounds: () => (physical ? screen.dipToScreenRect(win, win.getBounds()) : win.getBounds()),
        onThisDesktop: () => host.desktops.isOnCurrentDesktop(win),
        onChange: (hovered) => {
          frame.hovered = hovered;
          if (!this.current(frame)) return;
          if (frame.loaded) win.webContents.send('group:hover', hovered);
          if (frame.group.mode === 'custom') {
            for (const member of this.members(frame)) member.setHovered(hovered && member.isVisible());
          }
        },
      }),
      loaded: false,
      settled: false,
      scale,
      locked: null,
      onTop: null,
      desktops: null,
      sent: null,
      above: '',
      saveTimer: null,
    };
    this.frames.set(group.id, frame);
    if (position !== saved) host.settings.update(framePosition(host.settings.get(), group, position));

    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event) => event.preventDefault());
    // Chromium's remembered zoom level would win over zoomFactor (D38).
    win.webContents.on('did-navigate', () => {
      if (this.current(frame)) win.webContents.setZoomFactor(host.settings.get().scale);
    });
    win.webContents.on('did-finish-load', () => {
      if (!this.current(frame)) return;
      frame.loaded = true;
      frame.sent = null;
      frame.hover.replay();
      this.sync(); // shown now, with its state
    });
    const reloadBudget = new AttemptBudget(3, 10 * 60_000);
    win.webContents.on('render-process-gone', (_event, details) => {
      if (!this.current(frame) || isCleanExit(details)) return;
      frame.loaded = false;
      for (const overlay of host.overlays()) overlay.revalidateDrag();
      frame.hover.setActive(false);
      if (!reloadBudget.take()) {
        host.log.error('Group frame keeps crashing, stopping automatic reloads');
        return;
      }
      host.log.warn('Group frame page is gone, reloading it');
      win.webContents.reload();
    });
    // The user drags the frame: its windows go along, step by step. (A layout moves them itself.)
    win.on('move', () => {
      if (!this.current(frame)) return;
      if (!frame.laying) this.layout(frame);
      if (frame.saveTimer) clearTimeout(frame.saveTimer);
      frame.saveTimer = setTimeout(() => {
        if (this.current(frame)) this.savePosition(frame);
      }, 400);
    });
    win.on('will-move', () => { frame.activation = ++this.activation; });
    win.on('focus', () => {
      if (!this.current(frame)) return;
      frame.activation = ++this.activation;
      this.raise(this.members(frame));
    });
    // Windows can raise a frame without focus, or finish raising it after the focus handler.
    if (process.platform === 'win32' && !host.screenshot) {
      win.hookWindowMessage(0x0047 /* WM_WINDOWPOSCHANGED */, () => this.checkOrderSoon(frame));
    }
    win.on('closed', () => {
      if (this.frames.get(group.id) !== frame) return;
      this.destroy(frame);
      queueMicrotask(() => this.sync());
    });
    win.on('show', () => this.updateHover(frame));
    win.on('hide', () => this.updateHover(frame));
    // Right-clicking the drag area on Windows opens the native system menu; show the group's instead.
    win.on('system-context-menu', (event) => {
      event.preventDefault();
      this.showMenu(frame);
    });
    // Alt+F4 must not close a frame. Auto needs two open members, Custom only one.
    win.on('close', (event) => {
      if (!host.isQuitting()) event.preventDefault();
    });

    void win.loadFile(join(__dirname, '../renderer/group.html')).catch((err) => {
      if (this.current(frame)) host.log.error(`Group frame failed to load: ${err}`);
    });
    host.log.info(`Group frame created (${group.mode}, ${group.layout})`);
    return frame;
  }

  /** Flush a pending move before teardown, including a fast mode switch, GPU rebuild or quit. */
  private savePosition(frame: Frame, reset = false): void {
    if (frame.saveTimer) clearTimeout(frame.saveTimer);
    frame.saveTimer = null;
    const { settings } = this.host;
    if (reset) {
      settings.update(framePosition(settings.get(), frame.group, null));
    } else if (!frame.win.isDestroyed()) {
      const { x, y } = frame.win.getBounds();
      settings.update(framePosition(settings.get(), frame.group, { x, y }));
    }
  }

  private destroy(frame: Frame, reset = false): void {
    if (this.frames.get(frame.group.id) !== frame) return;
    if (reset || frame.saveTimer) this.savePosition(frame, reset);
    this.frames.delete(frame.group.id);
    clearTimeout(frame.orderTimer);
    this.host.frameRemoved();
    frame.hover.setActive(false);
    if (frame.win.isDestroyed()) return;
    frame.win.removeAllListeners();
    frame.win.destroy();
  }

  /** Size, lock, always on top and virtual desktops, as its windows have them. */
  private applyLook(frame: Frame, members: readonly Overlay[]): void {
    const { scale, alwaysOnTop } = this.host.settings.get();
    const { locked } = this.look(frame);
    if (frame.scale !== scale) {
      frame.scale = scale;
      frame.win.webContents.setZoomFactor(scale);
    }
    if (frame.locked !== locked) {
      frame.locked = locked;
      applyLocked(frame.win, locked);
    }
    if (frame.onTop !== alwaysOnTop) {
      frame.onTop = alwaysOnTop;
      applyAlwaysOnTop(frame.win, alwaysOnTop);
      this.raise(members);
    }
    const desktops = JSON.stringify(members[0]?.view.desktops ?? null);
    if (frame.desktops !== desktops && frame.win.isVisible()) this.placeOnDesktop(frame, members);
    this.updateHover(frame);
  }

  /** Sizes the frame around its windows and puts each window into its slot. */
  private layout(frame: Frame, members = this.members(frame)): void {
    if (!this.current(frame) || frame.laying || !members.length) return;
    const { group } = frame;
    const plan = planFor(group, members, this.host.settings.get().scale);
    const current = frame.win.getBounds();
    const area = screen.getDisplayMatching(current).workArea;
    const last = frame.placement?.actual;
    const savedArea = frame.anchor?.area;
    if (!frame.settled || last?.x !== current.x || last.y !== current.y ||
        savedArea?.x !== area.x || savedArea.y !== area.y || savedArea.width !== area.width || savedArea.height !== area.height) {
      frame.anchor = undefined;
    }
    const next = frameBounds(current, frame.size, plan, area, frame.settled, isReachable, frame.placement, frame.anchor?.bounds);
    if (frame.settled && next !== current && !frame.anchor) {
      frame.anchor = { bounds: { x: current.x, y: current.y, ...frame.size }, area };
    }
    frame.size = { width: plan.width, height: plan.height };
    frame.slots = plan.slots;
    // A reopening member reports a provisional size. Keep the existing frame's anchor.
    frame.settled ||= members.every((m) => m.fitted);
    frame.laying = true;
    try {
      let origin = current;
      if (next !== current) {
        frame.win.setBounds(next);
        origin = frame.win.getBounds();
        frame.placement = { wanted: next, actual: origin, headerOnly: !plan.slots.length };
      }
      members.forEach((member, i) => {
        const slot = plan.slots[i];
        // A window the user is dragging is left alone until it is dropped.
        if (!slot || member.isDragging || member.win.isDestroyed()) return;
        member.moveTo(origin.x + slot.x, origin.y + slot.y);
      });
    } finally {
      frame.laying = false;
    }
  }

  /** A collapsed header remains visible without showing any of its members. */
  private applyVisibility(frame: Frame, members: readonly Overlay[]): void {
    const look = this.look(frame);
    const wanted = look.frame && members.some((m) => look.cards ? m.isVisible() : m.requested);
    const { win } = frame;
    if (wanted && !win.isVisible()) {
      if (!frame.loaded) return; // shown once its page is there (did-finish-load syncs again)
      win.showInactive();
      this.placeOnDesktop(frame, members); // a hidden window has lost its desktop (Windows)
      applyAlwaysOnTop(win, this.host.settings.get().alwaysOnTop);
      frame.above = '';
    } else if (!wanted && win.isVisible()) {
      win.hide();
    }
    // A window that is shown for the first time (or again, or rebuilt) keeps its place in the stacking
    // order — which may be under the frame, a window made after it: every such change puts them on top.
    const shown = win.isVisible() ? members.filter((m) => m.isVisible()).map((m) => m.win.id).join(',') : '';
    if (shown !== frame.above) {
      frame.above = shown;
      this.raise(members);
    }
    // Also cover a desktop switch or a card slipping behind an unmoved frame.
    if (shown) this.checkOrderSoon(frame);
  }

  /** Coalesce native moves and syncs. Read current membership outside the native
   * message handler, after Windows has finished changing the stacking order. */
  private checkOrderSoon(frame: Frame): void {
    if (process.platform !== 'win32' || this.host.screenshot || frame.orderTimer || !this.current(frame)) return;
    frame.orderTimer = setTimeout(() => {
      frame.orderTimer = undefined;
      if (!this.current(frame) || !this.look(frame).cards) return;
      const cards = this.members(frame).filter((m) => m.look.cards).map((m) => m.win);
      try {
        restoreCardOrder(frame.win, cards, windowsFromTop);
      } catch (err) {
        // moveAbove can reject a native target that went away. Retry on the next sync.
        if (this.current(frame)) this.host.log.warn(`Could not restore group window order: ${err}`);
      }
    }, 32);
  }

  /** The cards already share a set. Use their last Windows desktop when outside the set. */
  private placeOnDesktop(frame: Frame, members: readonly Overlay[]): void {
    if (this.host.screenshot || frame.win.isDestroyed()) return;
    const set = members[0]?.view.desktops ?? null;
    frame.desktops = JSON.stringify(set);
    if (members[0]) this.host.desktops.carryOver(members[0].win, frame.win);
    const save = this.host.desktops.place(frame.win, set);
    // A collapsed header may be the only window to see a removed desktop.
    if (save !== undefined && frame.group.mode === 'custom' && frame.group.collapsed) {
      frame.desktops = JSON.stringify(save);
      for (const member of members) member.setDesktops(save);
    }
  }

  /** Puts the group's shown windows above its frame, without giving them the focus. */
  private raise(members: readonly Overlay[]): void {
    for (const member of members) if (member.look.cards && member.isVisible()) member.win.moveTop();
  }

  /** Opaque on hover (D57), as for the cards: watched only while it matters. */
  private updateHover(frame: Frame): void {
    frame.hover.setActive(!this.host.screenshot && frame.loaded && this.current(frame) && frame.win.isVisible() && this.look(frame).hover);
  }

  private send(frame: Frame, count: number): void {
    if (!frame.loaded || frame.win.isDestroyed()) return;
    const { opacity, locked } = this.look(frame);
    const { group } = frame;
    const common = { count, opacity, locked };
    const state: GroupFrameState = group.mode === 'auto'
      ? { ...common, mode: 'auto', layout: group.layout, provider: group.provider }
      : { ...common, mode: 'custom', layout: group.layout, name: group.name, accent: group.accent, collapsed: group.collapsed };
    const text = JSON.stringify(state);
    if (text === frame.sent) return;
    frame.sent = text;
    frame.win.webContents.send('group:state', state);
  }
}
