// The context menu, shared by the tray icon, the overlay's ⋯ button and right-click.
import { Menu, app, nativeImage, screen, type MenuItemConstructorOptions, type NativeImage } from 'electron';
import type { ClaudeCodeAction, CodexAction } from '../shared/format';
import type { ClaudeSourceMode, CodexSourceMode, CustomGroupLayout, GroupLayout, Provider } from '../shared/types';
import type { AccountMenuEntry } from './claude-accounts';
import type { CodexMenuEntry } from './codex-accounts';
import { cardTarget, columnChoices, GROUP_MODES, groupLabels, type GroupAction } from './group-management';
import type { CustomGroup } from './group-membership';
import { GROUP_ACCENTS } from './group-presentation';
import { NOTIFY_THRESHOLDS } from './notifications-core';
import { OPACITY_OPTIONS, REFRESH_INTERVAL_OPTIONS_SEC, SCALE_OPTIONS, type Settings, type ThemeSetting } from './settings';
import { shortcutLabel, type ShortcutState, type ShortcutsStatus } from './shortcuts-core';
import { dotPng } from './tray-icon';
import type { UpdateMenuItem } from './update-core';
import { menuText, type DesktopMenuEntry, type DesktopSet } from './virtual-desktops-core';

let updateDot: NativeImage | null = null;

/** The coral dot beside "Restart to update" — the same dot as on the ⋯ button and the tray icon (D56). */
function updateDotIcon(): NativeImage {
  if (!updateDot) {
    updateDot = nativeImage.createEmpty();
    for (const scaleFactor of [1, 2]) {
      const size = 16 * scaleFactor;
      updateDot.addRepresentation({ scaleFactor, width: size, height: size, buffer: dotPng(size) });
    }
  }
  return updateDot;
}

const SOURCE_ITEMS: ReadonlyArray<{ mode: ClaudeSourceMode; label: string }> = [
  { mode: 'auto', label: 'Auto — Claude Code, then Claude Desktop' },
  { mode: 'claude-code', label: 'Claude Code only' },
  { mode: 'claude-desktop', label: 'Claude Desktop only' },
];

/** ChatGPT windows (Phase 12). */
const CODEX_SOURCE_ITEMS: ReadonlyArray<{ mode: CodexSourceMode; label: string }> = [
  { mode: 'auto', label: 'Auto — Codex, then its session logs' },
  { mode: 'codex', label: 'Codex only' },
  { mode: 'codex-logs', label: 'Codex session logs only (no network)' },
];

const THEME_ITEMS: ReadonlyArray<{ theme: ThemeSetting; label: string }> = [
  { theme: 'system', label: 'System' },
  { theme: 'dark', label: 'Dark' },
  { theme: 'light', label: 'Light' },
];

/**
 * What the menu items do. Items about one window (its account, view and position) act on the window
 * whose menu it is — or, in the tray menu while several windows are open, on all of them (D108).
 */
