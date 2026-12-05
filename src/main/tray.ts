// The system tray / menu-bar icon: one for the whole app (D108) — the app icon, with the coral update
// dot while an update waits (D56). A left click (Windows, Linux) shows or hides the overlays, the
// context menu is the app's menu, and while the cursor is on the icon (Windows, macOS) the tray card
// (tray-card.ts) lists every account's limits. Linux has no hover events: there the same summary is
// the icon's tooltip.
import { Tray, nativeImage, screen, type Menu, type NativeImage, type Rectangle } from 'electron';
import { trayIconPng } from './tray-icon';

/** Pixel sizes drawn for the icon: 16 px at 100 % display scaling, up to 32 px at 200 %. */
const SCALES = [1, 1.25, 1.5, 2];

export interface TrayHandlers {
  /** A left click (Windows, Linux; on macOS any click opens the menu). */
  click(): void;
  /** The cursor came onto the icon (Windows, macOS): `icon` its bounds, or the cursor as a 0 × 0 rectangle. */
  enter(icon: Rectangle): void;
  /** The cursor left the icon (an open card stays while the cursor is on it). */
  leave(): void;
  /** The icon was clicked or its menu opens: the card goes at once. */
  dismiss(): void;
  /** The cursor moves on the icon (at most once a second): rebuild the menu with fresh data before a right-click opens it. */
  move(): void;
}

export class TrayController {
  private readonly tray: Tray;
  private badge = false;

  constructor(private readonly handlers: TrayHandlers) {
    this.tray = new Tray(icon(false));
    // On macOS any click opens the context menu; elsewhere a left click toggles the overlays.
    if (process.platform !== 'darwin') {
      this.tray.on('click', () => {
        handlers.dismiss();
        handlers.click();
      });
    }
    this.tray.on('mouse-enter', () => handlers.enter(this.bounds()));
    this.tray.on('mouse-leave', () => handlers.leave());
    let lastMove = 0;
    this.tray.on('mouse-move', () => {
      if (Date.now() - lastMove < 1000) return;
      lastMove = Date.now();
      handlers.move();
    });
  }

  /**
   * `badge`: an update is ready (D56). `tooltip`: Linux's summary text (Windows and macOS show the
   * tray card instead; a native tooltip there would cover it). `menu`: the context menu.
   */
  update(badge: boolean, tooltip: string | null, menu: Menu): void {
    if (badge !== this.badge) {
      this.badge = badge;
      this.tray.setImage(icon(badge));
    }
    if (tooltip !== null) this.tray.setToolTip(tooltip);
    // The card goes as soon as the menu opens (a right-click, or any click on macOS).
    menu.on('menu-will-show', () => this.handlers.dismiss());
    this.tray.setContextMenu(menu);
  }

  /** The icon's bounds (Windows, macOS), or the cursor where there are none (Linux, a failed query). */
  bounds(): Rectangle {
    const bounds = process.platform === 'linux' ? null : this.tray.getBounds();
    if (bounds && bounds.width > 0 && bounds.height > 0) return bounds;
    const cursor = screen.getCursorScreenPoint();
    return { x: cursor.x, y: cursor.y, width: 0, height: 0 };
  }

  destroy(): void {
    this.tray.destroy();
  }
}

/** The app icon at every display scale, with the update dot when `badge`. */
function icon(badge: boolean): NativeImage {
  const image = nativeImage.createEmpty();
  for (const scaleFactor of SCALES) {
    const size = Math.round(16 * scaleFactor);
    image.addRepresentation({ scaleFactor, width: size, height: size, buffer: trayIconPng(size, { badge }) });
  }
  return image;
}
