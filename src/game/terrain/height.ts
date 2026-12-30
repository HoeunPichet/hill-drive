import { START_FLAT_DISTANCE } from '../../shared/config';
import type { BiomeId } from '../../shared/types';
import { clamp, lerp, smoothstep } from '../../shared/math';
import { BIOMES, biomeSeed } from './biomes';
import { fbm1D, hash2 } from './rng';

const BASE_HEIGHT = 5.2;

function jumpBump(x: number, seed: number, difficulty: number, biome: BiomeId): number {
  const cell = biome === 'desert' ? 58 : 46;
  const index = Math.floor(x / cell);
  if (index < 2) return 0;
  const chance = hash2(index, seed + 77);
  const threshold = biome === 'desert' ? 0.5 - difficulty * 0.06 : 0.42 - difficulty * 0.08;
  if (chance < threshold) return 0;
  const local = x - index * cell;
  const center = 16 + hash2(index, seed + 91) * 12;
  const width = (biome === 'desert' ? 7.2 : 5.4) + hash2(index, seed + 13) * 2.4;
  const heightScale = biome === 'snow' ? 0.82 : biome === 'desert' ? 0.9 : 1;
  const height = (1.15 + difficulty * 1.35) * (0.7 + hash2(index, seed + 29) * 0.5) * heightScale;
  const t = (local - center) / width;
  if (Math.abs(t) > 1.35) return 0;
  const ramp = Math.exp(-t * t * 1.8);
  const lip = t > 0.15 ? Math.max(0, 1 - (t - 0.15) * 2.4) : 1;
  return ramp * lip * height;
}

export function rawHeightAt(x: number, seed: number, biome: BiomeId = 'countryside'): number {
  const def = BIOMES[biome];
  const mixed = biomeSeed(seed, biome);
  const difficulty = clamp(x / 980, 0, 1);
  const hills = fbm1D(x * (biome === 'desert' ? 0.02 : 0.028), mixed, 4) * (2.6 + difficulty * 4.1) * def.hillAmp;
  const rollers = Math.sin(x * (biome === 'desert' ? 0.055 : 0.085) + mixed * 0.0007) * (0.45 + difficulty * 0.7) * def.hillAmp;
  const detail = fbm1D(x * 0.11, mixed + 19, 2) * (0.18 + difficulty * 0.22) * def.roughness;
  const ice = biome === 'snow' ? Math.max(0, fbm1D(x * 0.07, mixed + 41, 2)) * 0.12 : 0;
  return BASE_HEIGHT + hills + rollers + detail + ice + jumpBump(x, mixed, difficulty, biome);
}

export function heightAt(x: number, seed: number, biome: BiomeId = 'countryside'): number {
  if (x <= 0) return BASE_HEIGHT;
  const blend = smoothstep(8, START_FLAT_DISTANCE, x);
  const raw = rawHeightAt(x, seed, biome);
  let height = lerp(BASE_HEIGHT, raw, blend);

  const prev = x > 0.35 ? heightAtUnclamped(x - 0.35, seed, biome) : BASE_HEIGHT;
  const slope = (height - prev) / 0.35;
  const maxSlope = BIOMES[biome].maxSlope;
  if (Math.abs(slope) > maxSlope) {
    height = prev + Math.sign(slope) * maxSlope * 0.35;
  }
  return height;
}

function heightAtUnclamped(x: number, seed: number, biome: BiomeId): number {
  if (x <= 0) return BASE_HEIGHT;
  const blend = smoothstep(8, START_FLAT_DISTANCE, x);
  return lerp(BASE_HEIGHT, rawHeightAt(x, seed, biome), blend);
}

export function slopeAt(x: number, seed: number, dx = 0.4, biome: BiomeId = 'countryside'): number {
  return (heightAt(x + dx, seed, biome) - heightAt(x - dx, seed, biome)) / (dx * 2);
}

export function sampleHeights(
  startX: number,
  length: number,
  segments: number,
  seed: number,
  biome: BiomeId = 'countryside',
): Float32Array {
  const out = new Float32Array(segments + 1);
  for (let i = 0; i <= segments; i += 1) {
    const x = startX + (i / segments) * length;
    out[i] = heightAt(x, seed, biome);
  }
  return out;
}

export function isIcyPatch(x: number, seed: number, biome: BiomeId): boolean {
  if (biome !== 'snow') return false;
  return hash2(Math.floor(x / 7), biomeSeed(seed, biome) + 88) > 0.62;
}