export interface MenuActions {
  toggleWindow(): void;
  /** Close this window (Phase 7; only offered while another window is open). */
  closeWindow(): void;
  refresh(): void;
  setCompact(compact: boolean): void;
  setCompactMeterVisible(id: string, visible: boolean): void;
  setShowAccount(on: boolean): void;
  setLocked(on: boolean): void;
  setAlwaysOnTop(on: boolean): void;
  setScale(scale: number): void;
  setOpacity(opacity: number): void;
  setTheme(theme: ThemeSetting): void;
  setRefreshInterval(seconds: number): void;
  moveToDisplay(displayId: number): void;
  resetPosition(): void;
  /**
   * Show a window on some virtual desktops, or on all of them (null) (Phases 10, 11). `group`: which
   * window of *Show on desktop* (MenuContext.desktops.groups).
   */
  setDesktops(group: number, set: DesktopSet): void;
  manageGroup(action: GroupAction): void;
  /**
   * Pack every window of one company into a group (Phase 14) — one under another or side by side —
   * or place them freely again (null).
   */
  setGroup(provider: Provider, layout: GroupLayout | null): void;
  /** Windows: open the desktop picker (a grid of checkboxes that stays open while the user ticks, Phase 11). */
  openDesktopPicker(): void;
  setLaunchAtLogin(on: boolean): void;
  setSource(mode: ClaudeSourceMode): void;
  /** Where ChatGPT windows' numbers come from (Phase 12). */
  setCodexSource(mode: CodexSourceMode): void;
  /** Show a ChatGPT account (`codex:…`) in this window (Phase 12). */
  setCodexAccount(key: string): void;
  /**
   * A new ChatGPT account: a new Codex folder, signed in through Codex in the browser, shown in the
   * window without an account, else in a window of its own (D104).
   */
  addCodexAccountBySignIn(): void;
  /** An existing Codex folder (a CODEX_HOME the user already uses). */
  addCodexHome(): void;
  removeCodexHome(dir: string): void;
  /** Sign a ChatGPT account in through Codex (`account/login/start`, the browser does the rest). */
  codexSignIn(key: string): void;
  /** No Codex: explains and opens OpenAI's Codex page. */
  getCodex(): void;
  /** Show another Claude Code account (its config folder) in this window. */
  setClaudeCodeDir(dir: string): void;
  /** Open a window of its own for an account, or close that window (Phase 7). */
  setAccountWindow(key: string, open: boolean): void;
  addClaudeCodeDir(): void;
  removeClaudeCodeDir(dir: string): void;
  setNotifyAt(threshold: number, on: boolean): void;
  setNotifyReset(on: boolean): void;
  testNotification(): void;
  setShortcutsEnabled(on: boolean): void;
  /** Open Claude Code for an account whose sign-in is missing or expired, so it renews it (D34). */
  openClaudeCode(dir: string | null): void;
  /** Sign an account in through Claude Code (`claude auth login` in a terminal, Phase 8). */
  signIn(dir: string | null): void;
  /** Install Claude Code (Anthropic's installer, after a dialog), then sign that account in. */
  installClaudeCode(dir: string | null): void;
  /**
   * A new account: a new config folder, signed in through Claude Code, shown in the window without an
   * account, else in a window of its own (D104).
   */
  addAccountBySignIn(): void;
  /** Let Claude Code renew expired sign-ins in the background. */
  setAutoRenew(on: boolean): void;
  openSettingsFolder(): void;
  openLogsFolder(): void;
  checkForUpdates(): void;
  installUpdate(): void;
  openUpdateDownloadPage(): void;
  showAbout(): void;
  /** Start the app again (the one-click fix when the overlay stopped showing up, D60). */
  restart(): void;
  quit(): void;
}

export interface MenuContext {
  /** Some window can be seen on this (virtual) desktop: the first item says *Hide*, else *Show*. */
  windowVisible: boolean;
  /** How many overlay windows are open (one per account, Phase 7). */
  windowCount: number;
  /**
   * 'window': the menu of one window (⋯ button, right-click; the tray while there is one window).
   * 'all': the tray menu while several windows are open (one tray icon for the app, D108).
   */
  scope: 'window' | 'all';
  /** Compact mode of that window, or of every window. */
  compact: boolean;
  /** Launch at login works only in the packaged app. */
  loginItemAvailable: boolean;
  /** Weekly limits in the current data, offered as compact-pill toggles. */
  weeklyMeters: ReadonlyArray<{ id: string; label: string }>;
  /** The Claude accounts: their config folders (claude-accounts.ts). */
  accounts: readonly AccountMenuEntry[];
  /** Accounts whose sign-in needs the user: Open Claude Code, Sign in or Install (Phase 8), each with its label. */
  claudeCodeActions: ReadonlyArray<{ dir: string | null; action: ClaudeCodeAction; label: string }>;
  /** Accounts whose background renewal stopped (unexpected answer from Claude Code), by short label. */
  renewStopped: readonly string[];
  /** The ChatGPT accounts: their Codex folders (codex-accounts.ts, Phase 12). */
  codexAccounts: readonly CodexMenuEntry[];
  /** ChatGPT accounts whose sign-in needs the user: Sign in or Get Codex, each with its label. */
  codexActions: ReadonlyArray<{ key: string; action: CodexAction; label: string }>;
  /** The window (in the tray menu: some window) has no account yet: the menu offers both sign-ins at the top level (D104). */
  noAccount: boolean;
  /** Which kinds of window the menu is about (its Source choices follow). */
  providers: { claude: boolean; codex: boolean };
  shortcuts: ShortcutsStatus;
  notificationsSupported: boolean;
  /** The updates item: at the top when there is something to do, else next to About. */
  update: UpdateMenuItem;
  /**
   * *Show on desktop*. Windows (`picker`): one item, *Show on desktops…*, that opens the desktop
   * picker (Phase 11). Elsewhere a submenu (virtual-desktops-core.ts builds the entries): one group
   * without a label in a window's menu; in the tray menu with several windows one group per window,
   * labelled with its account, so every window can be set from any desktop.
   */
  desktops: { title: string; picker: boolean; groups: ReadonlyArray<{ label: string | null; entries: readonly DesktopMenuEntry[] }> };
  /** The tray manages definitions even when only one card is open. */
  grouping: { tray: boolean; account: string | null; suppressed: ReadonlySet<string> };
  /**
   * Groups (Phase 14): the companies with two or more windows open (fewer is nothing to group), each
   * with how its windows are packed now (null = placed freely).
   */
  groups: ReadonlyArray<{ provider: Provider; name: string; layout: GroupLayout | null }>;
}

