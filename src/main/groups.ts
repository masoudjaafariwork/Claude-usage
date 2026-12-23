// Groups (Phase 14): every overlay window of one company packed into one frame. A group is a setting
// per company (menu → Group Claude windows / Group ChatGPT windows), on by default (D122): while it is
// on and the company has two windows or more, a frame window of
// the app's own lies behind that company's cards — a background and a header strip — and the cards sit
// in it at fixed slots, one under another or side by side (group-core.ts). Dragging the frame moves
// every card along; a card dragged inside its group snaps into the slot it was dropped at (the others
// make room); a card can't leave its group other than by ungrouping. The cards stay the windows they
// are (overlay.ts): the frame only places them, and keeps them above itself.
import { BrowserWindow, ipcMain, screen, type Display, type Rectangle } from 'electron';
import { join } from 'node:path';
import type { GroupFrameState, Provider } from '../shared/types';
import { GROUP_METRICS, GROUP_MIN_WINDOWS, GROUP_PROVIDERS, dropIndex, groupPlan, movedKey, orderedKeys, type GroupSettings } from './group-core';
import { HoverWatch } from './hover';
import type { RotatingLog } from './log';
import type { Overlay } from './overlay';
import type { SettingsStore } from './settings';
import type { VirtualDesktops } from './virtual-desktops';
import { APP_ICON_PATH, applyAlwaysOnTop, applyLocked, isReachable } from './window';
import { freeSpot, resizedBounds, type Rect } from './window-core';

export interface GroupsHost {
  readonly settings: SettingsStore;
  readonly log: RotatingLog;
  /** Screenshot run: no hover, no virtual desktops. */
  readonly screenshot: boolean;
  readonly desktops: VirtualDesktops;
  /** The open overlay windows. */
  overlays(): readonly Overlay[];
  /** The group's own menu (layout, ungroup), for its ⋯ button and a right-click on the frame. */
  showMenu(provider: Provider, win: BrowserWindow): void;
  isQuitting(): boolean;
}

interface Frame {
  readonly provider: Provider;
  readonly win: BrowserWindow;
  readonly hover: HoverWatch;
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
  saveTimer: NodeJS.Timeout | null;
}

const sameRect = (a: Rect, b: Rect) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

export class Groups {
  private readonly frames = new Map<Provider, Frame>();
  /** True while a layout moves the frame itself: its 'move' events then need no answer. */
  private laying = false;

  constructor(private readonly host: GroupsHost) {
    ipcMain.on('group:menu', (event) => {
      const frame = [...this.frames.values()].find((f) => !f.win.isDestroyed() && event.sender === f.win.webContents);
      if (frame) host.showMenu(frame.provider, frame.win);
    });
  }

  /** A company's group while it is on; null while its windows are placed freely. */
  private group(provider: Provider): GroupSettings | null {
    const group = this.host.settings.get().groups[provider];
    return group.on ? group : null;
  }

  private update(provider: Provider, patch: Partial<GroupSettings>): void {
    const { groups } = this.host.settings.get();
    this.host.settings.update({ groups: { ...groups, [provider]: { ...groups[provider], ...patch } } });
  }

  /**
   * The windows packed in a company's group, in the group's order; none while it isn't grouped — the
   * group is off, or the company has one window only (nothing to pack: no frame, D122). A window
   * without an account is never in one.
   */
  members(provider: Provider): Overlay[] {
    const group = this.group(provider);
    if (!group) return [];
    const windows = this.host.overlays().filter((o) => o.account !== null && o.provider === provider && !o.win.isDestroyed());
    if (windows.length < GROUP_MIN_WINDOWS) return [];
    const keys = orderedKeys(windows.map((o) => o.account ?? ''), group.order);
    return keys.flatMap((key) => windows.find((o) => o.account === key) ?? []);
  }

  /** A company's frame window, while it is grouped and has two windows or more. */
  frame(provider: Provider): BrowserWindow | null {
    const win = this.frames.get(provider)?.win;
    return win && !win.isDestroyed() ? win : null;
  }

  /** The frame windows (arranging windows on a display; new windows keep clear of them). */
  windows(): BrowserWindow[] {
    return [...this.frames.values()].map((f) => f.win).filter((win) => !win.isDestroyed());
  }

  /**
   * Brings the frames in line with the settings and the open windows: a frame per grouped company that
   * has two windows or more, its look (Size, lock, always on top, desktops), its windows in their
   * slots, shown while one of them is. Called after every change of the windows or the settings
   * (main's tray update).
   */
  sync(): void {
    if (this.host.isQuitting()) return;
    const packed = new Map<Provider, Overlay[]>();
    for (const provider of GROUP_PROVIDERS) packed.set(provider, this.members(provider));
    const grouped = new Set([...packed.values()].flat());
    for (const overlay of this.host.overlays()) overlay.grouped = grouped.has(overlay);
    for (const [provider, members] of packed) {
      const existing = this.frames.get(provider);
      if (members.length === 0) {
        if (existing) {
          this.destroy(existing);
          // Its windows stay where they are and are free: the next group forms around the first of
          // them, wherever that one is by then — not where this frame was.
          this.update(provider, { position: null });
        }
        continue;
      }
      const frame = existing ?? this.create(provider, members);
      this.applyLook(frame, members);
      this.layout(provider);
      this.applyVisibility(frame, members);
      this.send(frame, members.length);
    }
  }

