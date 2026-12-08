// The port of Codex's browser sign-in (D115). Codex's ChatGPT sign-in listens on localhost:1455 for
// the browser's return, and only there (OpenAI registered that redirect). On Windows the port can
// sit inside a range Hyper-V, WSL or Docker reserved (winnat; more likely when the dynamic port range
// starts low), and then nothing may listen on it ("os error 10013"). A port in an *administered*
// exclusion, though, stays usable by programs (seen 2026-12-08: binding 50000 inside the owner's
// administered range 50000–50059 worked, 1455 inside winnat's 1442–1541 didn't) — and Hyper-V never
// reserves it again. So the fix is to stop winnat (its ranges go), add 1455 alone as an administered
// exclusion (IPv4 and IPv6), and start winnat again (it reserves its ranges around 1455): no
// restart, nothing else in Windows changes. It needs administrator rights, so it runs elevated
// (UAC) and only on the user's click. Pure module (Node only, no Electron).
import { spawn as nodeSpawn } from 'node:child_process';
import { createServer } from 'node:net';
import { join } from 'node:path';

/** The only port Codex's browser sign-in listens on. */
export const CODEX_LOGIN_PORT = 1455;

/** Longest the elevated run may take, including the time the user takes to answer Windows' prompt. */
export const FREE_PORT_TIMEOUT_MS = 5 * 60_000;

/** What listening on a port says: usable, reserved by Windows (EACCES), taken by a program, or anything else. */
export type PortState = 'free' | 'reserved' | 'in-use' | 'error';

/** Can a program listen on this port right now? Listens for an instant and closes again. */
export function probePort(port: number, host = '127.0.0.1'): Promise<PortState> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once('error', (err: NodeJS.ErrnoException) => {
      resolve(err.code === 'EACCES' ? 'reserved' : err.code === 'EADDRINUSE' ? 'in-use' : 'error');
    });
    server.listen({ port, host, exclusive: true }, () => server.close(() => resolve('free')));
  });
}

/**
 * The script the elevated PowerShell runs: winnat stopped (only if it ran), the port added as an
 * administered exclusion for IPv4 and IPv6, winnat started again. Exit 0 = the IPv4 exclusion was
 * added; 3 = it wasn't (e.g. another range still holds the port, or it is already administered).
 * The caller checks the port itself afterwards either way.
 */
export function freePortScript(port: number = CODEX_LOGIN_PORT): string {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`not a port: ${port}`);
  return [
    `$port = ${port}`,
    `$netsh = Join-Path $env:SystemRoot 'System32\\netsh.exe'`,
    `$svc = Get-Service -Name winnat -ErrorAction SilentlyContinue`,
    `$running = ($null -ne $svc) -and ($svc.Status -eq 'Running')`,
    `if ($running) { Stop-Service -Name winnat -ErrorAction SilentlyContinue }`,
    `& $netsh int ipv4 add excludedportrange protocol=tcp startport=$port numberofports=1 store=persistent | Out-Null`,
    `$v4 = $LASTEXITCODE`,
    `& $netsh int ipv6 add excludedportrange protocol=tcp startport=$port numberofports=1 store=persistent | Out-Null`,
    `if ($running) { Start-Service -Name winnat -ErrorAction SilentlyContinue }`,
    `if ($v4 -ne 0) { exit 3 }`,
    `exit 0`,
  ].join('\n');
}

/** PowerShell's -EncodedCommand: the script as base64 of UTF-16LE (no file another program could swap). */
export function encodePowerShell(script: string): string {
  return Buffer.from(script, 'utf16le').toString('base64');
}

/** Windows' own PowerShell, by its full path (never one found on PATH). */
export function windowsPowerShell(systemRoot: string): string {
  return join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
}

/** Windows' "cancelled by the user" (ERROR_CANCELLED): the user said no to the administrator prompt. */
export const DECLINED_EXIT = 1223;

/**
 * The command that asks Windows for administrator rights (the UAC prompt) and runs `script` with them,
 * hidden, waiting for it: an ordinary PowerShell starts the elevated one with `Start-Process -Verb
 * RunAs` and exits with its exit code, or with DECLINED_EXIT when the prompt was refused.
 */
export function elevatedCommand(systemRoot: string, script: string): { file: string; args: string[] } {
  const ps = windowsPowerShell(systemRoot);
  const inner = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encodePowerShell(script)]
    .map((a) => `'${a}'`)
    .join(',');
  const outer = `try { $p = Start-Process -FilePath '${ps.replace(/'/g, "''")}' -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList ${inner}; exit $p.ExitCode } catch { exit ${DECLINED_EXIT} }`;
  return { file: ps, args: ['-NoProfile', '-NonInteractive', '-Command', outer] };
}

/** How the elevated run ended. */
export type FreePortRun = 'done' | 'not-added' | 'declined' | 'failed' | 'timed-out';

/** Maps the elevated run's exit code. */
export function freePortRunResult(code: number | null): FreePortRun {
  if (code === 0) return 'done';
  if (code === 3) return 'not-added';
  if (code === DECLINED_EXIT) return 'declined';
  return 'failed';
}

/**
 * Runs freePortScript elevated (Windows asks the user first) and resolves how it ended. Never
 * rejects. Only on the user's click; the caller checks the port again afterwards.
 */
export function runFreePort(
  systemRoot: string,
  port: number = CODEX_LOGIN_PORT,
  spawn: typeof nodeSpawn = nodeSpawn,
  timeoutMs = FREE_PORT_TIMEOUT_MS,
): Promise<FreePortRun> {
  return new Promise((resolve) => {
    const { file, args } = elevatedCommand(systemRoot, freePortScript(port));
    let settled = false;
    const done = (result: FreePortRun) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const child = spawn(file, args, { windowsHide: true, shell: false, stdio: 'ignore' });
    const timer = setTimeout(() => {
      child.kill();
      done('timed-out');
    }, timeoutMs);
    child.once('error', () => done('failed'));
    child.once('exit', (code) => done(freePortRunResult(code)));
  });
}