const GROUP_LAYOUT_ITEMS: ReadonlyArray<{ layout: GroupLayout; label: string }> = [
  { layout: 'vertical', label: 'Stacked, one under another' },
  { layout: 'horizontal', label: 'Side by side' },
];

/** Keep layout radios contiguous. Auto appends Off to this same radio group (D122). */
function layoutItems(layout: CustomGroupLayout | null, pick: (layout: GroupLayout) => void): MenuItemConstructorOptions[] {
  return GROUP_LAYOUT_ITEMS.map((item) => ({
    label: item.label,
    type: 'radio',
    checked: layout === item.layout,
    click: () => pick(item.layout),
  }));
}

function groupItems(layout: GroupLayout | null, offLabel: string, pick: (layout: GroupLayout | null) => void): MenuItemConstructorOptions[] {
  return [
    ...layoutItems(layout, pick),
    { label: offLabel, type: 'radio', checked: layout === null, click: () => pick(null) },
  ];
}

/** The menu of a group's frame (its ⋯ button, a right-click on it): how it is packed, and ungroup. */
export function buildGroupMenu(layout: GroupLayout, pick: (layout: GroupLayout | null) => void): Menu {
  return Menu.buildFromTemplate(groupItems(layout, 'Ungroup (place each window freely)', pick));
}

type ManageGroup = MenuActions['manageGroup'];

/** Both a Custom frame and its tray entry edit the same saved definition. */
function customItems(group: CustomGroup, pick: ManageGroup, suppressed = false): MenuItemConstructorOptions[] {
  const { id, name, layout, columns, accent, opacity, collapsed, hidden, locked } = group;
  const show = hidden || suppressed;
  const setLayout = (next: CustomGroupLayout) => pick({ kind: 'layout', id, previous: layout, layout: next });
  const items: MenuItemConstructorOptions[] = [
    ...layoutItems(layout, setLayout),
    { label: 'Grid', type: 'radio', checked: layout === 'grid', click: () => setLayout('grid') },
  ];
  if (layout === 'grid') {
    const submenu = columnChoices(columns).flatMap(({ label, values, active }, i) => {
      // Electron checks the first radio in an unselected submenu. Only the range
      // containing the saved preference has radios. Other ranges are plain commands.
      const choices = values.map((value): MenuItemConstructorOptions => ({
        label: String(value),
        ...(active ? { type: 'radio', checked: columns === value } : {}),
        click: () => pick({ kind: 'columns', id, previous: columns, columns: value }),
      }));
      return i === 0 ? choices : [{ label, submenu: choices }];
    });
    items.push({ label: `Grid Columns (${columns})`, submenu });
  }
  return [
    { label: 'Rename Group…', click: () => pick({ kind: 'rename', id, name }) },
    { type: 'separator' },
    ...items,
    { type: 'separator' },
    { label: 'Accent Color', submenu: GROUP_ACCENTS.map((value) => ({
      label: value[0]!.toUpperCase() + value.slice(1), type: 'radio', checked: accent === value,
      click: () => pick({ kind: 'presentation', id, key: 'accent', previous: accent, value }),
    })) },
    { label: 'Group Opacity', submenu: [null, ...OPACITY_OPTIONS].map((value) => ({
      label: value === null ? 'Inherit Global Opacity' : Math.round(value * 100) + '%', type: 'radio', checked: opacity === value,
      click: () => pick({ kind: 'presentation', id, key: 'opacity', previous: opacity, value }),
    })) },
    { label: 'Compact All', click: () => pick({ kind: 'compact', id, compact: true }) },
    { label: 'Expand All', click: () => pick({ kind: 'compact', id, compact: false }) },
    { type: 'separator' },
    { label: collapsed ? 'Expand Group' : 'Collapse Group',
      click: () => pick({ kind: 'presentation', id, key: 'collapsed', previous: collapsed, value: !collapsed }) },
    { label: show ? 'Show Group' : 'Hide Group',
      click: () => pick({ kind: 'presentation', id, key: 'hidden', previous: hidden, value: !show }) },
    { label: locked ? 'Unlock Group' : 'Lock Group',
      click: () => pick({ kind: 'presentation', id, key: 'locked', previous: locked, value: !locked }) },
    { type: 'separator' },
    { label: 'Ungroup', click: () => pick({ kind: 'ungroup', id }) },
  ];
}

