import assert from 'node:assert/strict';
import type { spawn as spawnType } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import realAccount from './fixtures/codex-account-2026-11.json';
import realLimits from './fixtures/codex-rate-limits-2026-11.json';
import { CodexRpcError, RATE_LIMITS_PARAMS, codexEnv, isChatgptAccount, isLoginServerError, readCodexUsage, startCodexLogin } from './codex-app-server';

/**
 * A fake `codex app-server`: reads the client's lines, answers through `handler`, and records every
 * message and spawn call. Ends ("exits") when its stdin is closed — as the real one does.
 */
function fakeCodex(handler: (message: { id?: number; method?: string; params?: unknown }, send: (m: unknown) => void) => void) {
  const received: Array<{ id?: number; method?: string; params?: unknown }> = [];
  const spawns: Array<{ bin: string; args: readonly string[]; options: { env?: NodeJS.ProcessEnv; cwd?: string; shell?: boolean } }> = [];
  let child: (EventEmitter & { stdin: PassThrough; stdout: PassThrough; stderr: PassThrough; pid: undefined; exitCode: number | null; signalCode: null }) | null = null;
  const spawn = ((bin: string, args: readonly string[], options: { env?: NodeJS.ProcessEnv; cwd?: string; shell?: boolean }) => {
    spawns.push({ bin, args, options });
    // No pid: a timeout's tree kill then has nothing to end (a made-up number could be a real process).
    const c = Object.assign(new EventEmitter(), { stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(), pid: undefined, exitCode: null as number | null, signalCode: null });
    child = c;
    const send = (m: unknown) => c.stdout.write(`${JSON.stringify(m)}\n`);
    let buffer = '';
    c.stdin.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        const message = JSON.parse(line) as { id?: number; method?: string; params?: unknown };
        received.push(message);
        handler(message, send);
      }
    });
    c.stdin.on('finish', () => {
      c.exitCode = 0;
      setImmediate(() => c.emit('exit', 0));
    });
    return c;
  }) as unknown as typeof spawnType;
  return { spawn, received, spawns, child: () => child };
}

const answers = (account: unknown, limits: unknown) => (m: { id?: number; method?: string }, send: (x: unknown) => void) => {
  if (m.method === 'initialize') send({ id: m.id, result: { userAgent: 'claude_usage/0.171.0-alpha.13.2 (Windows 10.0.22631; x86_64) unknown', codexHome: 'C:\\x', platformFamily: 'windows', platformOs: 'windows' } });
  else if (m.method === 'account/read') {
    send({ method: 'account/updated', params: { authMode: 'chatgpt', planType: 'plus' } }); // notifications are ignored
    send({ id: m.id, result: account });
  } else if (m.method === 'account/rateLimits/read') send({ id: m.id, result: limits });
};

test('readCodexUsage: handshake, account, limits (background-poll flag), then Codex is closed', async () => {
  const fake = fakeCodex(answers(realAccount, realLimits));
  const read = await readCodexUsage('C:\\codex\\codex.exe', '1.7.0', { env: { CODEX_HOME: 'D:\\c' }, cwd: 'C:\\runs', spawn: fake.spawn, platform: 'win32' });
  assert.deepEqual(read, { account: realAccount, limits: realLimits, version: '0.171.0-alpha.13.2' });
  assert.deepEqual(fake.spawns.map((s) => [s.bin, s.args, s.options.cwd, s.options.shell, s.options.env?.CODEX_HOME]), [
    ['C:\\codex\\codex.exe', ['app-server'], 'C:\\runs', false, 'D:\\c'],
  ]);
  assert.deepEqual(
    fake.received.map((m) => m.method),
    ['initialize', 'initialized', 'account/read', 'account/rateLimits/read'],
  );
  assert.deepEqual((fake.received[0]!.params as { clientInfo: unknown }).clientInfo, { name: 'claude_usage', title: 'Claude Usage', version: '1.7.0' });
  assert.deepEqual(fake.received[3]!.params, RATE_LIMITS_PARAMS);
  assert.equal(fake.received[1]!.id, undefined, '`initialized` is a notification');
  await new Promise((r) => setImmediate(r));
  assert.equal(fake.child()!.stdin.writableEnded, true, 'stdin closed: Codex ends by itself');
});

test('readCodexUsage: no ChatGPT sign-in → no limits request at all', async () => {
  const fake = fakeCodex(answers({ account: null, requiresOpenaiAuth: true }, realLimits));
  const read = await readCodexUsage('codex', '1.7.0', { env: {}, cwd: '.', spawn: fake.spawn, platform: 'linux' });
  assert.equal(read.limits, null);
  assert.ok(!fake.received.some((m) => m.method === 'account/rateLimits/read'));
});

