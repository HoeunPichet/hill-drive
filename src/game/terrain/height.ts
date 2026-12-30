import { MAX_SLOPE, START_FLAT_DISTANCE } from '../../shared/config';
import { clamp, lerp, smoothstep } from '../../shared/math';
import { fbm1D, hash2 } from './rng';

const BASE_HEIGHT = 5.2;

function jumpBump(x: number, seed: number, difficulty: number): number {
  const cell = 46;
  const index = Math.floor(x / cell);
  if (index < 2) return 0;
  const chance = hash2(index, seed + 77);
  if (chance < 0.42 - difficulty * 0.08) return 0;
  const local = x - index * cell;
  const center = 16 + hash2(index, seed + 91) * 12;
  const width = 5.4 + hash2(index, seed + 13) * 2.4;
  const height = (1.15 + difficulty * 1.35) * (0.7 + hash2(index, seed + 29) * 0.5);
  const t = (local - center) / width;
  if (Math.abs(t) > 1.35) return 0;
  const ramp = Math.exp(-t * t * 1.8);
  const lip = t > 0.15 ? Math.max(0, 1 - (t - 0.15) * 2.4) : 1;
  return ramp * lip * height;
}

export function rawHeightAt(x: number, seed: number): number {
  const difficulty = clamp(x / 980, 0, 1);
  const hills = fbm1D(x * 0.028, seed, 4) * (2.6 + difficulty * 4.1);
  const rollers = Math.sin(x * 0.085 + seed * 0.0007) * (0.45 + difficulty * 0.7);
  const detail = fbm1D(x * 0.11, seed + 19, 2) * (0.18 + difficulty * 0.22);
  return BASE_HEIGHT + hills + rollers + detail + jumpBump(x, seed, difficulty);
}

export function heightAt(x: number, seed: number): number {
  if (x <= 0) return BASE_HEIGHT;
  const blend = smoothstep(8, START_FLAT_DISTANCE, x);
  const raw = rawHeightAt(x, seed);
  let height = lerp(BASE_HEIGHT, raw, blend);

  const prev = x > 0.35 ? heightAtUnclamped(x - 0.35, seed) : BASE_HEIGHT;
  const slope = (height - prev) / 0.35;
  if (Math.abs(slope) > MAX_SLOPE) {
    height = prev + Math.sign(slope) * MAX_SLOPE * 0.35;
  }
  return height;
}

function heightAtUnclamped(x: number, seed: number): number {
  if (x <= 0) return BASE_HEIGHT;
  const blend = smoothstep(8, START_FLAT_DISTANCE, x);
  return lerp(BASE_HEIGHT, rawHeightAt(x, seed), blend);
}

export function slopeAt(x: number, seed: number, dx = 0.4): number {
  return (heightAt(x + dx, seed) - heightAt(x - dx, seed)) / (dx * 2);
}

export function sampleHeights(startX: number, length: number, segments: number, seed: number): Float32Array {
  const out = new Float32Array(segments + 1);
  for (let i = 0; i <= segments; i += 1) {
    const x = startX + (i / segments) * length;
    out[i] = heightAt(x, seed);
  }
  return out;
}