export function buildCustomMenu(group: CustomGroup, pick: ManageGroup): Menu {
  return Menu.buildFromTemplate(customItems(group, pick));
}

function groupingItems(settings: Readonly<Settings>, { tray, account, suppressed }: MenuContext['grouping'], pick: ManageGroup): MenuItemConstructorOptions[] {
  const grouping: MenuItemConstructorOptions[] = GROUP_MODES.map((mode) => ({
    label: mode[0]!.toUpperCase() + mode.slice(1),
    type: 'radio',
    checked: settings.groupMode === mode,
    click: () => pick({ kind: 'mode', mode }),
  }));
  const items: MenuItemConstructorOptions[] = [{ label: 'Grouping', submenu: grouping }];
  if (settings.groupMode !== 'custom') return items;

  const card = tray ? null : cardTarget(settings, account);
  if (!tray && !card) return items;
  const entries = groupLabels(settings.customGroups, new Set(settings.windows.map((w) => w.account)));
  const create = { label: 'Create New Group…', click: () => pick({ kind: 'create', card }) };
  if (tray) {
    const submenu: MenuItemConstructorOptions[] = [create];
    if (entries.length) submenu.push({ type: 'separator' });
    for (const { group, label } of entries) {
      submenu.push({ label: menuText(label, process.platform), submenu: customItems(group, pick, group.order.some((key) => suppressed.has(key))) });
    }
    items.push({ label: 'Custom Groups', submenu });
  } else if (card) {
    grouping.push({ type: 'separator' });
    if (entries.length) {
      grouping.push({
        label: 'Move to Group',
        submenu: entries.map(({ group, label }): MenuItemConstructorOptions => ({
          label: menuText(label, process.platform),
          type: 'checkbox',
          checked: card.source === group.id,
          enabled: card.source !== group.id,
          click: () => pick({ kind: 'move', card, destination: group.id }),
        })),
      });
    }
    grouping.push(create);
    if (card.source) grouping.push({ label: 'Remove from Group', click: () => pick({ kind: 'move', card, destination: null }) });
  }
  return items;
}

/** Menu items of *Show on desktop* entries; `pick` gets the window's desktops after a click. */
function desktopEntryItems(entries: readonly DesktopMenuEntry[], pick: (set: DesktopSet) => void): MenuItemConstructorOptions[] {
  return entries.map((entry): MenuItemConstructorOptions => {
    if (entry.kind === 'separator') return { type: 'separator' };
    if (entry.kind === 'note') return { label: entry.label, enabled: false };
    return { label: entry.label, type: entry.type, checked: entry.checked, enabled: entry.enabled, click: () => pick(entry.value) };
  });
}

/** The items of *Show on desktop*: the window's own, or a submenu per window. */
function desktopItems(groups: MenuContext['desktops']['groups'], actions: MenuActions): MenuItemConstructorOptions[] {
  const [only] = groups;
  if (groups.length === 1 && only && only.label === null) return desktopEntryItems(only.entries, (set) => actions.setDesktops(0, set));
  return groups.map((g, i) => ({ label: g.label ?? '', submenu: desktopEntryItems(g.entries, (set) => actions.setDesktops(i, set)) }));
}

/** Shows a working global shortcut next to its menu item (the menu doesn't register it again). */
function accelerator(shortcut: ShortcutState): Pick<MenuItemConstructorOptions, 'accelerator' | 'registerAccelerator'> {
  return shortcut.registered ? { accelerator: shortcut.accelerator, registerAccelerator: false } : {};
}