test('readCodexUsage: a JSON-RPC error answer rejects with Codex’s message and code', async () => {
  const fake = fakeCodex((m, send) => {
    if (m.method === 'initialize') send({ id: m.id, result: {} });
    else if (m.id !== undefined) send({ id: m.id, error: { code: -32601, message: 'Method not found' } });
  });
  await assert.rejects(readCodexUsage('codex', '1.7.0', { env: {}, cwd: '.', spawn: fake.spawn, platform: 'linux' }), (err: unknown) => {
    assert.ok(err instanceof CodexRpcError);
    assert.equal(err.code, -32601);
    return true;
  });
});

test('readCodexUsage: a Codex that never answers is ended after the timeout', async () => {
  const fake = fakeCodex(() => {});
  await assert.rejects(readCodexUsage('codex', '1.7.0', { env: {}, cwd: '.', spawn: fake.spawn, platform: 'linux' }, 50), /didn't answer within/);
});

test('readCodexUsage: a server request (never expected) is refused, not left hanging', async () => {
  const fake = fakeCodex((m, send) => {
    if (m.method === 'initialize') {
      send({ id: 99, method: 'item/commandExecution/requestApproval', params: {} });
      send({ id: m.id, result: {} });
    } else if (m.method === 'account/read') send({ id: m.id, result: { account: null } });
  });
  await readCodexUsage('codex', '1.7.0', { env: {}, cwd: '.', spawn: fake.spawn, platform: 'linux' });
  const reply = fake.received.find((m) => m.id === 99) as { error?: { code: number } } | undefined;
  assert.equal(reply?.error?.code, -32601);
});

test('startCodexLogin: Codex’s ChatGPT page, then its completion notification', async () => {
  const fake = fakeCodex((m, send) => {
    if (m.method === 'initialize') send({ id: m.id, result: {} });
    else if (m.method === 'account/login/start') {
      send({ id: m.id, result: { type: 'chatgpt', loginId: 'L1', authUrl: 'https://auth.openai.com/oauth/authorize?x=1' } });
      setTimeout(() => send({ method: 'account/login/completed', params: { loginId: 'L1', success: true, error: null } }), 10);
    }
  });
  const login = await startCodexLogin('codex', '1.7.0', { env: {}, cwd: '.', spawn: fake.spawn, platform: 'linux' });
  assert.equal(login.authUrl, 'https://auth.openai.com/oauth/authorize?x=1');
  assert.deepEqual(await login.done, { success: true, error: null });
  assert.deepEqual(fake.received.find((m) => m.method === 'account/login/start')?.params, { type: 'chatgpt' });
});

test('startCodexLogin: cancel asks Codex to cancel and settles as not signed in; no https page → rejected', async () => {
  const fake = fakeCodex((m, send) => {
    if (m.method === 'initialize') send({ id: m.id, result: {} });
    else if (m.method === 'account/login/start') send({ id: m.id, result: { type: 'chatgpt', loginId: 'L2', authUrl: 'https://auth.openai.com/x' } });
    else if (m.method === 'account/login/cancel') send({ id: m.id, result: {} });
  });
  const login = await startCodexLogin('codex', '1.7.0', { env: {}, cwd: '.', spawn: fake.spawn, platform: 'linux' });
  login.cancel();
  assert.deepEqual(await login.done, { success: false, error: 'cancelled' });
  await new Promise((r) => setTimeout(r, 20)); // the fake reads its stdin asynchronously
  assert.deepEqual(fake.received.find((m) => m.method === 'account/login/cancel')?.params, { loginId: 'L2' });

  const bad = fakeCodex((m, send) => {
    if (m.method === 'initialize') send({ id: m.id, result: {} });
    else if (m.method === 'account/login/start') send({ id: m.id, result: { type: 'chatgpt', loginId: 'L3', authUrl: 'javascript:alert(1)' } });
  });
  await assert.rejects(startCodexLogin('codex', '1.7.0', { env: {}, cwd: '.', spawn: bad.spawn, platform: 'linux' }), /no sign-in page/);
});

/** Codex 0.174's answer when Windows has reserved the ports around 1455 (seen 2026-12-08). */
const PORT_FORBIDDEN = 'failed to start login server: An attempt was made to access a socket in a way forbidden by its access permissions. (os error 10013)';

test('startCodexLogin: the browser sign-in can’t open its port → Codex’s sign-in with a one-time code (D113)', async () => {
  const fake = fakeCodex((m, send) => {
    const type = (m.params as { type?: string } | undefined)?.type;
    if (m.method === 'initialize') send({ id: m.id, result: {} });
    else if (m.method === 'account/login/start' && type === 'chatgpt') send({ id: m.id, error: { code: -32603, message: PORT_FORBIDDEN } });
    else if (m.method === 'account/login/start' && type === 'chatgptDeviceCode') {
      send({ id: m.id, result: { type: 'chatgptDeviceCode', loginId: 'D1', verificationUrl: 'https://auth.openai.com/codex/device', userCode: 'ABCD-EFGHJ' } });
      setTimeout(() => send({ method: 'account/login/completed', params: { loginId: 'D1', success: true, error: null } }), 10);
    }
  });
  const login = await startCodexLogin('codex', '1.7.0', { env: {}, cwd: '.', spawn: fake.spawn, platform: 'win32' });
  assert.equal(login.authUrl, 'https://auth.openai.com/codex/device');
  assert.equal(login.userCode, 'ABCD-EFGHJ');
  assert.equal(login.browserFailed, PORT_FORBIDDEN);
  assert.deepEqual(await login.done, { success: true, error: null });
  assert.deepEqual(
    fake.received.filter((m) => m.method === 'account/login/start').map((m) => m.params),
    [{ type: 'chatgpt' }, { type: 'chatgptDeviceCode' }],
  );
});

test('startCodexLogin: the usual browser sign-in has no code; other errors don’t switch to the code', async () => {
  const fake = fakeCodex((m, send) => {
    if (m.method === 'initialize') send({ id: m.id, result: {} });
    else if (m.method === 'account/login/start') send({ id: m.id, result: { type: 'chatgpt', loginId: 'L4', authUrl: 'https://auth.openai.com/oauth/authorize' } });
  });
  const login = await startCodexLogin('codex', '1.7.0', { env: {}, cwd: '.', spawn: fake.spawn, platform: 'linux' });
  assert.equal(login.userCode, null);
  assert.equal(login.browserFailed, null);
  login.cancel();
  await login.done;

  const other = fakeCodex((m, send) => {
    if (m.method === 'initialize') send({ id: m.id, result: {} });
    else if (m.method === 'account/login/start') send({ id: m.id, error: { code: -32600, message: 'ChatGPT login is disabled by your administrator' } });
  });
  await assert.rejects(startCodexLogin('codex', '1.7.0', { env: {}, cwd: '.', spawn: other.spawn, platform: 'linux' }), /disabled by your administrator/);
  assert.equal(other.received.filter((m) => m.method === 'account/login/start').length, 1);
});

test('startCodexLogin: port refused and no sign-in with a code (older Codex) → rejected with the port’s cause, after Codex has ended', async () => {
  const fake = fakeCodex((m, send) => {
    if (m.method === 'initialize') send({ id: m.id, result: {} });
    else if (m.method === 'account/login/start') {
      const type = (m.params as { type?: string }).type;
      send({ id: m.id, error: type === 'chatgpt' ? { code: -32603, message: PORT_FORBIDDEN } : { code: -32602, message: 'unknown variant `chatgptDeviceCode`' } });
    }
  });
  await assert.rejects(startCodexLogin('codex', '1.7.0', { env: {}, cwd: '.', spawn: fake.spawn, platform: 'win32' }), (err: unknown) => {
    assert.ok(isLoginServerError(err));
    assert.match((err as Error).message, /os error 10013.*unknown variant/);
    return true;
  });
  assert.equal(fake.child()!.exitCode, 0, 'Codex has ended before the rejection (its folder can be removed)');
});

test('startCodexLogin: a cancelled sign-in settles only after Codex has ended', async () => {
  const fake = fakeCodex((m, send) => {
    if (m.method === 'initialize') send({ id: m.id, result: {} });
    else if (m.method === 'account/login/start') send({ id: m.id, result: { type: 'chatgpt', loginId: 'L5', authUrl: 'https://auth.openai.com/x' } });
  });
  const login = await startCodexLogin('codex', '1.7.0', { env: {}, cwd: '.', spawn: fake.spawn, platform: 'linux' });
  login.cancel();
  await login.done;
  assert.equal(fake.child()!.exitCode, 0);
});

test('isLoginServerError: a port Codex’s browser sign-in can’t listen on, on every OS — nothing else', () => {
  for (const message of [
    PORT_FORBIDDEN,
    'failed to start login server: Only one usage of each socket address (protocol/network address/port) is normally permitted. (os error 10048)',
    'failed to start login server: Address already in use (os error 48)',
    'Address already in use (os error 98)',
  ]) {
    assert.equal(isLoginServerError(new CodexRpcError(message)), true, message);
  }
  for (const message of ['Method not found', 'error sending request for url (https://auth.openai.com/oauth/token)', 'Codex ended (exit code 1)']) {
    assert.equal(isLoginServerError(new CodexRpcError(message)), false, message);
  }
});

test('codexEnv: always the account’s CODEX_HOME (never an inherited one); API keys never reach the hidden Codex', () => {
  const env = codexEnv({ PATH: 'x', OPENAI_API_KEY: 'sk-test', CODEX_API_KEY: 'k', CODEX_HOME: 'C:\\inherited' }, 'D:\\codex-work');
  assert.deepEqual(env, { PATH: 'x', CODEX_HOME: 'D:\\codex-work' });
  assert.equal(isChatgptAccount(realAccount), true);
  assert.equal(isChatgptAccount({ account: { type: 'apiKey' } }), false);
  assert.equal(isChatgptAccount(null), false);
});
