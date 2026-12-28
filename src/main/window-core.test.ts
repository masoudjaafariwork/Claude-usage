import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freeBounds, freeSpot, placedBounds, popupBounds, releaseBounds, resizedBounds, type Rect } from './window-core';

test('a repeated 125% readback at Size 90% is stable and cannot mask a move or an external resize', () => {
  const wanted = { x: 23, y: 41, width: 281, height: 233 };
  const actual = { ...wanted, width: 282, height: 235 };
  const placement = { wanted, actual };
  assert.equal(placedBounds({ ...actual }, placement), wanted);
  for (const current of [{ ...actual, x: 24 }, { ...actual, width: 281 }, { ...actual, y: 42 }]) {
    assert.equal(placedBounds(current, placement), current);
  }
  for (const result of [{ ...actual, x: 25 }, { ...actual, height: 236 }, { ...actual, height: 232 }]) {
    assert.equal(placedBounds(result, { wanted, actual: result }), result);
  }
});

// A 1920 × 1032 work area (taskbar at the bottom) with the primary display's origin.
const area: Rect = { x: 0, y: 0, width: 1920, height: 1032 };

test('resizedBounds keeps the top-left corner in the top-left half', () => {
  assert.deepEqual(resizedBounds({ x: 100, y: 100, width: 312, height: 248 }, area, 312, 400, true), {
    x: 100,
    y: 100,
    width: 312,
    height: 400,
  });
});

test('resizedBounds keeps the nearest edges in the bottom-right half', () => {
  const current = { x: 1592, y: 700, width: 312, height: 248 };
  assert.deepEqual(resizedBounds(current, area, 336, 300, true), { x: 1568, y: 648, width: 336, height: 300 });
  // Without keepNearestEdge (first fit at a restored position) the top-left corner stays.
  assert.deepEqual(resizedBounds(current, area, 320, 200, false), { x: 1592, y: 700, width: 320, height: 200 });
});

test('resizedBounds pulls a growing window back onto its display', () => {
  // Top half, grows past the bottom: moved up just enough.
  assert.deepEqual(resizedBounds({ x: 100, y: 400, width: 312, height: 100 }, area, 312, 700, true), {
    x: 100,
    y: 332,
    width: 312,
    height: 700,
  });
  // No edge anchoring, would leave at the right and bottom.
  assert.deepEqual(resizedBounds({ x: 1700, y: 900, width: 200, height: 100 }, area, 312, 248, false), {
    x: 1608,
    y: 784,
    width: 312,
    height: 248,
  });
});

test('resizedBounds keeps the top-left part visible when the window is bigger than the display', () => {
  const small: Rect = { x: 0, y: 0, width: 800, height: 600 };
  assert.deepEqual(resizedBounds({ x: 300, y: 200, width: 312, height: 248 }, small, 900, 700, true), {
    x: 0,
    y: 0,
    width: 900,
    height: 700,
  });
});

test('resizedBounds leaves a window parked across two displays where it is (D44)', () => {
  // The owner's layout: a 1920 × 1080 display right of the primary, a portrait one further right
  // whose top is lower. Dropped across the boundary, mostly on the portrait display.
  const portrait: Rect = { x: 4992, y: 312, width: 1080, height: 1872 };
  const current = { x: 4937, y: 251, width: 344, height: 425 };
  assert.deepEqual(resizedBounds(current, portrait, 344, 426, true), { x: 4937, y: 251, width: 344, height: 426 });
  // Same across a left/right boundary with the tops aligned: it isn't pushed fully onto one side.
  const straddling = { x: 1800, y: 100, width: 312, height: 248 };
  assert.deepEqual(resizedBounds(straddling, area, 312, 250, true), { x: 1800, y: 100, width: 312, height: 250 });
});

test('resizedBounds never lets a window that already sticks out grow further out', () => {
  // 50 DIPs below the work area (on a display underneath); grows by 100 downwards → moves up 100,
  // so its bottom stays where it was.
  assert.deepEqual(resizedBounds({ x: 100, y: 834, width: 312, height: 248 }, area, 312, 348, false), {
    x: 100,
    y: 734,
    width: 312,
    height: 348,
  });
});

