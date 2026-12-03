import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import {
  MAX_FOLDERS,
  accountLogName,
  accountMenuEntries,
  accountShortLabel,
  accountStateKey,
  chooseFolder,
  claudeCodeLocation,
  configDirArg,
  folderLabel,
  isClaudeCodeOwnFolder,
  nextAccountFolder,
  normalizeFolder,
  sameFolder,
} from './claude-accounts';

const WIN_HOME = 'C:\\Users\\ada';

test('a config folder keeps both files inside it and hashes its name into the Keychain service', () => {
  const hash = createHash('sha256').update('/Users/ada/work-claude').digest('hex').slice(0, 8);
  assert.deepEqual(claudeCodeLocation('/Users/ada/work-claude', 'darwin'), {
    dir: '/Users/ada/work-claude',
    accountFile: '/Users/ada/work-claude/.claude.json',
    keychainService: `Claude Code-credentials-${hash}`,
  });
  assert.equal(claudeCodeLocation('D:\\Revaal\\claude-config', 'win32').accountFile, 'D:\\Revaal\\claude-config\\.claude.json');
});

test("Claude Code's own folder (~/.claude) is recognised, so the app never takes it as an account (D104)", () => {
  assert.ok(isClaudeCodeOwnFolder('C:\\Users\\ada\\.claude', WIN_HOME, 'win32'));
  assert.ok(isClaudeCodeOwnFolder('c:\\users\\ADA\\.Claude\\', WIN_HOME, 'win32'));
  assert.ok(isClaudeCodeOwnFolder('/home/ada/.claude', '/home/ada', 'linux'));
  assert.ok(!isClaudeCodeOwnFolder('/home/ada/.Claude', '/home/ada', 'linux'));
  assert.ok(!isClaudeCodeOwnFolder('C:\\Users\\ada\\.claude-account-1', WIN_HOME, 'win32'));
});

test('folders compare resolved, without trailing separators, ignoring case on Windows and macOS', () => {
  assert.equal(normalizeFolder('D:\\Revaal\\claude-config\\', 'win32'), 'D:\\Revaal\\claude-config');
  assert.equal(normalizeFolder('D:\\', 'win32'), 'D:\\');
  assert.equal(normalizeFolder('/', 'linux'), '/');
  assert.equal(normalizeFolder('cfg', 'linux', '/home/ada'), '/home/ada/cfg');
  assert.ok(sameFolder('d:\\revaal\\Claude-Config', 'D:\\Revaal\\claude-config\\', 'win32'));
  assert.ok(sameFolder('D:/Revaal/claude-config', 'D:\\Revaal\\claude-config', 'win32'));
  assert.ok(!sameFolder('/home/ada/Cfg', '/home/ada/cfg', 'linux'));
  assert.equal(accountStateKey('D:\\Revaal\\claude-config', 'win32'), accountStateKey('d:\\revaal\\claude-config\\', 'win32'));
  assert.notEqual(accountStateKey('D:\\A', 'win32'), accountStateKey('D:\\B', 'win32'));
  assert.match(accountStateKey('D:\\A', 'win32'), /^[0-9a-f]{12}$/);
});

test('choosing a folder: a known one is reused, a new one added', () => {
  const dirs = ['D:\\Revaal\\claude-config'];
  assert.deepEqual(chooseFolder(dirs, 'd:\\revaal\\claude-config', 'win32'), { claudeCodeDirs: dirs, account: 'D:\\Revaal\\claude-config' });
  assert.deepEqual(chooseFolder(dirs, 'E:\\work', 'win32'), { claudeCodeDirs: [...dirs, 'E:\\work'], account: 'E:\\work' });
  const full = Array.from({ length: MAX_FOLDERS }, (_, i) => `D:\\a${i}`);
  const added = chooseFolder(full, 'E:\\new', 'win32');
  assert.equal(added.claudeCodeDirs.length, MAX_FOLDERS);
  assert.equal(added.claudeCodeDirs.at(-1), 'E:\\new', 'the oldest folder makes room');
});

test('folder labels use ~ for the home folder and cut very long paths in the middle', () => {
  assert.equal(folderLabel('C:\\Users\\ada\\.claude', WIN_HOME, 'win32'), '~\\.claude');
  assert.equal(folderLabel('c:\\users\\ADA', WIN_HOME, 'win32'), '~');
  assert.equal(folderLabel('C:\\Users\\adam\\.claude', WIN_HOME, 'win32'), 'C:\\Users\\adam\\.claude');
  assert.equal(folderLabel('/home/ada/cfg', '/home/ada', 'linux'), '~/cfg');
  const long = `D:\\${'very-long-folder-name\\'.repeat(5)}claude-config`;
  const label = folderLabel(long, WIN_HOME, 'win32');
  assert.equal(Array.from(label).length, 60);
  assert.ok(label.startsWith('D:\\very') && label.endsWith('claude-config') && label.includes('…'));
});

