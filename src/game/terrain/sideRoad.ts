import type { BiomeId, ModeId } from '../../shared/types';
import { heightAt } from './height';
import { hash2 } from './rng';

/**
 * A second road beside the trail. It leaves the trail, runs at its own height, and meets it again. The simulation stays
 * 2.5D: physics drives the heights of the line with Z locked, and the view draws the line beside the trail.
 */
export type SideRoadKind = 'ridge' | 'old';

export interface SideRoad {
  kind: SideRoadKind;
  /** World x where the line leaves the trail and where it is back on it. */
  startX: number;
  endX: number;
  heights: Float32Array;
  /** Metres further out, beside the wide road of a steered run. */
  out: number;
}

export const SIDE_STEP = 0.5;
/** The two roads share their height while they part, so neither cuts through the other. */
export const SIDE_PART = 38;
/** Metres over which a line then climbs or sinks to its own level. */
const SIDE_BLEND = 46;
const MAX_UP = 0.27;
const MAX_DOWN = 0.25;
/** Radius of the smoothing in samples. It rounds crests to what the vehicles are tuned for. */
const ROUND = 11;
/** Samples of the shared stretch that are rounded too. The roads are already well apart there. */
const SEAM = 16;
/** Sideways distance from the trail to each line. The ridge runs behind the trail, the old road in front of it. */
export const SIDE_Z: Record<SideRoadKind, number> = { ridge: -11, old: 9.4 };
/** Half the width of a side road. It is narrower than the trail. */
export const SIDE_HALF_WIDTH = 2.9;
/** How far each line is meant to rise above or sink below the level of the trail. */
const LEVEL: Record<SideRoadKind, number> = { ridge: 4.6, old: -3.6 };

const smooth = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * u * (u * (u * 6 - 15) + 10);
};

/** The same place, course, and kind always give the same road. */
export function buildSideRoad(kind: SideRoadKind, startX: number, endX: number, seed: number, biome: BiomeId, mode: ModeId, out = 0): SideRoad {
  const count = Math.round((endX - startX) / SIDE_STEP) + 1;
  const trail = Float64Array.from({ length: count }, (_, i) => heightAt(startX + i * SIDE_STEP, seed, biome, mode));
  const first = Math.round(SIDE_PART / SIDE_STEP);
  const last = count - 1 - first;
  const from = trail[first]!;
  const to = trail[last]!;
  const mark = Math.round(startX);
  const phase = hash2(mark, seed + 901) * Math.PI * 2;
  const wave = kind === 'ridge' ? 44 + hash2(mark, seed + 903) * 18 : 30 + hash2(mark, seed + 905) * 14;
  const swing = kind === 'ridge' ? 1.15 : 0.5;
  const line = Float64Array.from(trail);
  for (let i = first; i <= last; i += 1) {
    const along = (i - first) * SIDE_STEP;
    const left = (last - i) * SIDE_STEP;
    const share = smooth(along / SIDE_BLEND) * smooth(left / SIDE_BLEND);
    const chord = from + (to - from) * ((i - first) / (last - first));
    const target = chord + LEVEL[kind] + Math.sin((along / wave) * Math.PI * 2 + phase) * swing;
    line[i] = trail[i]! * (1 - share) + target * share;
  }
  // The steepest road that still meets the trail at both ends.
  const limit = () => {
    for (let i = first + 1; i < last; i += 1) {
      const left = (last - i) * SIDE_STEP;
      const low = Math.max(line[i - 1]! - MAX_DOWN * SIDE_STEP, to - MAX_UP * left);
      const high = Math.min(line[i - 1]! + MAX_UP * SIDE_STEP, to + MAX_DOWN * left);
      line[i] = Math.max(low, Math.min(high, line[i]!));
    }
  };
  limit();
  for (let pass = 0; pass < 3; pass += 1) {
    const source = Float64Array.from(line);
    for (let i = first - SEAM; i <= last + SEAM; i += 1) {
      const reach = Math.min(ROUND, i - first + SEAM, last + SEAM - i);
      if (reach < 1) continue;
      let sum = 0;
      for (let k = -reach; k <= reach; k += 1) sum += source[i + k]!;
      line[i] = sum / (reach * 2 + 1);
    }
  }
  return { kind, startX, endX, heights: Float32Array.from(line), out };
}

export function onSideRoad(road: SideRoad | null, x: number): road is SideRoad {
  return road != null && x > road.startX && x < road.endX;
}

/** Height of the road under x: the side road while it lasts, the trail everywhere else. */
export function roadHeightAt(x: number, seed: number, biome: BiomeId, mode: ModeId, road: SideRoad | null = null): number {
  if (!onSideRoad(road, x)) return heightAt(x, seed, biome, mode);
  const at = (x - road.startX) / SIDE_STEP;
  const i = Math.min(road.heights.length - 2, Math.floor(at));
  return road.heights[i]! + (road.heights[i + 1]! - road.heights[i]!) * (at - i);
}

export function roadSlopeAt(x: number, seed: number, dx: number, biome: BiomeId, mode: ModeId, road: SideRoad | null = null): number {
  return (roadHeightAt(x + dx, seed, biome, mode, road) - roadHeightAt(x - dx, seed, biome, mode, road)) / (dx * 2);
}

function sideZ(road: SideRoad): number {
  return SIDE_Z[road.kind] + Math.sign(SIDE_Z[road.kind]) * road.out;
}

/** Sideways place of the line, for the view only. */
export function sideRoadZ(road: SideRoad | null, x: number): number {
  if (!onSideRoad(road, x)) return 0;
  return sideZ(road) * smooth((x - road.startX) / SIDE_PART) * smooth((road.endX - x) / SIDE_PART);
}

/** 0 on the trail, 1 where the line is fully on its own ground. */
export function sideRoadShare(road: SideRoad, x: number): number {
  return Math.abs(sideRoadZ(road, x) / sideZ(road));
}