/**
 * *Claude Code account*: in a window's menu, radio items switch that window (an account shown in
 * another window can't be picked) and *Open in its own window* opens one for an account without a
 * window; in the tray menu with several windows, a checkbox per account opens or closes its window.
 */
function accountItems(context: MenuContext, actions: MenuActions): MenuItemConstructorOptions[] {
  return windowAccountItems(
    context,
    context.accounts.map((entry) => ({ ...entry, key: entry.dir })),
    (key) => actions.setClaudeCodeDir(key),
    (key, open) => actions.setAccountWindow(key, open),
  );
}

/**
 * The account list of *Claude Code account* and *ChatGPT account* (Phase 12, same rules): radio
 * items switch this window, *Open in its own window* lists the accounts without one; in the tray menu
 * with several windows a checkbox per account opens or closes its window.
 */
function windowAccountItems(
  context: MenuContext,
  entries: ReadonlyArray<{ key: string; label: string; selected: boolean; hasWindow: boolean }>,
  switchTo: (key: string) => void,
  setWindow: (key: string, open: boolean) => void,
): MenuItemConstructorOptions[] {
  if (context.scope === 'all') {
    return entries.map((entry) => ({
      label: entry.label,
      type: 'checkbox',
      checked: entry.hasWindow,
      enabled: !entry.hasWindow || context.windowCount > 1, // the last window can only be hidden
      click: (item) => setWindow(entry.key, item.checked),
    }));
  }
  const withoutWindow = entries.filter((entry) => !entry.hasWindow);
  return [
    ...entries.map(
      (entry): MenuItemConstructorOptions => ({
        label: entry.hasWindow && !entry.selected ? `${entry.label} (in its own window)` : entry.label,
        type: 'radio',
        checked: entry.selected,
        enabled: entry.selected || !entry.hasWindow,
        click: () => switchTo(entry.key),
      }),
    ),
    ...(withoutWindow.length > 0
      ? [
          { type: 'separator' as const },
          {
            label: 'Open in its own window',
            submenu: withoutWindow.map(({ key, label }) => ({ label, click: () => setWindow(key, true) })),
          },
        ]
      : []),
  ];
}

/** *Source*: Claude's choices and/or ChatGPT's, for the kinds of window the menu is about. */
function sourceItems(settings: Readonly<Settings>, context: MenuContext, actions: MenuActions): MenuItemConstructorOptions[] {
  const { claude, codex } = context.providers;
  const claudeItems = SOURCE_ITEMS.map(({ mode, label }): MenuItemConstructorOptions => ({
    label,
    type: 'radio',
    checked: settings.source === mode,
    click: () => actions.setSource(mode),
  }));
  const codexItems = CODEX_SOURCE_ITEMS.map(({ mode, label }): MenuItemConstructorOptions => ({
    label,
    type: 'radio',
    checked: settings.codexSource === mode,
    click: () => actions.setCodexSource(mode),
  }));
  if (claude && codex) {
    return [{ label: 'Claude', enabled: false }, ...claudeItems, { type: 'separator' }, { label: 'ChatGPT', enabled: false }, ...codexItems];
  }
  return codex ? codexItems : claudeItems;
}

