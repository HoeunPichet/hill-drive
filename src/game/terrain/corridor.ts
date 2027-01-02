import type { BiomeId } from '../../shared/types';
import type { Obstacle } from './obstacles';
import { hash2 } from './rng';

/**
 * The wide road of a steered run. The hills stay a function of x alone: this says where on the ground the road lies, how
 * wide it is, and what stands on it. Everything is a pure function of seed, biome, and x, like the heights.
 */
export const WIDE_HALF = 9;
/** Ground beyond the road that a vehicle can still drive on, slowly. The bank behind it turns everybody back. */
export const BANK_Z = WIDE_HALF - 0.5;

export type StretchKind = 'open' | 'normal' | 'narrow';

const STRETCH = 64;
const HALF: Record<StretchKind, number> = { open: 6.4, normal: 4.9, narrow: 3.3 };
/** Metres between the place of the road at one joint and the next. It keeps every bend drivable at full speed. */
const MAX_SHIFT = 4.6;
const GRID_LENGTH = 70;

export interface Corridor {
  center: number;
  half: number;
}

/** Share of narrow and open stretches. Every place asks for something else. */
const MIX: Record<BiomeId, { narrow: number; open: number; bend: number }> = {
  countryside: { narrow: 0.18, open: 0.36, bend: 0.8 },
  desert: { narrow: 0.1, open: 0.56, bend: 0.65 },
  snow: { narrow: 0.16, open: 0.46, bend: 0.7 },
  jungle: { narrow: 0.36, open: 0.2, bend: 1 },
  volcanic: { narrow: 0.3, open: 0.3, bend: 0.9 },
};

function joint(index: number, seed: number, biome: BiomeId): Corridor & { kind: StretchKind } {
  if (index * STRETCH <= GRID_LENGTH) return { center: 0, half: HALF.open, kind: 'open' };
  const mix = MIX[biome];
  const roll = hash2(index, seed + 3001);
  // Two narrow stretches never follow each other, so a slower vehicle can always be passed again soon.
  const narrow = roll < mix.narrow && !(hash2(index - 1, seed + 3001) < mix.narrow && (index - 1) * STRETCH > GRID_LENGTH);
  const kind: StretchKind = narrow ? 'narrow' : roll > 1 - mix.open ? 'open' : 'normal';
  const half = HALF[kind];
  // Alternating sides, so the road winds and never creeps along one edge.
  const side = index % 2 === (seed & 1) ? 1 : -1;
  const room = Math.min(MAX_SHIFT / 2, BANK_Z - 0.4 - half);
  return { center: side * room * mix.bend * (0.35 + hash2(index, seed + 3011) * 0.65), half, kind };
}

export function corridorAt(x: number, seed: number, biome: BiomeId): Corridor {
  const at = Math.max(0, x) / STRETCH;
  const index = Math.floor(at);
  const a = joint(index, seed, biome);
  const b = joint(index + 1, seed, biome);
  const t = at - index;
  const s = t * t * (3 - 2 * t);
  return { center: a.center + (b.center - a.center) * s, half: a.half + (b.half - a.half) * s };
}

/** Sideways metres for each metre forward along the middle of the road. */
export function corridorSlope(x: number, seed: number, biome: BiomeId): number {
  return (corridorAt(x + 1, seed, biome).center - corridorAt(x - 1, seed, biome).center) / 2;
}

/** Widest vehicle plus room to steer. Every obstacle leaves at least this much road on one side. */
export const FREE_LINE = 3;

/**
 * Gives a race obstacle a place across the road. It spanned the whole track before, so there was nothing to decide. Ramps and
 * jumps take one side and leave a flat line beside them, logs and bridges leave a gap. Heights, kind, and x stay as they were.
 */
export function placeAcross(obstacle: Obstacle, seed: number, biome: BiomeId): Obstacle {
  const { center, half } = corridorAt(obstacle.x, seed, biome);
  const roll = hash2(Math.round(obstacle.x * 4), seed + 3023);
  const side = roll < 0.5 ? -1 : 1;
  const wanted = obstacle.kind === 'jump' ? half * 0.62 : obstacle.kind === 'ramp' ? 1.5 : obstacle.kind === 'puddle' ? half * 0.5 : obstacle.kind === 'ferry' ? 1.9 : half * 0.45;
  const hz = Math.min(wanted, half - FREE_LINE / 2);
  const room = half - hz;
  const z = center + side * room * (obstacle.kind === 'jump' ? 1 : 0.55 + Math.abs(roll - 0.5) * 0.9);
  const placed = { ...obstacle, z, hz };
  return obstacle.kind === 'puddle' ? { ...placed, radius: hz } : placed;
}

export interface Boulder {
  id: string;
  x: number;
  z: number;
  radius: number;
}

const BOULDER_SPACING = 62;

/**
 * Stones too big to drive over. They stand only where the road is wide enough for two lines, never near a jump, and never
 * right behind a crest where nobody could see them.
 */
export function bouldersBetween(from: number, to: number, seed: number, biome: BiomeId, heightAtX: (x: number) => number, blocked: (x: number) => boolean): Boulder[] {
  const out: Boulder[] = [];
  for (let i = Math.max(2, Math.floor(from / BOULDER_SPACING)); i * BOULDER_SPACING < to; i += 1) {
    if (hash2(i, seed + 3037) < 0.22) continue;
    const x = (i + 0.15 + hash2(i, seed + 3041) * 0.7) * BOULDER_SPACING;
    if (x < from || x >= to || blocked(x)) continue;
    const { center, half } = corridorAt(x, seed, biome);
    if (half < 4.4) continue;
    let hidden = false;
    for (let back = 8; back <= 26; back += 6) if (heightAtX(x - back) - heightAtX(x) > 1.6 || heightAtX(x - back / 2) - Math.max(heightAtX(x), heightAtX(x - back)) > 0.9) hidden = true;
    if (hidden) continue;
    const radius = 0.65 + hash2(i, seed + 3049) * 0.35;
    // Mostly in the line of somebody who lets the road do the steering, sometimes at the side to narrow a pass.
    const roll = hash2(i, seed + 3061) * 2 - 1;
    const reach = half - radius - 0.3;
    const z = center + (Math.abs(roll) < 0.7 ? (roll / 0.7) * 1.2 : roll * reach);
    out.push({ id: `b-${i}`, x, z, radius });
  }
  return out;
}