test('account menu entries: the added folders only (no default entry, D104), e-mails only when known and shown', () => {
  const input = {
    dirs: ['D:\\Revaal\\claude-config', 'E:\\other'],
    selected: 'D:\\Revaal\\claude-config' as string | null,
    windows: ['D:\\Revaal\\claude-config'] as Array<string | null>,
    emailOf: (dir: string) => (dir.startsWith('D:') ? 'ops@revaal.example' : null),
    showEmail: true,
    home: WIN_HOME,
    platform: 'win32' as const,
  };
  assert.deepEqual(accountMenuEntries(input), [
    { dir: 'D:\\Revaal\\claude-config', label: 'ops@revaal.example — D:\\Revaal\\claude-config', selected: true, hasWindow: true },
    { dir: 'E:\\other', label: 'E:\\other', selected: false, hasWindow: false },
  ]);
  assert.deepEqual(
    accountMenuEntries({ ...input, showEmail: false }).map((e) => e.label),
    ['D:\\Revaal\\claude-config', 'E:\\other'],
  );
  // A window without an account (or the tray menu with several windows): nothing selected, the windows ticked.
  assert.deepEqual(
    accountMenuEntries({ ...input, selected: null, windows: [null, 'E:\\other'] }).map((e) => [e.selected, e.hasWindow]),
    [
      [false, false],
      [false, true],
    ],
  );
  assert.deepEqual(accountMenuEntries({ ...input, dirs: [] }), []);
});

test('short account labels (tray, notifications) and log names', () => {
  assert.equal(accountShortLabel('C:\\Users\\ada\\work', 'ada@example.com', true, WIN_HOME, 'win32'), 'ada@example.com');
  assert.equal(accountShortLabel('C:\\Users\\ada\\work', 'ada@example.com', false, WIN_HOME, 'win32'), '~\\work', 'Show account off: no e-mail');
  assert.equal(accountShortLabel('C:\\Users\\ada\\work', null, true, WIN_HOME, 'win32'), '~\\work');
  assert.equal(accountShortLabel(null, null, true, WIN_HOME, 'win32'), 'not signed in', 'a window without an account');
  assert.ok(Array.from(accountShortLabel('D:\\a-very-long-folder-name\\and-another-one\\claude-config', null, true, WIN_HOME, 'win32')).length <= 28);
  assert.equal(accountLogName(null, 'win32'), 'no account');
  assert.match(accountLogName('D:\\Revaal\\claude-config', 'win32'), /^folder [0-9a-f]{6}$/);
  assert.equal(accountLogName('d:\\revaal\\CLAUDE-config', 'win32'), accountLogName('D:\\Revaal\\claude-config', 'win32'));
});

test('--claude-config-dir: a folder (resolved) or nothing — "default" is just a folder name now', () => {
  assert.equal(configDirArg(['C:\\app\\Claude Usage.exe', '--claude-config-dir=D:\\Revaal\\claude-config\\'], 'C:\\', 'win32'), 'D:\\Revaal\\claude-config');
  assert.equal(configDirArg(['app', '--allow-file-access', '--claude-config-dir="cfg"'], '/home/ada', 'linux'), '/home/ada/cfg');
  assert.equal(configDirArg(['app', '--claude-config-dir=Default'], '/home/ada', 'linux'), '/home/ada/Default');
  assert.equal(configDirArg(['app', '--claude-config-dir='], '/', 'linux'), undefined);
  assert.equal(configDirArg(['app', '--mock'], '/', 'linux'), undefined);
  assert.equal(configDirArg(['app', '--claude-config-dir=/a', '--claude-config-dir=/b'], '/', 'linux'), '/b', 'the last one wins');
});

test('nextAccountFolder: ~/.claude-account-N, the first N that is neither on disk nor added', () => {
  assert.equal(nextAccountFolder('C:\\Users\\j', [], 'win32', () => false), 'C:\\Users\\j\\.claude-account-1');
  const onDisk = new Set(['C:\\Users\\j\\.claude-account-1']);
  assert.equal(
    nextAccountFolder('C:\\Users\\j', ['c:\\users\\J\\.claude-account-2'], 'win32', (d) => onDisk.has(d)),
    'C:\\Users\\j\\.claude-account-3',
    'on disk: 1; added (other case): 2',
  );
  assert.equal(nextAccountFolder('/home/j', [], 'linux', () => false), '/home/j/.claude-account-1');
});
