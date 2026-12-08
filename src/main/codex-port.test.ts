import assert from 'node:assert/strict';
import type { spawn as spawnType } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import { test } from 'node:test';
import {
  CODEX_LOGIN_PORT,
  DECLINED_EXIT,
  elevatedCommand,
  encodePowerShell,
  freePortRunResult,
  freePortScript,
  probePort,
  runFreePort,
  windowsPowerShell,
} from './codex-port';

test('probePort: a free port is free; one a program listens on is in use', async () => {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen({ port: 0, host: '127.0.0.1', exclusive: true }, resolve));
  const port = (server.address() as AddressInfo).port;
  assert.equal(await probePort(port), 'in-use');
  await new Promise<void>((resolve) => server.close(() => resolve()));
  assert.equal(await probePort(port), 'free');
});

test('freePortScript: winnat stopped only if it ran, 1455 added for IPv4 and IPv6, winnat started again', () => {
  const script = freePortScript();
  const lines = script.split('\n');
  assert.equal(lines[0], `$port = ${CODEX_LOGIN_PORT}`);
  const at = (needle: string) => lines.findIndex((l) => l.includes(needle));
  assert.ok(at('if ($running) { Stop-Service -Name winnat') < at('int ipv4 add excludedportrange protocol=tcp startport=$port numberofports=1 store=persistent'));
  assert.ok(at('int ipv4 add excludedportrange') < at('int ipv6 add excludedportrange'));
  assert.ok(at('int ipv6 add excludedportrange') < at('if ($running) { Start-Service -Name winnat'));
  assert.ok(script.includes(String.raw`$netsh = Join-Path $env:SystemRoot 'System32\netsh.exe'`));
  assert.doesNotMatch(script, /dynamicport|Restart-Computer|-Force/, 'nothing else in Windows changes');
  assert.throws(() => freePortScript(0));
  assert.throws(() => freePortScript(70000));
});

test('encodePowerShell: base64 of UTF-16LE, as -EncodedCommand wants', () => {
  assert.equal(encodePowerShell('exit 0'), Buffer.from('exit 0', 'utf16le').toString('base64'));
  assert.equal(Buffer.from(encodePowerShell(freePortScript()), 'base64').toString('utf16le'), freePortScript());
});

test('elevatedCommand: Windows’ own PowerShell asks for administrator rights and runs the encoded script; a refused prompt → 1223', () => {
  const { file, args } = elevatedCommand('C:\\Windows', 'exit 0');
  assert.equal(file, windowsPowerShell('C:\\Windows'));
  assert.match(file, /^C:\\Windows\\System32\\WindowsPowerShell\\v1\.0\\powershell\.exe$|^C:\\Windows\/System32\/WindowsPowerShell\/v1\.0\/powershell\.exe$/);
  assert.deepEqual(args.slice(0, 3), ['-NoProfile', '-NonInteractive', '-Command']);
  const outer = args[3]!;
  assert.match(outer, /Start-Process -FilePath '.+powershell\.exe' -Verb RunAs -WindowStyle Hidden -Wait -PassThru/);
  assert.ok(outer.includes(`'-EncodedCommand','${encodePowerShell('exit 0')}'`));
  assert.match(outer, /exit \$p\.ExitCode \} catch \{ exit 1223 \}$/);
});

test('freePortRunResult: exit codes of the elevated run', () => {
  assert.equal(freePortRunResult(0), 'done');
  assert.equal(freePortRunResult(3), 'not-added');
  assert.equal(freePortRunResult(DECLINED_EXIT), 'declined');
  assert.equal(freePortRunResult(1), 'failed');
  assert.equal(freePortRunResult(null), 'failed');
});

/** A spawn stand-in that records its call and exits with `code` (or never). */
function fakeSpawn(code: number | null | 'never' | 'error') {
  const calls: Array<{ file: string; args: readonly string[]; options: { shell?: boolean; windowsHide?: boolean } }> = [];
  let killed = false;
  const spawn = ((file: string, args: readonly string[], options: { shell?: boolean; windowsHide?: boolean }) => {
    calls.push({ file, args, options });
    const child = Object.assign(new EventEmitter(), { kill: () => (killed = true) });
    if (code === 'error') setImmediate(() => child.emit('error', new Error('ENOENT')));
    else if (code !== 'never') setImmediate(() => child.emit('exit', code));
    return child;
  }) as unknown as typeof spawnType;
  return { spawn, calls, killed: () => killed };
}

test('runFreePort: spawned directly (no shell, hidden); exit codes, a missing PowerShell and a timeout', async () => {
  const ok = fakeSpawn(0);
  assert.equal(await runFreePort('C:\\Windows', CODEX_LOGIN_PORT, ok.spawn), 'done');
  assert.equal(ok.calls.length, 1);
  assert.equal(ok.calls[0]!.options.shell, false);
  assert.equal(ok.calls[0]!.options.windowsHide, true);
  assert.equal(await runFreePort('C:\\Windows', CODEX_LOGIN_PORT, fakeSpawn(DECLINED_EXIT).spawn), 'declined');
  assert.equal(await runFreePort('C:\\Windows', CODEX_LOGIN_PORT, fakeSpawn('error').spawn), 'failed');
  const hung = fakeSpawn('never');
  assert.equal(await runFreePort('C:\\Windows', CODEX_LOGIN_PORT, hung.spawn, 30), 'timed-out');
  assert.equal(hung.killed(), true);
});