  /** A grouped window was fitted to its content: the frame and the slots after it follow. */
  fitted(overlay: Overlay): void {
    if (overlay.grouped) this.layout(overlay.provider);
  }

  /**
   * The user dropped a grouped window after dragging it: it goes into the slot it was dropped at — its
   * centre decides between which of the others — and every window snaps (back) into place.
   */
  dropped(overlay: Overlay): void {
    if (!overlay.grouped || overlay.account === null) return;
    const provider = overlay.provider;
    const group = this.group(provider);
    const frame = this.frames.get(provider);
    if (!group || !frame || frame.win.isDestroyed()) return;
    const members = this.members(provider);
    const from = members.indexOf(overlay);
    if (from < 0) return;
    const origin = frame.win.getBounds();
    const plan = groupPlan(group.layout, members.map((m) => m.size), this.host.settings.get().scale);
    const slots = plan.slots.map((slot) => ({ ...slot, x: slot.x + origin.x, y: slot.y + origin.y }));
    const to = dropIndex(group.layout, slots, from, overlay.win.getBounds());
    if (to !== from) {
      this.update(provider, { order: movedKey(members.map((m) => m.account ?? ''), from, to) });
      this.host.log.info(`[${overlay.logName}] Moved to place ${to + 1} of ${members.length} in its group`);
    }
    this.layout(provider);
  }

  /** A desktop switch (Phase 11): a frame of several desktops follows the user like its windows. */
  followDesktop(): void {
    for (const frame of this.frames.values()) {
      if (!frame.win.isDestroyed() && frame.win.isVisible()) this.placeOnDesktop(frame, this.members(frame.provider));
    }
  }

  /** Puts a company's group at the top of `display`: its top-right corner, or left of the `others` there. */
  moveToDisplay(provider: Provider, display: Display, others: readonly Rectangle[]): void {
    const frame = this.frames.get(provider);
    if (!frame || frame.win.isDestroyed()) return;
    const { x, y } = freeSpot(display.workArea, frame.win.getBounds(), others);
    frame.win.setPosition(x, y);
    this.layout(provider);
  }

  /** Brings a group back when its display was unplugged or rearranged. */
  ensureOnScreen(): void {
    for (const frame of this.frames.values()) {
      if (frame.win.isDestroyed() || isReachable(frame.win.getBounds())) continue;
      const inGroup = new Set(this.members(frame.provider));
      const others = this.host.overlays().filter((o) => !inGroup.has(o) && !o.win.isDestroyed()).map((o) => o.win.getBounds());
      this.moveToDisplay(frame.provider, screen.getPrimaryDisplay(), others);
    }
  }

  /** After the GPU process died a transparent window can stay blank: new frame windows at the same place (D60). */
  recreate(): void {
    for (const frame of [...this.frames.values()]) this.destroy(frame);
    this.sync();
  }

  /** Quit: the frames go. */
  dispose(): void {
    for (const frame of [...this.frames.values()]) this.destroy(frame);
  }

  // --- A frame -----------------------------------------------------------------------------------------

