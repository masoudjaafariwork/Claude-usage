// Draws the app icon — a dark rounded square with two progress rings (mint session ring, coral brand
// ring) — straight into PNG buffers, at any size, without shipping image assets: the tray icon at
// its exact pixel sizes (16, 20, 24, 32 …, D108), and build/icon.png through scripts/make-icon.mjs.
// Also the coral "update ready" dot (D56). Pure module (zlib only).
import { deflateSync } from 'node:zlib';

export type Rgb = readonly [number, number, number];

/** Claude coral, as --brand in renderer/styles.css: the "update ready" dot. */
export const BRAND_RGB: Rgb = [217, 119, 87];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** Encodes straight (non-premultiplied) RGBA pixels as a PNG. */
export function encodePng(width: number, height: number, rgba: Uint8Array): Buffer {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // color type: RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- The app icon --------------------------------------------------------------------------------
// Colours — the same palette as renderer/styles.css (--card-*, --ok*, --brand*).
const BG_TOP: Rgb = [52, 48, 45];
const BG_BOTTOM: Rgb = [22, 21, 21];
const BRAND_HI: Rgb = [240, 164, 136];
const OK: Rgb = [69, 209, 158];
const OK_HI: Rgb = [139, 240, 200];
const WHITE: Rgb = [255, 255, 255];

// Geometry in units of the icon size (0–1), centred at 0.5 / 0.5.
const RECT_INSET = 0.05;
const RECT_RADIUS = 0.2;
interface IconRing {
  mid: number;
  width: number;
  sweep: number;
  from: Rgb;
  to: Rgb;
  trackAlpha: number;
}
const RINGS: readonly IconRing[] = [
  { mid: 0.285, width: 0.105, sweep: 0.72, from: OK, to: OK_HI, trackAlpha: 0.1 },
  { mid: 0.16, width: 0.085, sweep: 0.45, from: BRAND_RGB, to: BRAND_HI, trackAlpha: 0.08 },
];

const mix = (a: readonly number[], b: readonly number[], t: number): number[] => a.map((v, i) => v + (b[i]! - v) * t);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Signed distance to the rounded square (negative inside). */
function rectDistance(x: number, y: number): number {
  const half = 0.5 - RECT_INSET;
  const qx = Math.abs(x - 0.5) - (half - RECT_RADIUS);
  const qy = Math.abs(y - 0.5) - (half - RECT_RADIUS);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - RECT_RADIUS;
}

/** Position along an arc with round caps: 0–1 inside the arc, null outside. Clockwise from 12 o'clock. */
function arcPosition(x: number, y: number, { mid, width, sweep }: IconRing): number | null {
  const dx = x - 0.5;
  const dy = y - 0.5;
  const r = Math.hypot(dx, dy);
  const halfWidth = width / 2;
  let angle = Math.atan2(dx, -dy);
  if (angle < 0) angle += Math.PI * 2;
  const end = sweep * Math.PI * 2;
  if (Math.abs(r - mid) <= halfWidth && angle <= end) return angle / end;
  if (Math.hypot(dx, dy + mid) <= halfWidth) return 0;
  if (Math.hypot(dx - mid * Math.sin(end), dy + mid * Math.cos(end)) <= halfWidth) return 1;
  return null;
}

/** Straight RGB of one sample point (0–1 coordinates), or null when outside the icon. */
function iconSample(x: number, y: number): number[] | null {
  const d = rectDistance(x, y);
  if (d > 0) return null;

  let rgb = mix(BG_TOP, BG_BOTTOM, clamp01((y - RECT_INSET) / (1 - 2 * RECT_INSET)));
  // Soft brand glow in the top-left corner, like the overlay card.
  const glow = clamp01(1 - Math.hypot(x - 0.22, y - 0.18) / 0.62);
  rgb = mix(rgb, BRAND_RGB, 0.3 * glow * glow);
  // Faint glass edge.
  if (d > -0.008) rgb = mix(rgb, WHITE, 0.09);

  for (const ring of RINGS) {
    const dx = x - 0.5;
    const dy = y - 0.5;
    if (Math.abs(Math.hypot(dx, dy) - ring.mid) <= ring.width / 2) rgb = mix(rgb, WHITE, ring.trackAlpha);
    const t = arcPosition(x, y, ring);
    if (t !== null) rgb = mix(ring.from, ring.to, t);
  }
  return rgb;
}

/** The app icon as RGBA pixels, `px` × `px`, anti-aliased (4 × 4 samples per pixel). */
export function renderAppIcon(px: number): Uint8Array {
  const out = new Uint8Array(px * px * 4);
  const n = 4; // supersampling per axis
  for (let y = 0; y < px; y++) {
    for (let x = 0; x < px; x++) {
      const acc = [0, 0, 0];
      let covered = 0;
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const rgb = iconSample((x + (sx + 0.5) / n) / px, (y + (sy + 0.5) / n) / px);
          if (!rgb) continue;
          covered++;
          for (let c = 0; c < 3; c++) acc[c]! += rgb[c]!;
        }
      }
      if (covered === 0) continue;
      const i = (y * px + x) * 4;
      for (let c = 0; c < 3; c++) out[i + c] = Math.round(acc[c]! / covered);
      out[i + 3] = Math.round((covered / (n * n)) * 255);
    }
  }
  return out;
}

