import { BrowserWindow, screen, type IpcMainEvent } from 'electron';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { GroupEdit, validAction, type NameRequest } from './group-management';
import type { SettingsStore } from './settings';
import { applyAlwaysOnTop } from './window';
import { popupBounds } from './window-core';

/** One non-modal editor. Its IPC belongs to that window's WebContents and dies with it. */
export class GroupEditor {
  private active?: { win: BrowserWindow; edit: GroupEdit; current: () => boolean; scale: number };

  constructor(
    private readonly settings: SettingsStore,
    private readonly broadcast: () => void,
    private readonly screenshot: boolean,
  ) {}

  get window(): BrowserWindow | undefined {
    return this.active?.win;
  }

  open(request: NameRequest, current: () => boolean, previewError = false): void {
    if (this.active) {
      // Repeating the same command keeps the draft. A different target needs a new IPC sender.
      const previous = this.active.edit.request;
      const same = request.kind === 'rename'
        ? previous.kind === 'rename' && previous.id === request.id
        : previous.kind === 'create' && previous.card?.account === request.card?.account;
      if (same) {
        if (this.active.win.isVisible() && !this.screenshot) this.active.win.moveTop();
        return;
      }
      this.close();
    }
    const { scale } = this.settings.get();
    const bounds = this.bounds(scale);
    const win = new BrowserWindow({
      ...bounds,
      show: false, frame: false, transparent: true, backgroundColor: '#00000000',
      resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true,
      title: request.kind === 'rename' ? 'Rename Group' : 'Create New Group',
      webPreferences: {
        preload: join(__dirname, '../preload/group-editor-preload.js'),
        sandbox: true, contextIsolation: true, nodeIntegration: false, zoomFactor: scale, spellcheck: false,
      },
    });
    // Windows can round up the initial size of a transparent window beyond a DIP.
    win.setBounds(bounds);
    const edit = new GroupEdit(request);
    this.active = { win, edit, current, scale };
    const contents = win.webContents;
    const live = () => this.window === win && !win.isDestroyed();
    const from = (event: IpcMainEvent) => live() && event.sender === contents && event.senderFrame === contents.mainFrame;
    const submit = (value: unknown) => {
      if (!live()) return;
      const result = current() && edit.submit(this.settings.get(), value, randomUUID);
      if (result && 'error' in result) {
        contents.send('group-editor:error', result.error);
        return;
      }
      this.close();
      if (result) {
        this.settings.update(result);
        this.broadcast();
      }
    };
    contents.ipc.on('group-editor:submit', (event, value: unknown) => {
      if (from(event)) submit(value);
    });
    contents.ipc.on('group-editor:cancel', (event) => {
      if (from(event)) this.close();
    });
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (event) => event.preventDefault());
    contents.on('did-navigate', () => {
      if (live()) contents.setZoomFactor(this.settings.get().scale);
    });
    contents.once('did-finish-load', () => {
      if (!live()) return;
      if (!current() || !validAction(this.settings.get(), request)) return this.close();
      contents.send('group-editor:open', request.kind === 'rename' ? request.name : null);
      if (this.screenshot && previewError) submit('');
      if (!live()) return;
      if (this.screenshot) win.showInactive();
      else win.show();
      applyAlwaysOnTop(win, true);
    });
    const abort = () => {
      if (live()) this.close();
    };
    contents.on('render-process-gone', abort);
    win.on('close', () => edit.cancel());
    win.on('closed', () => {
      edit.cancel();
      if (this.window === win) this.active = undefined;
    });
    void win.loadFile(join(__dirname, '../renderer/group-editor.html')).catch(abort);
  }

  refresh(): void {
    const active = this.active;
    if (!active) return;
    const settings = this.settings.get();
    if (!active.current() || !validAction(settings, active.edit.request)) return this.close();
    if (active.scale !== settings.scale) {
      active.scale = settings.scale;
      active.win.webContents.setZoomFactor(settings.scale);
      active.win.setBounds(this.bounds(settings.scale, active.win.getBounds()));
    }
  }

  close(): void {
    const active = this.active;
    this.active = undefined;
    active?.edit.cancel();
    if (active && !active.win.isDestroyed()) active.win.destroy();
  }

  private bounds(scale: number, anchor = screen.getCursorScreenPoint()) {
    // Match the form in group-editor.css. Leave room for errors without shifting buttons.
    const size = { width: Math.ceil(344 * scale), height: Math.ceil(204 * scale) };
    const area = screen.getDisplayNearestPoint(anchor).workArea;
    return popupBounds(this.screenshot ? { x: area.x + 16, y: area.y + 16 } : anchor, size, area);
  }
}
