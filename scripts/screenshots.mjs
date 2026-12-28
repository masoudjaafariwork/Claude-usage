// Builds the app, then renders every mock scenario (expanded + compact) to PNG files, plus a few
// variants (light theme, 150 % size) when no scenarios are named, and the tray card (D108) of the
// scenarios in TRAY_CARD (of every named one).
// Usage: npm run screenshot -- [outDir] [scenario ...]
// Default outDir: ./screenshots (git-ignored). Use it to review UI changes without clicking around.
// `--readme` (npm run screenshot:readme) instead re-renders the README images in docs/images.
import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ALL = [
  'normal',
  'warning',
  'critical',
  'expired',
  'no-credentials',
  'rate-limited',
  'offline',
  'loading',
  'via-desktop',
  'desktop-unavailable',
  'forecast',
  'locked',
  'other-account',
  'update-ready',
  'several-accounts',
  'custom-groups',
  'first-run',
  'renewing',
  'renew-offline',
  'sign-in-again',
  'leftover-sign-in',
];

/** Extra renders: file-name suffix → scenario + flags. */
const VARIANTS = [
  { name: 'forecast-light', scenario: 'forecast', flags: ['--theme=light'] },
  { name: 'critical-light', scenario: 'critical', flags: ['--theme=light'] },
  { name: 'expired-light', scenario: 'expired', flags: ['--theme=light'] },
  { name: 'first-run-light', scenario: 'first-run', flags: ['--theme=light'] },
  { name: 'normal-150', scenario: 'normal', flags: ['--scale=1.5'] },
  { name: 'forecast-90', scenario: 'forecast', flags: ['--scale=0.9'] },
  // One picture per frame, then one per free window. Ordinary mocks group only with --group.
  { name: 'custom-groups-light', scenario: 'custom-groups', flags: ['--theme=light'] },
  ...['custom-grid', 'custom-grid-3', 'custom-grid-four', 'custom-grid-single'].map((scenario) => ({
    name: scenario, scenario, flags: ['--theme=dark'], single: 'mixed',
  })),
  ...['custom-drag', 'custom-drag-transfer', 'custom-drag-joined', 'custom-drag-detached'].map((scenario) => ({
    name: scenario, scenario, flags: ['--theme=dark'], single: 'mixed',
  })),
  ...['custom-controls', 'custom-folded'].flatMap((scenario) => [
    { name: scenario, scenario, flags: ['--theme=dark'], single: 'mixed' },
    { name: scenario + '-light', scenario, flags: ['--theme=light', '--scale=1.15'], single: 'mixed' },
  ]),
  { name: 'custom-drag-light', scenario: 'custom-drag', flags: ['--theme=light'], single: 'mixed' },
  { name: 'custom-grid-light', scenario: 'custom-grid', flags: ['--theme=light'], single: 'mixed' },
  ...['create', 'rename', 'invalid', 'single'].map((shot) => ({
    name: `group-${shot}`, scenario: 'custom-groups', flags: [`--group-shot=${shot}`, '--theme=dark'], single: 'compact',
  })),
  { name: 'group-rename-light', scenario: 'custom-groups', flags: ['--group-shot=rename', '--theme=light'], single: 'compact' },
  { name: 'group-stacked', scenario: 'several-accounts', flags: ['--group=vertical'] },
  { name: 'group-side-by-side', scenario: 'several-accounts', flags: ['--group=horizontal'] },
  { name: 'group-light', scenario: 'several-accounts', flags: ['--group=vertical', '--theme=light'] },
];

/** Scenarios whose tray card is rendered too (<name>-tray.png) when no scenarios are named. */
const TRAY_CARD = new Set(['normal', 'critical', 'expired', 'renewing', 'first-run', 'update-ready', 'several-accounts', 'claude-and-chatgpt', 'forecast-light']);
/** Scenarios rendered only as their tray card when no scenarios are named (six windows: the list scrolls). */
const TRAY_ONLY = ['many-accounts'];

/**
 * The images README.md shows (`--readme`). Re-render them whenever a change alters what they show
 * (CLAUDE.md → Finish); rename or add one here and in README.md together. README.md sizes them at
 * the overlay's CSS width (PNG width ÷ display scale, e.g. 390 px at 125 % → width="312").
 */
