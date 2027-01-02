import type { LegendaryMoment } from '../joy/state';
import type { ActiveRoute } from '../uncharted/routes';

export interface ReplayPoint {
  x: number;
  y: number;
  qz: number;
  qw: number;
  ground: number;
  lane: number;
}

export interface ReplayClip {
  moment: LegendaryMoment;
  score: number;
  points: ReplayPoint[];
  /** Seconds into the clip at which the moment happens. */
  peak: number;
  /** The road the vehicle was on, because it may have left it since. */
  route: ActiveRoute | null;
}

export interface Replay {
  clip: ReplayClip;
  time: number;
}

export interface Track {
  recent: ReplayPoint[];
  timer: number;
  waiting: { moment: LegendaryMoment; score: number; route: ActiveRoute | null; left: number } | null;
  clip: ReplayClip | null;
}

const STEP = 0.05;
/** Seconds kept of the run while it goes on. One clip of this length is all a run ever holds. */
const KEEP_SECONDS = 5.2;
/** Seconds driven on after a moment, so its end is in the picture. */
const AFTER_SECONDS = 1.5;

export function createTrack(): Track {
  return { recent: [], timer: 0, waiting: null, clip: null };
}

export function recordTrack(track: Track, dt: number, point: ReplayPoint): void {
  track.timer += dt;
  if (track.timer < STEP) return;
  track.timer -= STEP;
  track.recent.push(point);
  if (track.recent.length > KEEP_SECONDS / STEP) track.recent.shift();
  if (track.waiting) track.waiting.left -= STEP;
}

/** Keeps the clip of the best moment so far. A better one later in the run takes its place. */
export function offerClip(track: Track, moment: LegendaryMoment, score: number, route: ActiveRoute | null, ended: boolean): void {
  const held = Math.max(track.clip?.score ?? 0, track.waiting?.score ?? 0);
  if (score > held) track.waiting = { moment, score, route, left: AFTER_SECONDS };
  const { waiting } = track;
  if (!waiting || (waiting.left > 0 && !ended)) return;
  const points = [...track.recent];
  track.clip = { moment: waiting.moment, score: waiting.score, route: waiting.route, points, peak: Math.max(0, points.length * STEP - Math.max(0, AFTER_SECONDS - waiting.left)) };
  track.waiting = null;
}

export function clipSeconds(clip: ReplayClip): number {
  return (clip.points.length - 1) * STEP;
}

export function clipAt(clip: ReplayClip, time: number): ReplayPoint {
  const at = Math.max(0, Math.min(clip.points.length - 1, time / STEP));
  const i = Math.min(clip.points.length - 2, Math.floor(at));
  const a = clip.points[i]!;
  const b = clip.points[i + 1]!;
  const t = at - i;
  // Neighbouring samples are a twentieth of a second apart. Only the sign of the quaternion can jump between them.
  const sign = a.qz * b.qz + a.qw * b.qw < 0 ? -1 : 1;
  const mix = (from: number, to: number) => from + (to - from) * t;
  const qz = mix(a.qz, b.qz * sign);
  const qw = mix(a.qw, b.qw * sign);
  const length = Math.hypot(qz, qw) || 1;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), ground: mix(a.ground, b.ground), lane: mix(a.lane, b.lane), qz: qz / length, qw: qw / length };
}
