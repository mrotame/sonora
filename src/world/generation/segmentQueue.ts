// Main-thread scheduler for the single dedicated Worker (TECHNICAL_ARCHITECTURE 8.1):
// dispatches at most one segment request at a time so queued jobs can be re-prioritized as the camera advances
// and cancelled immediately if they leave the retention window, preventing stale-job FIFO starvation.
import type { SegmentLayer } from './protocol.ts';

export interface DispatchedSegment {
  readonly id: number;
  readonly index: number;
  readonly layer: SegmentLayer;
}

interface QueuedJob extends DispatchedSegment {
  resolve(segment: unknown): void;
  reject(error: Error): void;
}

export class SegmentQueue {
  private readonly queued: QueuedJob[] = [];
  private inflight: QueuedJob | null = null;
  private readonly current: Record<SegmentLayer, number> = { near: 0, far: 0 };
  private nextId = 1;
  private readonly dispatch: (job: DispatchedSegment) => void;

  constructor(dispatch: (job: DispatchedSegment) => void) {
    this.dispatch = dispatch;
  }

  /** Updates the camera's current segment index for a layer (used to pick the nearest ahead job next). */
  setCurrent(layer: SegmentLayer, index: number): void {
    this.current[layer] = index;
  }

  enqueue(index: number, layer: SegmentLayer): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.queued.push({ id, index, layer, resolve, reject });
      this.pump();
    });
  }

  /**
   * Cancels any queued (not yet dispatched) request for `(layer, index)`.
   * Resolves its promise with `undefined` so callers awaiting a previous `update()` settle cleanly
   * (`SegmentManager` removes `index` from `wanted` before cancelling, so the result is ignored).
   */
  cancel(index: number, layer: SegmentLayer): boolean {
    let removed = false;
    for (let i = this.queued.length - 1; i >= 0; i--) {
      const job = this.queued[i]!;
      if (job.layer === layer && job.index === index) {
        this.queued.splice(i, 1);
        job.resolve(undefined);
        removed = true;
      }
    }
    return removed;
  }

  /** Completes the active in-flight job and dispatches the next highest-priority queued job. */
  complete(id: number, segment: unknown): void {
    if (this.inflight && this.inflight.id === id) {
      const done = this.inflight;
      this.inflight = null;
      done.resolve(segment);
      this.pump();
    }
  }

  failAll(error: Error): void {
    const active = this.inflight;
    this.inflight = null;
    const waiting = this.queued.splice(0, this.queued.length);
    active?.reject(error);
    for (const job of waiting) job.reject(error);
  }

  clear(): void {
    this.inflight = null;
    this.queued.length = 0;
  }

  get queuedCount(): number {
    return this.queued.length;
  }

  get isBusy(): boolean {
    return this.inflight !== null;
  }

  private rank(job: QueuedJob): readonly [number, number] {
    const cur = this.current[job.layer];
    const ahead = job.index >= cur;
    // Ahead far segments first (fast coarse horizon prevents empty void), then ahead near, then behind far/near.
    const tier = ahead ? (job.layer === 'far' ? 0 : 1) : job.layer === 'far' ? 2 : 3;
    const dist = ahead ? job.index - cur : cur - job.index;
    return [tier, dist];
  }

  private pump(): void {
    if (this.inflight !== null || this.queued.length === 0) return;
    let bestIdx = 0;
    let [bestTier, bestDist] = this.rank(this.queued[0]!);
    let bestId = this.queued[0]!.id;
    for (let i = 1; i < this.queued.length; i++) {
      const job = this.queued[i]!;
      const [tier, dist] = this.rank(job);
      if (tier < bestTier || (tier === bestTier && (dist < bestDist || (dist === bestDist && job.id < bestId)))) {
        bestIdx = i;
        bestTier = tier;
        bestDist = dist;
        bestId = job.id;
      }
    }
    const next = this.queued.splice(bestIdx, 1)[0]!;
    this.inflight = next;
    this.dispatch({ id: next.id, index: next.index, layer: next.layer });
  }
}