test('freeSpot: the top-right corner, else side by side to the left of the other windows', () => {
  const size = { width: 312, height: 400 };
  assert.deepEqual(freeSpot(area, size, []), { x: 1592, y: 16 });
  const first = { x: 1592, y: 16, width: 312, height: 420 };
  assert.deepEqual(freeSpot(area, size, [first]), { x: 1272, y: 16 }, 'left of it, 8 px apart');
  const second = { x: 1272, y: 16, width: 250, height: 60 }; // a compact pill
  assert.deepEqual(freeSpot(area, size, [first, second]), { x: 1272 - 8 - 312, y: 16 });
  // A window moved elsewhere doesn't block; one lower down the display neither.
  assert.deepEqual(freeSpot(area, size, [{ x: 200, y: 600, width: 312, height: 400 }]), { x: 1592, y: 16 });
  // Another display (work area not at the origin).
  const right: Rect = { x: 1920, y: 159, width: 1080, height: 1872 };
  assert.deepEqual(freeSpot(right, size, [{ x: 2672, y: 175, width: 312, height: 300 }]), { x: 2352, y: 175 });
  // The top row is full: back to the corner.
  const row = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 1592 - i * 320, y: 16, width: 312, height: 400 }));
  assert.deepEqual(freeSpot(area, size, row), { x: 1592, y: 16 });
});

test('menu removal only relocates a released card when its slot is covered and another spot is free', () => {
  const released = { x: 24, y: 44, width: 312, height: 259 };
  assert.equal(releaseBounds(area, released, []), released);
  assert.equal(releaseBounds(area, released, [area]), released);
  assert.deepEqual(releaseBounds(area, released, [released]), { ...released, x: 1592, y: 16 });
});

test('a late expanded size after ungrouping clears the next former pill', () => {
  const pill = { x: 24, y: 44, width: 288, height: 67 };
  const peer = { ...pill, y: 119 };
  assert.equal(releaseBounds(area, pill, [peer]), pill);
  const expanded = { ...pill, width: 312, height: 259 };
  assert.deepEqual(releaseBounds(area, expanded, [peer]), { ...expanded, x: 1592, y: 16 });
});

test('a removed card can fit below the shorter of two frames blocking the top row', () => {
  const display = { x: 0, y: 0, width: 1536, height: 816 };
  const card = { x: 24, y: 44, width: 312, height: 259 };
  const frames = [{ x: 16, y: 16, width: 624, height: 335 }, { x: 710, y: 16, width: 601, height: 104 }];
  assert.deepEqual(releaseBounds(display, card, frames), { ...card, x: 1208, y: 128 });
});

test('recovering a released card checks each new spot even when given its previous bounds', () => {
  const released = { x: 1200, y: 1200, width: 312, height: 300 };
  const frame = { x: 1580, y: 10, width: 328, height: 600 };
  assert.deepEqual(freeSpot(area, released, [frame]), { x: 1260, y: 16 });
});

test('popupBounds: below and right of the cursor, else above / left, inside the work area (the desktop picker)', () => {
  const area: Rect = { x: 0, y: 0, width: 1920, height: 1040 }; // taskbar at the bottom
  const size = { width: 400, height: 160 };
  assert.deepEqual(popupBounds({ x: 100, y: 100 }, size, area), { x: 100, y: 100, width: 400, height: 160 });
  assert.deepEqual(popupBounds({ x: 1800, y: 1060 }, size, area), { x: 1400, y: 880, width: 400, height: 160 }, 'from the tray: above and left');
  assert.deepEqual(popupBounds({ x: 1700, y: 950 }, size, area), { x: 1300, y: 790, width: 400, height: 160 });
  assert.deepEqual(popupBounds({ x: 50, y: 100 }, { width: 2000, height: 160 }, area), { x: 0, y: 100, width: 2000, height: 160 }, 'wider than the area: its left edge');
  const second: Rect = { x: -1280, y: 0, width: 1280, height: 1000 };
  assert.deepEqual(popupBounds({ x: -100, y: 990 }, size, second), { x: -500, y: 830, width: 400, height: 160 });
});

test('a reachable detached origin survives restart even when the provisional height fits and the final height straddles', () => {
  const area = { x: 0, y: 0, width: 1536, height: 816 };
  const initial = { x: 1175, y: 567, width: 312, height: 248 };
  const fitted = { width: 312, height: 255 };
  assert.deepEqual(freeBounds(initial, area, fitted, false), { ...initial, ...fitted });
  assert.equal(freeBounds(initial, area, fitted, true).y, 560);
});