  private create(provider: Provider, members: readonly Overlay[]): Frame {
    const { host } = this;
    const current = host.settings.get();
    const scale = current.scale;
    const group = this.group(provider);
    const plan = groupPlan(group?.layout ?? 'vertical', members.map((m) => m.size), scale);
    // Where it was; a new group goes around its first window, where that one is.
    const saved = group?.position ?? null;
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
      provider,
      win,
      hover: new HoverWatch({
        cursor: () => (physical ? screen.dipToScreenPoint(screen.getCursorScreenPoint()) : screen.getCursorScreenPoint()),
        bounds: () => (physical ? screen.dipToScreenRect(win, win.getBounds()) : win.getBounds()),
        onThisDesktop: () => host.desktops.isOnCurrentDesktop(win),
        onChange: (hovered) => {
          if (!win.isDestroyed()) win.webContents.send('group:hover', hovered);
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
    this.frames.set(provider, frame);

    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event) => event.preventDefault());
    // Chromium's remembered zoom level would win over zoomFactor (D38).
    win.webContents.on('did-navigate', () => win.webContents.setZoomFactor(host.settings.get().scale));
    win.webContents.on('did-finish-load', () => {
      frame.loaded = true;
      frame.sent = null;
      this.sync(); // shown now, with its state
    });
    win.webContents.on('render-process-gone', () => {
      if (host.isQuitting() || win.isDestroyed()) return;
      host.log.warn(`The ${provider} group's frame page is gone; reloading it`);
      frame.loaded = false;
      win.webContents.reload();
    });
    // The user drags the frame: its windows go along, step by step. (A layout moves them itself.)
    win.on('move', () => {
      if (!this.laying) this.layout(provider);
      if (frame.saveTimer) clearTimeout(frame.saveTimer);
      frame.saveTimer = setTimeout(() => {
        frame.saveTimer = null;
        if (win.isDestroyed()) return;
        const [x, y] = win.getPosition();
        if (x !== undefined && y !== undefined) this.update(provider, { position: { x, y } });
      }, 400);
    });
    // A click on the frame brings it to the front — above its own windows: they go back on top of it.
    win.on('focus', () => this.raise(this.members(provider)));
    win.on('show', () => this.updateHover(frame));
    win.on('hide', () => this.updateHover(frame));
    // Right-clicking the drag area on Windows opens the native system menu; show the group's instead.
    win.on('system-context-menu', (event) => {
      event.preventDefault();
      host.showMenu(provider, win);
    });
    // Alt+F4 on the frame: a group goes away only by ungrouping (or when one window is left of it).
    win.on('close', (event) => {
      if (!host.isQuitting()) event.preventDefault();
    });

    void win.loadFile(join(__dirname, '../renderer/group.html'));
    host.log.info(`${provider === 'codex' ? 'ChatGPT' : 'Claude'} windows are grouped (${group?.layout ?? 'vertical'}): frame window created`);
    return frame;
  }

  private destroy(frame: Frame): void {
    this.frames.delete(frame.provider);
    frame.hover.setActive(false);
    if (frame.saveTimer) clearTimeout(frame.saveTimer);
    if (frame.win.isDestroyed()) return;
    frame.win.removeAllListeners();
    frame.win.destroy();
  }

  /** Size, lock, always on top and virtual desktops, as its windows have them. */
  private applyLook(frame: Frame, members: readonly Overlay[]): void {
    const { scale, locked, alwaysOnTop } = this.host.settings.get();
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
  private layout(provider: Provider): void {
    const frame = this.frames.get(provider);
    const group = this.group(provider);
    if (!frame || !group || frame.win.isDestroyed() || this.laying) return;
    const members = this.members(provider);
    const plan = groupPlan(group.layout, members.map((m) => m.size), this.host.settings.get().scale);
    const current = frame.win.getBounds();
    // Like a card (window.ts → fitToContent): a group parked in a right / bottom corner grows away
    // from it. Until every window has its real size the top-left corner stays, which is what was saved.
    // (A pixel of difference is the display scaling's rounding, not a new size.)
    const next =
      Math.abs(current.width - plan.width) <= 1 && Math.abs(current.height - plan.height) <= 1
        ? current
        : frame.settled
          ? resizedBounds(current, screen.getDisplayMatching(current).workArea, plan.width, plan.height, true)
          : { x: current.x, y: current.y, width: plan.width, height: plan.height };
    frame.settled = members.every((m) => m.fitted);
    this.laying = true;
    try {
      if (!sameRect(current, next)) frame.win.setBounds(next);
      members.forEach((member, i) => {
        const slot = plan.slots[i];
        // A window the user is dragging is left alone until it is dropped.
        if (!slot || member.isDragging || member.win.isDestroyed()) return;
        member.moveTo(next.x + slot.x, next.y + slot.y);
      });
    } finally {
      this.laying = false;
    }
  }

  /** Shown while one of its windows is. */
  private applyVisibility(frame: Frame, members: readonly Overlay[]): void {
    const wanted = members.some((m) => m.isVisible());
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
  }

  /** A group has one set of desktops — its first window's (main keeps its windows on the same ones). */
  private placeOnDesktop(frame: Frame, members: readonly Overlay[]): void {
    if (this.host.screenshot || frame.win.isDestroyed()) return;
    const set = members[0]?.view.desktops ?? null;
    frame.desktops = JSON.stringify(set);
    this.host.desktops.place(frame.win, set);
  }

  /** Puts the group's shown windows above its frame, without giving them the focus. */
  private raise(members: readonly Overlay[]): void {
    for (const member of members) if (member.isVisible()) member.win.moveTop();
  }

  /** Opaque on hover (D57), as for the cards: watched only while it matters. */
  private updateHover(frame: Frame): void {
    const { opacity, locked } = this.host.settings.get();
    frame.hover.setActive(!this.host.screenshot && !frame.win.isDestroyed() && frame.win.isVisible() && !locked && opacity < 1);
  }

  private send(frame: Frame, count: number): void {
    if (!frame.loaded || frame.win.isDestroyed()) return;
    const { opacity, locked } = this.host.settings.get();
    const state: GroupFrameState = { provider: frame.provider, count, layout: this.group(frame.provider)?.layout ?? 'vertical', opacity, locked };
    const text = JSON.stringify(state);
    if (text === frame.sent) return;
    frame.sent = text;
    frame.win.webContents.send('group:state', state);
  }
}
