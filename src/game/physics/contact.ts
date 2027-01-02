import { clamp } from '../../shared/math';
import { SPIN_SECONDS, type Handling, type Lateral } from './steering';

/**
 * Contact between racers, and with big stones. It is solved here and not by the physics engine, because the bodies are
 * locked to their plane: the engine would let one vehicle climb the other and throw both over their noses. Speeds, angle,
 * and weight decide the result, momentum is kept, and nobody has a different rule from anybody else.
 */
export interface Racer {
  id: string;
  x: number;
  y: number;
  vx: number;
  mass: number;
  lateral: Lateral;
  handling: Handling;
  /** Set by the solver: speed to take over and metres to move along the course. */
  dvx: number;
  dx: number;
}

export interface Hit {
  a: string;
  /** The other racer, or the id of a stone. */
  b: string;
  /** Speed of the two against each other at the point of contact, in m/s. */
  speed: number;
  kind: 'side' | 'rear' | 'stone';
  /** Who ran into whom, when it was a rear end contact. */
  striker: string | null;
  /** Racers that lost control. */
  spun: string[];
  /** Racers hit so hard that they went over. */
  rolled: string[];
}

/** Seconds two racers have been leaning on each other, by pair. */
export type Entangled = Map<string, number>;

const BOUNCE = 0.22;
/** Vehicles higher above each other than this pass without touching. */
const CLEAR_HEIGHT = 0.95;
/** Contact slower than this only pushes. It never upsets anybody. */
export const SOFT_CONTACT = 2.2;
/** Upset for each m/s of a hit that a racer really feels, across and along its own length. */
const UPSET_SIDE = 0.19;
const UPSET_REAR = 0.085;
const STRIKER_SHARE = 0.55;
const TANGLED_SECONDS = 1.1;
const TANGLED_GUARD = 0.7;
/** A blow this far past the limit does not spin a vehicle, it throws it over. */
const ROLL_AT = 1.9;

interface Overlap {
  /** From a to b. */
  nx: number;
  nz: number;
  depth: number;
}

/** Two boxes on the ground, each turned by its heading. Returns the shortest way out. */
function boxes(a: Racer, b: Racer): Overlap | null {
  const dx = b.x - a.x;
  const dz = b.lateral.z - a.lateral.z;
  const reach = a.handling.halfLength + b.handling.halfLength;
  if (Math.abs(dx) > reach + 0.4 || Math.abs(dz) > reach) return null;
  let best: Overlap | null = null;
  const ax = [Math.cos(a.lateral.heading), Math.sin(a.lateral.heading)] as const;
  const bx = [Math.cos(b.lateral.heading), Math.sin(b.lateral.heading)] as const;
  for (const [nx, nz] of [ax, [-ax[1], ax[0]], bx, [-bx[1], bx[0]]] as const) {
    const span = (racer: Racer, c: readonly [number, number]) =>
      Math.abs(c[0] * nx + c[1] * nz) * racer.handling.halfLength + Math.abs(-c[1] * nx + c[0] * nz) * racer.handling.halfWidth;
    const along = dx * nx + dz * nz;
    const depth = span(a, ax) + span(b, bx) - Math.abs(along);
    if (depth <= 0) return null;
    const sign = along < 0 ? -1 : 1;
    if (!best || depth < best.depth) best = { nx: nx * sign, nz: nz * sign, depth };
  }
  return best;
}

function upsetBy(racer: Racer, felt: number, nx: number, nz: number, side: number, out: Hit): void {
  const state = racer.lateral;
  if (felt <= SOFT_CONTACT * 0.5 ) return;
  const along = Math.abs(nx * Math.cos(state.heading) + nz * Math.sin(state.heading));
  const amount = ((felt - SOFT_CONTACT * 0.5) * (UPSET_SIDE + (UPSET_REAR - UPSET_SIDE) * along)) / racer.handling.steady;
  const blow = state.upset + amount;
  if (blow >= ROLL_AT || (state.spin > 0 && amount > 0.7)) {
    out.rolled.push(racer.id);
    return;
  }
  if (state.spin > 0) return;
  state.upset = Math.min(1, blow);
  state.yawRate += (side * Math.min(4, felt) * 0.32) / racer.handling.steady;
  if (state.upset < 1) return;
  state.spin = SPIN_SECONDS;
  state.spinSide = side || 1;
  state.upset = 0;
  out.spun.push(racer.id);
}