export function buildMenu(settings: Readonly<Settings>, context: MenuContext, actions: MenuActions): Menu {
  const { windowVisible, loginItemAvailable, shortcuts, notificationsSupported } = context;
  const several = context.windowCount > 1;
  const displays = screen.getAllDisplays();
  const primaryId = screen.getPrimaryDisplay().id;
  const shortcutInfo = (name: string, shortcut: ShortcutState): MenuItemConstructorOptions => ({
    label: `${name}: ${shortcutLabel(shortcut.accelerator, process.platform)}${
      shortcuts.enabled && !shortcut.registered ? ' — in use by another app' : ''
    }`,
    enabled: false,
  });
  const { update } = context;
  const updateItem: MenuItemConstructorOptions = {
    label: update.label,
    enabled: update.enabled,
    ...(update.prominent ? { icon: updateDotIcon() } : {}),
    click: () => {
      if (update.action === 'check') actions.checkForUpdates();
      else if (update.action === 'install') actions.installUpdate();
      else if (update.action === 'open-download-page') actions.openUpdateDownloadPage();
    },
  };
  // Every account is a folder of its own and can be removed (D104).
  const claudeFolders = context.accounts.map(({ dir, label }) => ({ dir, label }));
  const codexFolders = context.codexAccounts.map(({ dir, label }) => ({ dir, label }));

  const template: MenuItemConstructorOptions[] = [
    ...(update.prominent ? [updateItem, { type: 'separator' as const }] : []),
    {
      label: `${windowVisible ? 'Hide' : 'Show'} ${several ? 'overlays' : 'overlay'}`,
      ...accelerator(shortcuts.toggle),
      click: () => actions.toggleWindow(),
    },
    ...(context.scope === 'window' && several ? [{ label: 'Close this window', click: () => actions.closeWindow() }] : []),
    {
      label: 'Lock (click-through)',
      type: 'checkbox',
      checked: settings.locked,
      ...accelerator(shortcuts.lock),
      click: (item) => actions.setLocked(item.checked),
    },
    { label: 'Refresh now', click: () => actions.refresh() },
    { type: 'separator' },
    { label: 'Source', submenu: sourceItems(settings, context, actions) },
    {
      label: 'Claude Code account',
      submenu: [
        ...accountItems(context, actions),
        ...(context.accounts.length > 0 ? [{ type: 'separator' as const }] : []),
        { label: 'Add account (sign in)…', click: () => actions.addAccountBySignIn() },
        { label: 'Add folder…', click: () => actions.addClaudeCodeDir() },
        ...(claudeFolders.length > 0
          ? [
              {
                label: 'Remove folder',
                submenu: claudeFolders.map(({ dir, label }) => ({ label, click: () => actions.removeClaudeCodeDir(dir) })),
              },
            ]
          : []),
        { type: 'separator' },
        // Claude Code renews its own sign-in; the overlay only runs it (D3, Phase 8).
        { label: 'Renew sign-in automatically', type: 'checkbox', checked: settings.autoRenew, click: (item) => actions.setAutoRenew(item.checked) },
        ...context.renewStopped.map((who) => ({ label: `Renewal stopped for ${who} — see the log`, enabled: false })),
      ],
    },
    {
      // ChatGPT plans through the user's own Codex (Phase 12): never a sign-in of the app's own.
      label: 'ChatGPT account',
      submenu: [
        ...windowAccountItems(
          context,
          context.codexAccounts,
          (key) => actions.setCodexAccount(key),
          (key, open) => actions.setAccountWindow(key, open),
        ),
        ...(context.codexAccounts.length > 0 ? [{ type: 'separator' as const }] : []),
        { label: 'Add account (sign in)…', click: () => actions.addCodexAccountBySignIn() },
        { label: 'Add Codex folder…', click: () => actions.addCodexHome() },
        ...(codexFolders.length > 0
          ? [{ label: 'Remove folder', submenu: codexFolders.map(({ dir, label }) => ({ label, click: () => actions.removeCodexHome(dir) })) }]
          : []),
      ],
    },
    // A window without an account: both ways to give it one (D104).
    ...(context.noAccount
      ? [
          { label: 'Sign in to Claude…', click: () => actions.addAccountBySignIn() },
          { label: 'Sign in to ChatGPT…', click: () => actions.addCodexAccountBySignIn() },
        ]
      : []),
    // Sign-ins that need the user: always through their own Claude Code (D3, D28) or Codex (Phase 12).
    ...context.claudeCodeActions.map(({ dir, action, label }) => ({
      label,
      click: () => (action === 'open' ? actions.openClaudeCode(dir) : action === 'sign-in' ? actions.signIn(dir) : actions.installClaudeCode(dir)),
    })),
    ...context.codexActions.map(({ key, action, label }) => ({
      label,
      click: () => (action === 'sign-in' ? actions.codexSignIn(key) : actions.getCodex()),
    })),
    { type: 'separator' },
    { label: 'Compact mode', type: 'checkbox', checked: context.compact, click: (item) => actions.setCompact(item.checked) },
    {
      label: 'Compact mode shows',
      submenu: [
        { label: 'Current session (always)', type: 'checkbox', checked: true, enabled: false },
        ...context.weeklyMeters.map(({ id, label }): MenuItemConstructorOptions => ({
          label,
          type: 'checkbox',
          checked: !settings.compactHidden.includes(id),
          click: (item) => actions.setCompactMeterVisible(id, item.checked),
        })),
      ],
    },
    { label: 'Show account', type: 'checkbox', checked: settings.showAccount, click: (item) => actions.setShowAccount(item.checked) },
    { label: 'Always on top', type: 'checkbox', checked: settings.alwaysOnTop, click: (item) => actions.setAlwaysOnTop(item.checked) },
    {
      label: 'Size',
      submenu: SCALE_OPTIONS.map((value) => ({
        label: `${Math.round(value * 100)}%`,
        type: 'radio' as const,
        checked: settings.scale === value,
        click: () => actions.setScale(value),
      })),
    },
    {
      label: 'Opacity',
      submenu: OPACITY_OPTIONS.map((value) => ({
        label: `${Math.round(value * 100)}%`,
        type: 'radio' as const,
        checked: Math.abs(settings.opacity - value) < 0.01,
        click: () => actions.setOpacity(value),
      })),
    },
    {
      label: 'Theme',
      submenu: THEME_ITEMS.map(({ theme, label }) => ({
        label,
        type: 'radio' as const,
        checked: settings.theme === theme,
        click: () => actions.setTheme(theme),
      })),
    },
    {
      label: 'Refresh every',
      submenu: REFRESH_INTERVAL_OPTIONS_SEC.map((seconds) => ({
        label: `${seconds / 60} min`,
        type: 'radio' as const,
        checked: settings.refreshIntervalSec === seconds,
        click: () => actions.setRefreshInterval(seconds),
      })),
    },
    context.desktops.picker
      ? { label: 'Show on desktops…', click: () => actions.openDesktopPicker() }
      : { label: context.desktops.title, submenu: desktopItems(context.desktops.groups, actions) },
    ...groupingItems(settings, context.grouping, actions.manageGroup),
    // Groups (Phase 14): all windows of one company in one frame that moves as one.
    ...context.groups.map(({ provider, name, layout }): MenuItemConstructorOptions => ({
      label: `Group ${name} windows`,
      submenu: groupItems(layout, 'Off — place each window freely', (next) => actions.setGroup(provider, next)),
    })),
  ];

  if (displays.length > 1) {
    template.push({
      label: 'Move to display',
      submenu: displays.map((display, index) => ({
        label: `Display ${index + 1} — ${display.size.width}×${display.size.height}${display.id === primaryId ? ' (primary)' : ''}`,
        click: () => actions.moveToDisplay(display.id),
      })),
    });
  }

  template.push(
    { label: 'Reset position', click: () => actions.resetPosition() },
    { type: 'separator' },
    {
      label: 'Notifications',
      submenu: [
        ...NOTIFY_THRESHOLDS.map(
          (threshold): MenuItemConstructorOptions => ({
            label: threshold === 100 ? 'When a limit is reached (100%)' : `At ${threshold}%`,
            type: 'checkbox',
            checked: settings.notifyAt.includes(threshold),
            enabled: notificationsSupported,
            click: (item) => actions.setNotifyAt(threshold, item.checked),
          }),
        ),
        {
          label: 'When a limit resets (after 75%+)',
          type: 'checkbox',
          checked: settings.notifyReset,
          enabled: notificationsSupported,
          click: (item) => actions.setNotifyReset(item.checked),
        },
        { type: 'separator' },
        notificationsSupported
          ? { label: 'Send a test notification', click: () => actions.testNotification() }
          : { label: 'Not supported on this system', enabled: false },
      ],
    },
    {
      label: 'Keyboard shortcuts',
      submenu: [
        {
          label: 'Global shortcuts',
          type: 'checkbox',
          checked: settings.shortcutsEnabled,
          click: (item) => actions.setShortcutsEnabled(item.checked),
        },
        { type: 'separator' },
        shortcutInfo('Show / hide', shortcuts.toggle),
        shortcutInfo('Lock / unlock', shortcuts.lock),
      ],
    },
    {
      label: loginItemAvailable ? 'Launch at login' : 'Launch at login (installed app only)',
      type: 'checkbox',
      checked: settings.launchAtLogin,
      enabled: loginItemAvailable,
      click: (item) => actions.setLaunchAtLogin(item.checked),
    },
    { label: 'Open settings folder', click: () => actions.openSettingsFolder() },
    { label: 'Open logs folder', click: () => actions.openLogsFolder() },
    ...(update.prominent ? [] : [updateItem]),
    { label: `About Claude Usage v${app.getVersion()}`, click: () => actions.showAbout() },
    { type: 'separator' },
    { label: 'Restart Claude Usage', click: () => actions.restart() },
    { label: 'Quit Claude Usage', click: () => actions.quit() },
  );

  return Menu.buildFromTemplate(template);
}
