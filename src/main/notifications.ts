// Native notifications when a limit reaches 75 / 90 / 100 % (and, optionally, when it resets).
// notifications-core.ts decides; this file shows them and remembers what was already announced
// (userData/notifications.json), so a restart doesn't repeat a notification for the same window.
import { Notification, nativeImage } from 'electron';
import type { UsageSnapshot } from '../shared/types';
import { describeError, type LogFn } from './log';
import { checkThresholds, notificationText, sanitizeRecords, type NotifyPrefs, type NotifyRecord } from './notifications-core';
import { readJson, writeJsonAtomic } from './settings';
import { APP_ICON_PATH } from './window';

/** How many shown notifications stay referenced (a collected one loses its click handler). */
const KEEP_SHOWN = 10;

export interface NotifierOptions {
  /** Where the records live; null = memory only (mock runs). Per Claude Code account (useRecords). */
  file: string | null;
  /** Clicking a notification (shows the overlays). */
  onClick(): void;
  log: LogFn;
}

export class Notifier {
  private records: NotifyRecord[] = [];
  private file: string | null = null;
  private readonly shown: Notification[] = [];
  private readonly options: NotifierOptions;

  constructor(options: NotifierOptions) {
    this.options = options;
    this.useRecords(options.file);
  }

  /** Another Claude Code account: its own records (its limits have their own windows). */
  useRecords(file: string | null): void {
    this.file = file;
    this.records = file ? sanitizeRecords(readJson(file)) : [];
  }

  get supported(): boolean {
    return Notification.isSupported();
  }

  /**
   * Checks a freshly fetched snapshot. `forecast`: meter id → ISO time of the projected 100 %;
   * `account`: whose limits they are, named while several accounts have a window (Phase 7);
   * `product`: "ChatGPT" for a ChatGPT window's limits (Phase 12), at the start of the title.
   */
  check(snapshot: UsageSnapshot, prefs: NotifyPrefs, forecast: Readonly<Record<string, string>>, account: string | null = null, product: string | null = null): void {
    const now = Date.now();
    const { events, records } = checkThresholds(snapshot.meters, this.records, prefs, now);
    if (JSON.stringify(records) !== JSON.stringify(this.records)) {
      this.records = records;
      this.save();
    }
    for (const event of events) {
      const limitAt = forecast[event.meter.id];
      this.show(notificationText(event, new Date(now), limitAt ? Date.parse(limitAt) : null, account, product));
    }
  }

  /** From the menu: shows whether notifications reach the user at all (OS permission, Focus Assist…). */
  test(): void {
    this.show({ title: 'Notifications are on', body: 'Claude Usage will tell you when a limit reaches the levels you picked.' });
  }

  /** Any other notice (e.g. updates). Clicking it runs `onClick`, or shows the overlay by default. */
  show({ title, body }: { title: string; body: string }, onClick: () => void = this.options.onClick): void {
    if (!this.supported) return;
    // Windows and Linux show this image in the notification; macOS always uses the app icon.
    const icon = process.platform === 'darwin' ? undefined : nativeImage.createFromPath(APP_ICON_PATH);
    const notification = new Notification({ title, body, ...(icon ? { icon } : {}) });
    notification.on('click', () => onClick());
    notification.on('failed', (_event, error) => this.options.log('warn', `Notification failed: ${error}`));
    this.shown.push(notification);
    if (this.shown.length > KEEP_SHOWN) this.shown.shift();
    notification.show();
    this.options.log('info', `Notification: ${title}`);
  }

  private save(): void {
    if (!this.file) return;
    try {
      writeJsonAtomic(this.file, { version: 1, records: this.records });
    } catch (err) {
      this.options.log('error', `Saving notification state failed: ${describeError(err)}`);
    }
  }
}
