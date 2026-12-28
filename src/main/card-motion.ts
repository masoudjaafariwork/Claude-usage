// One instance per native window. Only a manual move can consume a drop context.
import { validBounds } from './group-drop';
import type { Rect } from './window-core';

interface MotionHost {
  bounds(): Rect;
  current(): boolean;
  context(): string | null;
  settle(drop: boolean): void;
  save(): void;
}

const sameOrigin = (a: Rect, b: Rect) => a.x === b.x && a.y === b.y;

export class CardMotion {
  private last: Rect;
  private placing = false;
  // X11 may acknowledge a burst of placements out of order.
  private pending: Rect[] = [];
  private drag?: { start: Rect; context: string | null };
  private timer?: NodeJS.Timeout;
  private stopped = false;

  constructor(private readonly platform: NodeJS.Platform, private readonly host: MotionHost) {
    this.last = host.bounds();
  }

  get active(): boolean {
    return !!this.drag && this.drag.context !== null;
  }

  /** Keep a cancelled gesture consumed until completion, including repeated Windows will-move. */
  cancel(): void {
    if (this.drag) this.drag.context = null;
  }

  revalidate(): void {
    if (this.active && this.drag?.context !== this.host.context()) this.cancel();
  }

  place(wanted: Rect, apply: () => void): void {
    this.cancel();
    this.placing = true;
    if (this.platform === 'linux') {
      if (this.pending.length >= 128) this.pending.splice(0, 2);
      this.pending.push(wanted);
      this.schedule();
    }
    try {
      apply();
      this.last = this.host.bounds();
      if (this.platform === 'linux') this.pending.push(this.last);
    } finally {
      this.placing = false;
    }
  }

  willMove(): void {
    if (!this.live() || this.placing || this.drag) return;
    this.drag = { start: this.host.bounds(), context: this.host.context() };
    if (this.platform !== 'win32') this.schedule();
  }

  move(pointerInside = false): void {
    if (!this.live()) return;
    const now = this.host.bounds();
    // X11 has no will-move. Require an unexplained move under the pointer. Reject
    // both synchronous notifications and a delayed acknowledgement of our request.
    if (this.platform === 'linux' && !this.drag && !this.placing && pointerInside &&
        !sameOrigin(now, this.last) && !this.pending.some((placed) => sameOrigin(placed, now))) {
      this.drag = { start: this.last, context: this.host.context() };
    }
    this.last = now;
    this.schedule();
  }

  moved(): void {
    if (this.platform === 'win32' && this.live()) this.finish();
  }

  private live(): boolean {
    return !this.stopped && this.host.current();
  }

  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = undefined;
      if (!this.live()) return;
      this.pending = [];
      if (this.platform !== 'win32') this.finish();
      if (!this.drag) this.host.save();
    }, 400);
  }

  private finish(): void {
    const drag = this.drag;
    if (!drag) return;
    this.drag = undefined; // settle can synchronously cause another move
    this.last = this.host.bounds();
    this.host.settle(drag.context !== null && drag.context === this.host.context() &&
      validBounds(this.last) && !sameOrigin(this.last, drag.start));
    if (this.platform === 'win32') this.schedule();
  }

  stop(flush = false): void {
    if (flush && this.timer && !this.drag && !this.stopped) this.host.save();
    this.stopped = true;
    clearTimeout(this.timer);
    this.drag = undefined;
  }
}
