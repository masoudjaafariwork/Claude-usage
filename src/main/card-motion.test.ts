import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { CardMotion } from './card-motion';

function setup(t: TestContext, platform: NodeJS.Platform) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const state = {
    bounds: { x: -40, y: 80, width: 312, height: 110 },
    context: 'custom:card:window:source:destination', current: true, saves: 0, results: [] as boolean[],
  };
  const motion = new CardMotion(platform, {
    bounds: () => ({ ...state.bounds }), current: () => state.current,
    context: () => state.context, save: () => state.saves++, settle: (ok) => state.results.push(ok),
  });
  const tick = (ms = 400) => t.mock.timers.tick(ms);
  const move = (x: number) => {
    state.bounds.x = x;
    motion.move(true);
  };
  return { motion, state, move, tick };
}

test('Windows consumes one native gesture, ignores a click, a return to origin and duplicate completion', (t) => {
  const { motion, state, move, tick } = setup(t, 'win32');
  move(90);
  motion.moved();
  motion.willMove();
  motion.moved();
  motion.willMove();
  move(91);
  move(90);
  motion.moved();
  motion.willMove();
  move(120);
  tick(2000);
  assert(motion.active);
  motion.willMove();
  motion.revalidate();
  motion.moved();
  motion.moved();
  tick();
  assert.deepEqual(state.results, [false, false, true]);
  assert.equal(state.saves, 1);
});

for (const platform of ['darwin', 'linux'] as const) {
  test(`${platform} waits for quiet, ignoring moved aliases and repeated layout synchronization`, (t) => {
    const { motion, state, move, tick } = setup(t, platform);
    if (platform === 'darwin') motion.willMove();
    move(180);
    motion.moved();
    tick(399);
    motion.revalidate();
    assert(motion.active);
    move(300);
    tick(399);
    assert.deepEqual(state.results, []);
    tick(1);
    assert.deepEqual(state.results, [true]);
    motion.move(true);
    tick();
    assert.deepEqual(state.results, [true]);
  });
}

for (const platform of ['win32', 'darwin', 'linux'] as const) {
  test(`${platform} free fit, frame moves and delayed native notifications never initiate a drop`, (t) => {
    const { motion, state, move, tick } = setup(t, platform);
    for (const x of [40, 100, -500, 1400]) {
      const wanted = { ...state.bounds, x };
      motion.place(wanted, () => {
        move(x);
        state.bounds.height++;
        motion.moved();
      });
      motion.move(true);
      motion.moved();
      tick();
      assert(!motion.active);
    }
    assert.deepEqual(state.results, []);
  });
}

test('X11 accepts delayed placement acknowledgement and ignores movement away from the pointer', (t) => {
  const { motion, state, move, tick } = setup(t, 'linux');
  motion.place({ ...state.bounds, x: 333 }, () => {});
  move(333);
  tick();
  state.bounds.x = 500;
  motion.move(false);
  tick();
  assert.deepEqual(state.results, []);
});

test('a change of account, mode, frame identity, member, layout or eligibility invalidates even a round trip', (t) => {
  const { motion, state, move } = setup(t, 'win32');
  const original = state.context;
  for (const change of ['account', 'free', 'recreated', 'closed', 'columns', 'hidden', 'off-desktop']) {
    motion.willMove();
    move(state.bounds.x + 1);
    state.context = change;
    motion.revalidate();
    state.context = original;
    motion.willMove();
    assert(!motion.active);
    motion.moved();
  }
  assert.equal(state.results.length, 7);
  assert(!state.results.some(Boolean));
});

test('lock, hide or display recovery cancels a pending gesture without cancelling the next one', (t) => {
  const { motion, state, move, tick } = setup(t, 'linux');
  move(100);
  motion.cancel();
  move(200);
  tick();
  move(300);
  motion.place({ ...state.bounds, x: 90 }, () => move(90));
  tick();
  move(400);
  tick();
  assert.deepEqual(state.results, [false, false, true]);
});

test('replacement or shutdown discards pending timers and late callbacks from the old window', (t) => {
  const { motion, state, move, tick } = setup(t, 'darwin');
  motion.willMove();
  move(100);
  state.current = false;
  tick();
  motion.stop();
  state.current = true;
  motion.willMove();
  move(200);
  tick();
  assert.deepEqual(state.results, []);
  assert.equal(state.saves, 0);
});

test('X11 ignores intermediate acknowledgements of a rapid sequence of layout moves', (t) => {
  const { motion, state, move, tick } = setup(t, 'linux');
  for (const x of [100, 220, 310]) motion.place({ ...state.bounds, x }, () => {});
  for (const x of [100, 220, 310]) move(x);
  tick();
  assert.deepEqual(state.results, []);
  move(100);
  tick();
  assert.deepEqual(state.results, [true]);
});

test('shutdown flushes a completed position exactly once and never commits an unfinished drag', (t) => {
  const { motion, state, move, tick } = setup(t, 'win32');
  move(100);
  state.current = false;
  motion.stop(true);
  tick();
  assert.equal(state.saves, 1);
  assert.deepEqual(state.results, []);
});
