import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CODEX_DEFAULT_KEY,
  chatGptAtStart,
  chooseCodexFolder,
  codexDirOf,
  codexHomeArg,
  codexHomeOf,
  codexKey,
  codexLogName,
  codexMenuEntries,
  codexShortLabel,
  codexStateKey,
  findCodexBinary,
  isCodexKey,
  nextCodexFolder,
  providerOf,
} from './codex-accounts';
import { sanitizeSettings } from './settings';

const HOME = 'C:\\Users\\ada';

test('account keys: Claude folders and null stay Claude; codex:default and codex:<folder> are ChatGPT', () => {
  assert.equal(providerOf(null), 'claude');
  assert.equal(providerOf('C:\\Users\\ada\\.claude-account-2'), 'claude');
  assert.equal(providerOf('/home/ada/.claude'), 'claude');
  assert.equal(providerOf(CODEX_DEFAULT_KEY), 'codex');
  assert.equal(isCodexKey('codex:D:\\codex-work'), true);
  assert.equal(codexKey(null), CODEX_DEFAULT_KEY);
  assert.equal(codexDirOf(codexKey('D:\\codex-work')), 'D:\\codex-work');
  assert.equal(codexDirOf(CODEX_DEFAULT_KEY), null);
  assert.equal(codexHomeOf(CODEX_DEFAULT_KEY, 'win32', {}, HOME), 'C:\\Users\\ada\\.codex');
  assert.equal(codexHomeOf(CODEX_DEFAULT_KEY, 'win32', { CODEX_HOME: 'E:\\codex' }, HOME), 'E:\\codex');
  assert.equal(codexHomeOf('codex:D:\\codex-work', 'win32', { CODEX_HOME: 'E:\\codex' }, HOME), 'D:\\codex-work');
  assert.equal(codexHomeOf(CODEX_DEFAULT_KEY, 'linux', {}, '/home/ada'), '/home/ada/.codex');
});

test('chooseCodexFolder: the default folder is the default account, a known one is reused, a new one added', () => {
  const homes = ['D:\\codex-work'];
  assert.deepEqual(chooseCodexFolder(homes, null, 'C:\\Users\\ada\\.codex', 'win32'), { codexHomes: homes, key: CODEX_DEFAULT_KEY });
  assert.deepEqual(chooseCodexFolder(homes, 'c:\\users\\ADA\\.codex\\', 'C:\\Users\\ada\\.codex', 'win32'), { codexHomes: homes, key: CODEX_DEFAULT_KEY });
  assert.deepEqual(chooseCodexFolder(homes, 'd:\\Codex-Work', 'C:\\Users\\ada\\.codex', 'win32'), { codexHomes: homes, key: 'codex:D:\\codex-work' });
  assert.deepEqual(chooseCodexFolder(homes, 'E:\\other', 'C:\\Users\\ada\\.codex', 'win32'), { codexHomes: [...homes, 'E:\\other'], key: 'codex:E:\\other' });
});

test('nextCodexFolder: ~/.codex-account-N, the first number neither on disk nor in the list', () => {
  const onDisk = new Set(['C:\\Users\\ada\\.codex-account-2']);
  assert.equal(nextCodexFolder(HOME, ['C:\\Users\\ada\\.codex-account-3'], 'win32', (d) => onDisk.has(d)), 'C:\\Users\\ada\\.codex-account-4');
  assert.equal(nextCodexFolder('/home/ada', [], 'linux', () => false), '/home/ada/.codex-account-2');
});

test('labels: ChatGPT is always named; e-mails only while Show account is on; logs and state keys hide folders', () => {
  assert.equal(codexShortLabel(CODEX_DEFAULT_KEY, 'ada@example.com', true, HOME, 'win32'), 'ChatGPT · ada@example.com');
  assert.equal(codexShortLabel(CODEX_DEFAULT_KEY, 'ada@example.com', false, HOME, 'win32'), 'ChatGPT');
  assert.equal(codexShortLabel('codex:C:\\Users\\ada\\.codex-account-2', null, true, HOME, 'win32'), 'ChatGPT · ~\\.codex-account-2');
  assert.equal(codexLogName(CODEX_DEFAULT_KEY, 'win32'), 'chatgpt default');
  assert.match(codexLogName('codex:D:\\secret-client\\codex', 'win32'), /^chatgpt folder [0-9a-f]{6}$/);
  assert.equal(codexLogName('codex:D:\\Work', 'win32'), codexLogName('codex:d:\\work\\', 'win32'));
  assert.match(codexStateKey(CODEX_DEFAULT_KEY, 'win32'), /^[0-9a-f]{12}$/);
  assert.notEqual(codexStateKey(CODEX_DEFAULT_KEY, 'win32'), codexStateKey('codex:D:\\Work', 'win32'));
});