export function appIconPng(px: number): Buffer {
  return encodePng(px, px, renderAppIcon(px));
}

// ---- Dots ----------------------------------------------------------------------------------------

/**
 * Paints an anti-aliased filled circle over `out` (RGBA, `size` × `size`), source-over. `ring`
 * (optional) paints a transparent gap of that width around it first, so the dot stands apart
 * from whatever is under it.
 */
function paintDot(out: Uint8Array, size: number, cx: number, cy: number, radius: number, rgb: Rgb, ring = 0): void {
  const samples = 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let inDot = 0;
      let inGap = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const r = Math.hypot(x + (sx + 0.5) / samples - cx, y + (sy + 0.5) / samples - cy);
          if (r <= radius) inDot++;
          else if (r <= radius + ring) inGap++;
        }
      }
      if (inDot === 0 && inGap === 0) continue;
      const n = samples * samples;
      const i = (y * size + x) * 4;
      // The gap erases what is under it; the dot is painted over the rest.
      const keep = 1 - (inDot + inGap) / n;
      const under = (out[i + 3]! / 255) * keep;
      const dot = inDot / n;
      const alpha = dot + under;
      if (alpha === 0) {
        out.fill(0, i, i + 4);
        continue;
      }
      for (let c = 0; c < 3; c++) out[i + c] = Math.round((rgb[c]! * dot + out[i + c]! * under) / alpha);
      out[i + 3] = Math.round(Math.min(1, alpha) * 255);
    }
  }
}

/** A coral dot centred in a `size` × `size` square (menu item icon for "Restart to update"). */
export function renderDot(size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  paintDot(out, size, size / 2, size / 2, size * 0.25, BRAND_RGB);
  return out;
}

export function dotPng(size: number): Buffer {
  return encodePng(size, size, renderDot(size));
}

/**
 * The tray / menu-bar icon (D108): the app icon, the same for every account — what the accounts
 * use shows when the cursor is on it (the tray card). `badge`: an update is ready — a coral dot in
 * the top-right corner with a transparent gap around it (D56).
 */
export function renderTrayIcon(size: number, { badge = false }: { badge?: boolean } = {}): Uint8Array {
  const out = renderAppIcon(size);
  if (badge) paintDot(out, size, size * 0.78, size * 0.22, size * 0.2, BRAND_RGB, size * 0.07);
  return out;
}

export function trayIconPng(size: number, options: { badge?: boolean } = {}): Buffer {
  return encodePng(size, size, renderTrayIcon(size, options));
}
