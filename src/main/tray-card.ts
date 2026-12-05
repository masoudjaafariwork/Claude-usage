// The tray card (D108): the app has one tray icon, and while the cursor is on it (Windows, macOS —
// Linux has no hover events for tray icons) a small card next to it lists every overlay window's
// account with each limit's percentage and reset time. A native tooltip can't do it: Windows cuts
// tooltips at 127 characters, too few for several accounts.
// The card is a frameless, transparent window that never takes the focus, above everything (the
// taskbar too), on every desktop; placed by its taskbar / menu-bar side (tray-card-core.ts) and never
// bigger than its screen's work area — a long list scrolls inside it. It shows 0.3 s after the cursor
// arrives, like a tooltip. When the cursor leaves the icon, the card stays while the cursor is on it
// (or on its way there), so many accounts can be scrolled: main polls the cursor, as for Opacity's
// hover (hover.ts). A click on the icon or its menu ends it at once. The hidden window is kept a
// minute, so the next hover shows it at once, then closed (no renderer process kept for nothing).
import { BrowserWindow, ipcMain, screen, type Rectangle } from 'electron';
import { join } from 'node:path';
import type { TrayCardLimits, TrayCardState } from '../shared/types';
import { HOVER_POLL_MS } from './hover';
import { cardHolds, trayCardBounds, trayCardLimits } from './tray-card-core';
import { applyAlwaysOnTop } from './window';

export interface TrayCardHost {
  /** What the card shows now. */
  state(): TrayCardState;
  /** The Size setting (zoom factor), as for the overlay. */
  scale(): number;
}

/** A cursor that only passes over the icon doesn't make the card flash (a tooltip's delay). */
const SHOW_DELAY_MS = 300;
/** How long the hidden card's window is kept for the next hover. */
const KEEP_MS = 60_000;
/** The cursor off the icon and the card this long: the card goes (slipping past its edge doesn't end it). */
const AWAY_MS = 150;

export class TrayCard {
  private win: BrowserWindow | null = null;
  private loaded = false;
  /** The page's content size (CSS pixels), once it reported one. */
  private size: { width: number; height: number } | null = null;
  /** The cursor is on the icon (or a screenshot run asked for the card). */
  private wanted = false;
  private delayPassed = false;
  private icon: Rectangle = { x: 0, y: 0, width: 0, height: 0 };
  private showTimer: NodeJS.Timeout | null = null;
  private dropTimer: NodeJS.Timeout | null = null;
  /** Polls the cursor once it left the icon while the card is open. */
  private awayTimer: NodeJS.Timeout | null = null;
  /** Since when the cursor is off the icon and the card (ms), or null. */
  private awaySince: number | null = null;

  constructor(private readonly host: TrayCardHost) {
    ipcMain.on('tray-card:resize', (event, width: unknown, height: unknown) => {
      const win = this.win;
      if (!win || win.isDestroyed() || event.sender !== win.webContents) return;
      if (typeof width !== 'number' || typeof height !== 'number' || !(width > 0 && height > 0)) return;
      this.size = { width, height };
      if (win.isVisible()) this.place();
      else this.maybeShow();
    });
  }

  /** The window, while there is one (screenshot runs capture it). */
  get window(): BrowserWindow | null {
    return this.win && !this.win.isDestroyed() ? this.win : null;
  }

  /** The cursor came onto the tray icon; `icon`: its bounds (DIPs), or the cursor as a 0 × 0 rectangle. */
  hover(icon: Rectangle, delay = SHOW_DELAY_MS): void {
    this.icon = icon;
    if (this.wanted) return;
    this.wanted = true;
    this.delayPassed = false;
    if (this.dropTimer) clearTimeout(this.dropTimer);
    this.dropTimer = null;
    const win = this.ensureWindow();
    win.webContents.setZoomFactor(this.host.scale()); // Size may have changed since
    this.refresh();
    this.showTimer = setTimeout(() => {
      this.showTimer = null;
      this.delayPassed = true;
      this.maybeShow();
    }, delay);
  }