test('codexMenuEntries: the default folder first, then the added ones; selection and windows', () => {
  const entries = codexMenuEntries({
    homes: ['D:\\codex-work'],
    selected: 'codex:D:\\codex-work',
    windows: [null, 'codex:D:\\codex-work'],
    defaultHome: 'C:\\Users\\ada\\.codex',
    emailOf: (key) => (key === CODEX_DEFAULT_KEY ? 'ada@example.com' : null),
    showEmail: true,
    home: HOME,
    platform: 'win32',
  });
  assert.deepEqual(
    entries.map((e) => [e.key, e.label, e.selected, e.hasWindow]),
    [
      [CODEX_DEFAULT_KEY, 'ada@example.com — ~\\.codex (default)', false, false],
      ['codex:D:\\codex-work', 'D:\\codex-work', true, true],
    ],
  );
});

test('--codex-home: a folder (resolved), default, or nothing', () => {
  assert.equal(codexHomeArg(['app.exe', '--codex-home=default'], 'C:\\', 'win32'), null);
  assert.equal(codexHomeArg(['app.exe', '--codex-home="D:\\codex work\\"'], 'C:\\', 'win32'), 'D:\\codex work');
  assert.equal(codexHomeArg(['app.exe', '--codex-home=rel'], 'C:\\base', 'win32'), 'C:\\base\\rel');
  assert.equal(codexHomeArg(['app.exe', '--codex-home='], 'C:\\', 'win32'), undefined);
  assert.equal(codexHomeArg(['app.exe'], 'C:\\', 'win32'), undefined);
});

test('settings: ChatGPT windows are kept when their folder is known, their source mode is sanitized', () => {
  const s = sanitizeSettings({
    codexHomes: ['D:\\codex-work', 'codex:bad'],
    codexSource: 'codex-logs',
    windows: [{ account: null }, { account: CODEX_DEFAULT_KEY }, { account: 'codex:D:\\codex-work' }, { account: 'codex:E:\\gone' }],
  });
  assert.deepEqual(s.codexHomes, ['D:\\codex-work']);
  assert.equal(s.codexSource, 'codex-logs');
  // The window of a removed folder falls back to the default Claude account, which already has one.
  assert.deepEqual(s.windows.map((w) => w.account), [null, CODEX_DEFAULT_KEY, 'codex:D:\\codex-work']);
  assert.equal(sanitizeSettings({ codexSource: 'claude-code' }).codexSource, 'auto');
  assert.deepEqual(sanitizeSettings({}).codexHomes, []);
});

// --- findCodexBinary -----------------------------------------------------------------------------------

function fakeFs(files: string[], dirs: Record<string, string[]> = {}, mtimes: Record<string, number> = {}) {
  const set = new Set(files);
  return {
    exists: (f: string) => set.has(f),
    listDir: (d: string) => dirs[d] ?? [],
    mtime: (f: string) => mtimes[f] ?? 0,
  };
}

test('findCodexBinary (Windows): codex.exe on PATH first', () => {
  const fs = fakeFs(['C:\\tools\\codex.exe', 'C:\\Users\\ada\\AppData\\Local\\OpenAI\\Codex\\bin\\abc\\codex.exe']);
  assert.equal(findCodexBinary({ platform: 'win32', env: { PATH: 'C:\\Windows;C:\\tools' }, home: HOME, ...fs }), 'C:\\tools\\codex.exe');
});

test('findCodexBinary (Windows): the native binary behind npm’s codex.cmd shim', () => {
  const npm = 'C:\\Users\\ada\\AppData\\Roaming\\npm';
  const vendored = `${npm}\\node_modules\\@openai\\codex\\vendor\\x86_64-pc-windows-msvc\\codex\\codex.exe`;
  const fs = fakeFs([`${npm}\\codex.cmd`, vendored], {
    [`${npm}\\node_modules\\@openai`]: ['codex'],
    [`${npm}\\node_modules\\@openai\\codex\\vendor`]: ['x86_64-pc-windows-msvc'],
  });
  assert.equal(findCodexBinary({ platform: 'win32', env: { PATH: '', APPDATA: 'C:\\Users\\ada\\AppData\\Roaming' }, home: HOME, ...fs }), vendored);

  // Newer packages: the binary sits in a nested platform package.
  const nested = `${npm}\\node_modules\\@openai\\codex\\node_modules\\@openai\\codex-win32-x64\\vendor\\x86_64-pc-windows-msvc\\codex\\codex.exe`;
  const fs2 = fakeFs([`${npm}\\codex.cmd`, nested], {
    [`${npm}\\node_modules\\@openai`]: ['codex'],
    [`${npm}\\node_modules\\@openai\\codex\\node_modules\\@openai`]: ['codex-win32-x64'],
    [`${npm}\\node_modules\\@openai\\codex\\node_modules\\@openai\\codex-win32-x64\\vendor`]: ['x86_64-pc-windows-msvc'],
  });
  assert.equal(findCodexBinary({ platform: 'win32', env: { PATH: '', APPDATA: 'C:\\Users\\ada\\AppData\\Roaming' }, home: HOME, ...fs2 }), nested);
});