/** Solves every pair once. Speeds and places change on the racers, and `dvx` and `dx` have to be given to the bodies. */
export function solveContacts(racers: Racer[], tangled: Entangled, dt: number): Hit[] {
  const hits: Hit[] = [];
  for (const racer of racers) {
    racer.dvx = 0;
    racer.dx = 0;
  }
  for (let i = 0; i < racers.length; i += 1) {
    for (let j = i + 1; j < racers.length; j += 1) {
      const a = racers[i]!;
      const b = racers[j]!;
      const key = `${a.id}|${b.id}`;
      let together = Math.abs(a.y - b.y) > CLEAR_HEIGHT ? null : boxes(a, b);
      if (together && (a.lateral.guard > 0 || b.lateral.guard > 0)) {
        // Protected racers pass through each other, drift apart, and stay protected until they are.
        for (const racer of [a, b]) if (racer.lateral.guard > 0) racer.lateral.guard = Math.max(racer.lateral.guard, 0.05);
        const way = Math.sign(b.lateral.z - a.lateral.z) || 1;
        a.lateral.z -= way * 0.015;
        b.lateral.z += way * 0.015;
        together = null;
      }
      if (!together) {
        if (tangled.size) tangled.delete(key);
        continue;
      }
      const { nx, nz, depth } = together;
      const ia = 1 / a.mass;
      const ib = 1 / b.mass;
      const closing = (a.vx + a.dvx - b.vx - b.dvx) * nx + (a.lateral.vz - b.lateral.vz) * nz;
      // Out of each other first, the lighter one further. Along the course only a little per step, so nobody gains ground.
      const push = Math.min(depth, 0.18) * 0.8;
      const shareA = ia / (ia + ib);
      a.lateral.z -= nz * push * shareA;
      b.lateral.z += nz * push * (1 - shareA);
      a.dx -= nx * push * shareA;
      b.dx += nx * push * (1 - shareA);

      const held = (tangled.get(key) ?? 0) + dt;
      tangled.set(key, held);
      if (held > TANGLED_SECONDS && Math.abs(nx) > 0.6) {
        // Nose to tail for this long means neither can get away by itself.
        b.lateral.guard = Math.max(b.lateral.guard, TANGLED_GUARD);
        tangled.delete(key);
      }
      if (closing <= 0) continue;

      const impulse = ((1 + BOUNCE) * closing) / (ia + ib);
      a.dvx -= impulse * ia * nx;
      b.dvx += impulse * ib * nx;
      a.lateral.vz -= impulse * ia * nz;
      b.lateral.vz += impulse * ib * nz;
      if (closing < SOFT_CONTACT) continue;

      const rear = Math.abs(nx) > 0.75;
      const striker = rear ? (nx > 0 ? a : b) : null;
      const kick = Math.sign(nz) || (a.lateral.z < b.lateral.z ? 1 : -1);
      const hit: Hit = { a: a.id, b: b.id, speed: closing, kind: rear ? 'rear' : 'side', striker: striker?.id ?? null, spun: [], rolled: [] };
      // What each one feels is its own change of speed, so weight protects. Whoever drives into the back of another is braced for it.
      upsetBy(a, impulse * ia * (striker === a ? STRIKER_SHARE : 1), nx, nz, -kick, hit);
      upsetBy(b, impulse * ib * (striker === b ? STRIKER_SHARE : 1), nx, nz, kick, hit);
      hits.push(hit);
    }
  }
  return hits;
}

/** A racer against a stone that does not move. A glancing touch turns it aside, a square one stops it. */
export function solveStone(racer: Racer, stone: { id: string; x: number; z: number; radius: number }, top: number): Hit | null {
  if (racer.lateral.guard > 0 || racer.y > top) return null;
  const { heading } = racer.lateral;
  const dx = stone.x - racer.x;
  const dz = stone.z - racer.lateral.z;
  if (Math.abs(dx) > racer.handling.halfLength + stone.radius + 0.3) return null;
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  const along = clamp(dx * c + dz * s, -racer.handling.halfLength, racer.handling.halfLength);
  const across = clamp(-dx * s + dz * c, -racer.handling.halfWidth, racer.handling.halfWidth);
  const gapX = dx - (along * c - across * s);
  const gapZ = dz - (along * s + across * c);
  const gap = Math.hypot(gapX, gapZ);
  if (gap >= stone.radius) return null;
  // Stones are round, and the way past is always sideways. A square hit still slides off to the nearer side.
  const side = dz === 0 ? 1 : Math.sign(dz);
  const raw = gap > 0.01 ? [gapX / gap, gapZ / gap] : [0, side];
  const turned = [raw[0]! * 0.8, raw[1]! + side * 0.45];
  const size = Math.hypot(turned[0]!, turned[1]!) || 1;
  const nx = turned[0]! / size;
  const nz = turned[1]! / size;
  const push = Math.min(stone.radius - gap, 0.25);
  racer.dx -= nx * push;
  racer.lateral.z -= nz * push;
  const closing = (racer.vx + racer.dvx) * nx + racer.lateral.vz * nz;
  if (closing <= 0) return null;
  racer.dvx -= closing * 1.1 * nx;
  racer.lateral.vz -= closing * 1.15 * nz;
  if (closing < SOFT_CONTACT) return null;
  const hit: Hit = { a: racer.id, b: stone.id, speed: closing, kind: 'stone', striker: racer.id, spun: [], rolled: [] };
  upsetBy(racer, closing * 0.8, nx, nz, -side, hit);
  return hit;
}

/** Metres behind another racer in which the air is calmer, and how far to the side that still works. */
const DRAFT_NEAR = 2.6;
const DRAFT_FAR = 15;
const DRAFT_SIDE = 1.5;
const DRAFT_SPEED = 9;

/** 0 to 1. The same for everybody: whoever drives behind somebody fast is pulled along. */
export function draftBehind(racer: Racer, others: Racer[]): number {
  if (racer.vx < DRAFT_SPEED) return 0;
  let best = 0;
  for (const other of others) {
    if (other === racer || other.vx < DRAFT_SPEED) continue;
    const gap = other.x - racer.x;
    if (gap < DRAFT_NEAR || gap > DRAFT_FAR) continue;
    const side = Math.abs(other.lateral.z - racer.lateral.z);
    if (side > DRAFT_SIDE) continue;
    best = Math.max(best, (1 - (gap - DRAFT_NEAR) / (DRAFT_FAR - DRAFT_NEAR)) * (1 - side / DRAFT_SIDE * 0.5));
  }
  return best;
}
export const DRAFT_ENGINE = 0.12;
export const DRAFT_TOP = 0.055;