  /**
   * The cursor left the icon. Before the card shows, that ends it; an open card stays while the
   * cursor is on it or on its way there (cardHolds), and goes once the cursor is elsewhere.
   */
  leave(): void {
    const win = this.window;
    if (!this.wanted || !win || !win.isVisible()) return this.hide();
    if (this.awayTimer) return;
    this.awaySince = null;
    this.awayTimer = setInterval(() => this.checkCursor(), HOVER_POLL_MS);
    this.checkCursor();
  }

  /** The card goes at once: the icon was clicked, its menu opens, or the cursor went elsewhere. */
  hide(): void {
    this.wanted = false;
    if (this.showTimer) clearTimeout(this.showTimer);
    if (this.awayTimer) clearInterval(this.awayTimer);
    this.showTimer = this.awayTimer = null;
    const win = this.window;
    if (!win) return;
    if (win.isVisible()) win.hide();
    if (this.dropTimer) clearTimeout(this.dropTimer);
    this.dropTimer = setTimeout(() => this.close(), KEEP_MS);
  }

  /** New numbers (every change of a window, its account or the settings): an open card follows. */
  refresh(): void {
    const win = this.window;
    if (win && this.loaded && this.wanted) win.webContents.send('tray-card:state', this.host.state(), this.limits());
  }

  close(): void {
    if (this.showTimer) clearTimeout(this.showTimer);
    if (this.dropTimer) clearTimeout(this.dropTimer);
    if (this.awayTimer) clearInterval(this.awayTimer);
    this.showTimer = this.dropTimer = this.awayTimer = null;
    this.wanted = false;
    this.window?.destroy();
    this.win = null;
  }

  private ensureWindow(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) return this.win;
    this.loaded = false;
    this.size = null;
    const win = new BrowserWindow({
      width: 320,
      height: 160,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false, // a tooltip never takes the focus from the app the user works in
      skipTaskbar: true, // on every virtual desktop, no taskbar button
      title: 'Claude Usage',
      webPreferences: {
        preload: join(__dirname, '../preload/tray-card-preload.js'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        spellcheck: false,
        zoomFactor: this.host.scale(),
      },
    });
    this.win = win;
    // Takes the mouse (a long list scrolls), but never the focus: a click doesn't activate it.
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event) => event.preventDefault());
    // Chromium's remembered zoom level would win over zoomFactor (D38).
    win.webContents.on('did-navigate', () => win.webContents.setZoomFactor(this.host.scale()));
    win.webContents.on('did-finish-load', () => {
      this.loaded = true;
      this.refresh();
    });
    win.on('closed', () => {
      if (this.win === win) this.win = null;
    });
    void win.loadFile(join(__dirname, '../renderer/tray-card.html'));
    return win;
  }

  /** Shown once the cursor stayed, the page has its size and the cursor is still there. */
  private maybeShow(): void {
    const win = this.window;
    if (!win || !this.wanted || !this.delayPassed || !this.size || win.isVisible()) return;
    this.place();
    win.showInactive();
    applyAlwaysOnTop(win, true); // above the taskbar and the overlay windows
  }

  /** The page's size × Size, next to the icon on its display. */
  private place(): void {
    const win = this.window;
    if (!win || !this.size) return;
    const scale = this.host.scale();
    const size = { width: Math.ceil(this.size.width * scale - 0.01), height: Math.ceil(this.size.height * scale - 0.01) };
    win.setBounds(trayCardBounds(this.icon, size, this.workArea()));
  }

  /** The work area of the icon's display: the card stays inside it. */
  private workArea(): Rectangle {
    const center = { x: Math.round(this.icon.x + this.icon.width / 2), y: Math.round(this.icon.y + this.icon.height / 2) };
    return screen.getDisplayNearestPoint(center).workArea;
  }

  /** How big the page may make the card: its display's work area at the Size setting, capped. */
  private limits(): TrayCardLimits {
    return trayCardLimits(this.workArea(), this.host.scale());
  }

  /** After the cursor left the icon: the card goes once the cursor has been elsewhere for AWAY_MS. */
  private checkCursor(): void {
    const win = this.window;
    if (!win || !win.isVisible()) return this.hide();
    if (cardHolds(screen.getCursorScreenPoint(), this.icon, win.getBounds())) {
      this.awaySince = null;
      return;
    }
    const now = Date.now();
    if (this.awaySince === null) this.awaySince = now;
    else if (now - this.awaySince >= AWAY_MS) this.hide();
  }
}
