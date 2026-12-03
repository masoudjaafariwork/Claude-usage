import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  chooseCodexFolder,
  codexDirOf,
  codexHomeArg,
  codexKey,
  codexLogName,
  codexMenuEntries,
  codexShortLabel,
  codexStateKey,
  findCodexBinary,
  isCodexKey,
  isCodexOwnFolder,
  nextCodexFolder,
  providerOf,
} from './codex-accounts';
import { sanitizeSettings } from './settings';

const HOME = 'C:\\Users\\ada';

test('account keys: Claude folders and null stay Claude; codex:<folder> is ChatGPT', () => {
  assert.equal(providerOf(null), 'claude');
  assert.equal(providerOf('C:\\Users\\ada\\.claude-account-2'), 'claude');
  assert.equal(providerOf('codex:D:\\codex-work'), 'codex');
  assert.equal(isCodexKey('codex:D:\\codex-work'), true);
  assert.equal(isCodexKey(null), false);
  assert.equal(codexKey('D:\\codex-work'), 'codex:D:\\codex-work');
  assert.equal(codexDirOf(codexKey('D:\\codex-work')), 'D:\\codex-work');
  assert.equal(codexDirOf('codex:'), null);
  assert.equal(codexDirOf('D:\\claude'), null);
});

test("Codex's own folder (~/.codex) is recognised, so the app never takes it as an account (D104)", () => {
  assert.ok(isCodexOwnFolder('C:\\Users\\ada\\.codex', HOME, 'win32'));
  assert.ok(isCodexOwnFolder('c:\\users\\ADA\\.Codex\\', HOME, 'win32'));
  assert.ok(isCodexOwnFolder('/home/ada/.codex', '/home/ada', 'linux'));
  assert.ok(!isCodexOwnFolder('C:\\Users\\ada\\.codex-account-1', HOME, 'win32'));
});

test('chooseCodexFolder: a known folder is reused, a new one added', () => {
  const homes = ['D:\\codex-work'];
  assert.deepEqual(chooseCodexFolder(homes, 'd:\\Codex-Work', 'win32'), { codexHomes: homes, key: 'codex:D:\\codex-work' });
  assert.deepEqual(chooseCodexFolder(homes, 'E:\\other', 'win32'), { codexHomes: [...homes, 'E:\\other'], key: 'codex:E:\\other' });
});

test('nextCodexFolder: ~/.codex-account-N, the first number neither on disk nor in the list', () => {
  const onDisk = new Set(['C:\\Users\\ada\\.codex-account-1']);
  assert.equal(nextCodexFolder(HOME, ['C:\\Users\\ada\\.codex-account-2'], 'win32', (d) => onDisk.has(d)), 'C:\\Users\\ada\\.codex-account-3');
  assert.equal(nextCodexFolder('/home/ada', [], 'linux', () => false), '/home/ada/.codex-account-1');
});

test('labels: ChatGPT is always named; e-mails only while Show account is on; logs and state keys hide folders', () => {
  const key = 'codex:C:\\Users\\ada\\.codex-account-1';
  assert.equal(codexShortLabel(key, 'ada@example.com', true, HOME, 'win32'), 'ChatGPT · ada@example.com');
  assert.equal(codexShortLabel(key, 'ada@example.com', false, HOME, 'win32'), 'ChatGPT · ~\\.codex-account-1');
  assert.equal(codexShortLabel(key, null, true, HOME, 'win32'), 'ChatGPT · ~\\.codex-account-1');
  assert.match(codexLogName('codex:D:\\secret-client\\codex', 'win32'), /^chatgpt folder [0-9a-f]{6}$/);
  assert.equal(codexLogName('codex:D:\\Work', 'win32'), codexLogName('codex:d:\\work\\', 'win32'));
  assert.match(codexStateKey(key, 'win32'), /^[0-9a-f]{12}$/);
  assert.equal(codexStateKey('codex:D:\\Work', 'win32'), codexStateKey('codex:d:\\work\\', 'win32'));
  assert.notEqual(codexStateKey(key, 'win32'), codexStateKey('codex:D:\\Work', 'win32'));
});

test('codexMenuEntries: the added folders only (no default entry, D104); selection and windows', () => {
  const entries = codexMenuEntries({
    homes: ['D:\\codex-work', 'C:\\Users\\ada\\.codex-account-1'],
    selected: 'codex:D:\\codex-work',
    windows: [null, 'codex:D:\\codex-work'],
    emailOf: (key) => (key === 'codex:C:\\Users\\ada\\.codex-account-1' ? 'ada@example.com' : null),
    showEmail: true,
    home: HOME,
    platform: 'win32',
  });
  assert.deepEqual(
    entries.map((e) => [e.key, e.dir, e.label, e.selected, e.hasWindow]),
    [
      ['codex:D:\\codex-work', 'D:\\codex-work', 'D:\\codex-work', true, true],
      ['codex:C:\\Users\\ada\\.codex-account-1', 'C:\\Users\\ada\\.codex-account-1', 'ada@example.com — ~\\.codex-account-1', false, false],
    ],
  );
});

test('--codex-home: a folder (resolved) or nothing — "default" is just a folder name now', () => {
  assert.equal(codexHomeArg(['app.exe', '--codex-home=default'], 'C:\\base', 'win32'), 'C:\\base\\default');
  assert.equal(codexHomeArg(['app.exe', '--codex-home="D:\\codex work\\"'], 'C:\\', 'win32'), 'D:\\codex work');
  assert.equal(codexHomeArg(['app.exe', '--codex-home=rel'], 'C:\\base', 'win32'), 'C:\\base\\rel');
  assert.equal(codexHomeArg(['app.exe', '--codex-home='], 'C:\\', 'win32'), undefined);
  assert.equal(codexHomeArg(['app.exe'], 'C:\\', 'win32'), undefined);
});

test('settings: ChatGPT windows are kept when their folder is known, their source mode is sanitized', () => {
  const s = sanitizeSettings({
    codexHomes: ['D:\\codex-work', 'codex:bad'],
    codexSource: 'codex-logs',
    windows: [{ account: 'codex:D:\\codex-work' }, { account: 'codex:E:\\gone' }],
  });
  assert.deepEqual(s.codexHomes, ['D:\\codex-work']);
  assert.equal(s.codexSource, 'codex-logs');
  // The window of a removed folder is left without an account.
  assert.deepEqual(s.windows.map((w) => w.account), ['codex:D:\\codex-work', null]);
  assert.equal(sanitizeSettings({ codexSource: 'claude-code' }).codexSource, 'auto');
  assert.deepEqual(sanitizeSettings({}).codexHomes, []);
});

test('settings from before D104: the default accounts’ windows become one window without an account', () => {
  const s = sanitizeSettings({
    claudeCodeDirs: ['D:\\claude-2'],
    codexHomes: ['D:\\codex-work'],
    chatGptShown: true,
    windows: [{ account: null, position: { x: 10, y: 20 } }, { account: 'codex:default' }, { account: 'D:\\claude-2' }, { account: 'codex:D:\\codex-work' }],
  });
  assert.deepEqual(s.windows.map((w) => w.account), [null, 'D:\\claude-2', 'codex:D:\\codex-work']);
  assert.deepEqual(s.windows[0]?.position, { x: 10, y: 20 }, 'the main window keeps its place');
  assert.equal('chatGptShown' in s, false);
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