test('findCodexBinary (Windows): the Codex app’s newest build, then the newest VS Code extension', () => {
  const bin = 'C:\\Users\\ada\\AppData\\Local\\OpenAI\\Codex\\bin';
  const fs = fakeFs([`${bin}\\old\\codex.exe`, `${bin}\\new\\codex.exe`], { [bin]: ['old', 'new', 'empty'] }, { [`${bin}\\old\\codex.exe`]: 1, [`${bin}\\new\\codex.exe`]: 2 });
  assert.equal(findCodexBinary({ platform: 'win32', env: { PATH: '', LOCALAPPDATA: 'C:\\Users\\ada\\AppData\\Local' }, home: HOME, ...fs }), `${bin}\\new\\codex.exe`);

  const ext = 'C:\\Users\\ada\\.vscode\\extensions';
  const newest = `${ext}\\openai.chatgpt-26.1120.50957-win32-x64\\bin\\windows-x86_64\\codex.exe`;
  const fs2 = fakeFs([`${ext}\\openai.chatgpt-26.900.1-win32-x64\\bin\\windows-x86_64\\codex.exe`, newest], {
    [ext]: ['openai.chatgpt-26.900.1-win32-x64', 'openai.chatgpt-26.1120.50957-win32-x64', 'openai.codex-audio-26.1120.50957'],
    [`${ext}\\openai.chatgpt-26.900.1-win32-x64\\bin`]: ['windows-x86_64'],
    [`${ext}\\openai.chatgpt-26.1120.50957-win32-x64\\bin`]: ['windows-x86_64'],
  });
  assert.equal(findCodexBinary({ platform: 'win32', env: { PATH: '' }, home: HOME, ...fs2 }), newest);
  assert.equal(findCodexBinary({ platform: 'win32', env: { PATH: '' }, home: HOME, ...fakeFs([]) }), null);
});

test('findCodexBinary (macOS / Linux): a native codex, npm’s Node script resolved to its binary, the app', () => {
  const brew = fakeFs(['/opt/homebrew/bin/codex']);
  assert.equal(findCodexBinary({ platform: 'darwin', env: { PATH: '/usr/bin' }, home: '/Users/ada', ...brew, realpath: (f) => f }), '/opt/homebrew/bin/codex');

  const prefix = '/home/ada/.npm-global';
  const vendored = `${prefix}/lib/node_modules/@openai/codex/vendor/x86_64-unknown-linux-musl/codex/codex`;
  const npm = fakeFs([`${prefix}/bin/codex`, vendored], {
    [`${prefix}/lib/node_modules/@openai`]: ['codex'],
    [`${prefix}/lib/node_modules/@openai/codex/vendor`]: ['x86_64-unknown-linux-musl'],
  });
  const realpath = (f: string) => (f === `${prefix}/bin/codex` ? `${prefix}/lib/node_modules/@openai/codex/bin/codex.js` : f);
  assert.equal(findCodexBinary({ platform: 'linux', env: { PATH: `/usr/bin:${prefix}/bin` }, home: '/home/ada', ...npm, realpath }), vendored);

  const app = fakeFs(['/Applications/Codex.app/Contents/Resources/codex']);
  assert.equal(findCodexBinary({ platform: 'darwin', env: { PATH: '' }, home: '/Users/ada', ...app }), '/Applications/Codex.app/Contents/Resources/codex');
});

test('ChatGPT at start (D101): once, when Codex is signed in and no ChatGPT window was ever open', () => {
  const base = { windows: [null], chatGptShown: false, codexSignedIn: true, claudeSetUp: true };
  assert.equal(chatGptAtStart(base), 'add', 'next to a working Claude window');
  assert.equal(chatGptAtStart({ ...base, claudeSetUp: false }), 'main', 'the only window had nothing to show: it shows ChatGPT');
  assert.equal(chatGptAtStart({ ...base, claudeSetUp: false, windows: [null, 'D:\\claude-2'] }), 'add', 'several Claude windows stay');
  assert.equal(chatGptAtStart({ ...base, claudeSetUp: false, windows: ['D:\\claude-2'] }), 'add', 'an added Claude folder stays');
  assert.equal(chatGptAtStart({ ...base, codexSignedIn: false }), 'none', 'Codex not signed in');
  assert.equal(chatGptAtStart({ ...base, chatGptShown: true }), 'none', 'shown before (maybe closed by the user)');
  assert.equal(chatGptAtStart({ ...base, windows: [null, CODEX_DEFAULT_KEY] }), 'none', 'already open');
  assert.equal(chatGptAtStart({ ...base, windows: ['codex:D:\\codex-work'] }), 'none', 'another ChatGPT account is open');
  assert.equal(sanitizeSettings({}).chatGptShown, false);
  assert.equal(sanitizeSettings({ chatGptShown: true }).chatGptShown, true);
  assert.equal(sanitizeSettings({ chatGptShown: 'yes' }).chatGptShown, false);
});