const README_IMAGES = [
  { file: 'overlay-expanded.png', scenario: 'forecast', view: 'expanded', flags: [] },
  { file: 'overlay-stale.png', scenario: 'expired', view: 'expanded', flags: [] },
  { file: 'overlay-compact.png', scenario: 'normal', view: 'compact', flags: [] },
  { file: 'overlay-chatgpt.png', scenario: 'chatgpt', view: 'expanded', flags: [] },
  { file: 'tray-card.png', scenario: 'claude-and-chatgpt', view: 'tray', flags: [] },
  { file: 'group-controls.png', scenario: 'custom-controls', view: 'mixed', flags: ['--group-shot=work', '--theme=dark', '--force-device-scale-factor=2'] },
  { file: 'group-collapsed.png', scenario: 'custom-controls', view: 'mixed', flags: ['--group-shot=personal', '--theme=light', '--force-device-scale-factor=2'] },
  { file: 'overlay-work.png', scenario: 'custom-groups', view: 'expanded', flags: ['--group-shot=work', '--theme=dark', '--force-device-scale-factor=2'] },
  { file: 'overlay-grid.png', scenario: 'custom-grid', view: 'mixed', flags: ['--theme=dark', '--force-device-scale-factor=2'] },
  { file: 'group-editor.png', scenario: 'custom-groups', view: 'expanded', flags: ['--group-shot=rename', '--theme=light', '--force-device-scale-factor=2'] },
  { file: 'overlay-group.png', scenario: 'several-accounts', view: 'compact', flags: ['--group=vertical'] },
];

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
let outDir;
let shots;
if (args[0] === '--readme') {
  outDir = join(root, 'docs/images');
  shots = README_IMAGES.map((shot) => ({ ...shot, label: shot.file, file: join(outDir, shot.file) }));
} else {
  const [outArg, ...scenarioArgs] = args;
  outDir = resolve(outArg ?? join(root, 'screenshots'));
  const named = scenarioArgs.length > 0;
  const runs = (named ? scenarioArgs : [...ALL, 'claude-and-chatgpt']).map((scenario) =>
    VARIANTS.find((variant) => variant.name === scenario) ?? { name: scenario, scenario, flags: [] },
  );
  if (!named) runs.push(...VARIANTS);
  if (!named) runs.push(...TRAY_ONLY.map((scenario) => ({ name: scenario, scenario, flags: [], trayOnly: true })));
  shots = runs.flatMap(({ name, scenario, flags, trayOnly, single }) =>
    (single ? [single] : trayOnly ? ['tray'] : ['expanded', 'compact', ...(named || TRAY_CARD.has(name) ? ['tray'] : [])]).map((view) => ({
      scenario,
      view,
      flags,
      label: `${name}/${view}`,
      file: join(outDir, single ? `${name}.png` : `${name}-${view}.png`),
    })),
  );
}

const build = spawnSync(process.execPath, [join(root, 'scripts/build.mjs')], { stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);

mkdirSync(outDir, { recursive: true });
const electronPath = createRequire(import.meta.url)('electron');
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

/** Modification time of `file`, or 0 when it doesn't exist. */
const mtime = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;

for (const { scenario, view, flags, label, file } of shots) {
  const multiple = view !== 'tray' && !flags.some((f) => f.startsWith('--group-shot=')) &&
    (scenario === 'custom-groups' || scenario === 'custom-grid-four' || scenario.startsWith('custom-drag'));
  const pair = (scenario === 'custom-controls' || scenario === 'custom-folded') && !flags.some((f) => f.startsWith('--group-shot='));
  const count = pair ? 2 : multiple ? (scenario === 'custom-drag-joined' ? 2 : 3) : 1;
  const files = Array.from({ length: count }, (_, i) => i ? file.replace(/\.png$/, `-${i + 1}.png`) : file);
  const before = files.map(mtime);
  const viewFlag = view === 'tray' ? '--tray-card' : `--${view}`;
  const viewArgs = view === 'mixed' ? [] : [viewFlag];
  const run = spawnSync(electronPath, [root, `--mock=${scenario}`, ...viewArgs, ...flags, `--screenshot=${file}`], {
    stdio: 'inherit',
    env,
    timeout: 30_000,
  });
  if (run.status !== 0) {
    console.error(`✗ ${label} failed (exit ${run.status})`);
    process.exitCode = 1;
  } else if (files.some((target, i) => mtime(target) === before[i])) {
    // Mock runs share one userData folder and so one single-instance lock: a second one quits at once.
    console.error(`✗ ${label}: missing or stale image (is another mock or screenshot run open?)`);
    process.exitCode = 1;
  }
}
console.log(`Screenshots in ${outDir}`);
