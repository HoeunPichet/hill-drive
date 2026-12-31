import { START_FLAT_DISTANCE } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { clamp, lerp, smoothstep } from '../../shared/math';
import { BIOMES, biomeSeed } from './biomes';
import { fbm1D, hash2 } from './rng';

const BASE_HEIGHT = 5.2;
const CAREER_SEEDS = new Set([101, 111, 121, 131, 211, 221, 231, 241, 311, 321, 331, 341]);
const CLAMP_STEP = 0.25;
const heightCache = new Map<string, number[]>();

function easedCourse(seed: number, practice: boolean): boolean {
  return practice || CAREER_SEEDS.has(seed);
}

function jumpBump(x: number, seed: number, difficulty: number, biome: BiomeId, practice: boolean, careerEase = false): number {
  const cell = biome === 'desert' ? 58 : biome === 'jungle' ? 42 : 46;
  const index = Math.floor(x / cell);
  if (index < 2) return 0;
  const chance = hash2(index, seed + 77);
  const threshold = practice ? 0.62 : biome === 'desert' ? 0.5 - difficulty * 0.06 : 0.42 - difficulty * 0.08;
  if (chance < threshold) return 0;
  const local = x - index * cell;
  const center = 16 + hash2(index, seed + 91) * 12;
  const width = (biome === 'desert' ? 7.2 : 5.4) + hash2(index, seed + 13) * 2.4;
  const heightScale = practice ? 0.55 : careerEase ? (biome === 'volcanic' ? 0.5 : 0.7) : biome === 'snow' ? 0.82 : biome === 'desert' ? 0.9 : biome === 'volcanic' ? 1.08 : 1;
  const height = (1.15 + difficulty * 1.35) * (0.7 + hash2(index, seed + 29) * 0.5) * heightScale;
  const t = (local - center) / width;
  if (Math.abs(t) > 1.35) return 0;
  const ramp = Math.exp(-t * t * 1.8);
  const lip = t > 0.15 ? Math.max(0, 1 - (t - 0.15) * 2.4) : 1;
  return ramp * lip * height;
}

export function rawHeightAt(
  x: number,
  seed: number,
  biome: BiomeId = 'countryside',
  practice = false,
): number {
  const def = BIOMES[biome];
  const mixed = biomeSeed(seed, biome);
  const ease = easedCourse(seed, practice);
  const careerEase = CAREER_SEEDS.has(seed);
  const difficulty = ease ? clamp(x / 1400, 0, practice ? 0.45 : 0.7) : clamp(x / 980, 0, 1);
  const amp = def.hillAmp * (practice ? 0.62 : ease ? 0.82 : 1);
  const hills = fbm1D(x * (biome === 'desert' ? 0.02 : 0.028), mixed, 4) * (2.6 + difficulty * 4.1) * amp;
  const rollers = Math.sin(x * (biome === 'desert' ? 0.055 : 0.085) + mixed * 0.0007) * (0.45 + difficulty * 0.7) * amp;
  const detail = fbm1D(x * 0.11, mixed + 19, 2) * (0.18 + difficulty * 0.22) * def.roughness * (practice ? 0.7 : ease ? 0.85 : 1);
  const ice = biome === 'snow' ? Math.max(0, fbm1D(x * 0.07, mixed + 41, 2)) * 0.12 : 0;
  const roots = biome === 'jungle' ? Math.max(0, fbm1D(x * 0.16, mixed + 53, 2)) * 0.16 : 0;
  return BASE_HEIGHT + hills + rollers + detail + ice + roots + jumpBump(x, mixed, difficulty, biome, practice, careerEase);
}

function maxSlopeFor(seed: number, biome: BiomeId, mode: ModeId): number {
  if (mode === 'practice') return Math.min(0.72, BIOMES[biome].maxSlope);
  if (CAREER_SEEDS.has(seed)) return Math.min(biome === 'volcanic' ? 0.68 : 0.76, BIOMES[biome].maxSlope);
  return BIOMES[biome].maxSlope;
}

function heightAtUnclamped(x: number, seed: number, biome: BiomeId, practice: boolean): number {
  if (x <= 0) return BASE_HEIGHT;
  const blend = smoothstep(8, START_FLAT_DISTANCE, x);
  return lerp(BASE_HEIGHT, rawHeightAt(x, seed, biome, practice), blend);
}

function clampedSamples(seed: number, biome: BiomeId, mode: ModeId, x: number): number[] {
  const key = `${seed}:${biome}:${mode}`;
  let samples = heightCache.get(key);
  if (!samples) {
    samples = [BASE_HEIGHT];
    heightCache.set(key, samples);
  }
  const needed = Math.ceil(Math.max(0, x) / CLAMP_STEP);
  const practice = mode === 'practice';
  const maxSlope = maxSlopeFor(seed, biome, mode);
  for (let i = samples.length; i <= needed; i += 1) {
    const sampleX = i * CLAMP_STEP;
    const raw = heightAtUnclamped(sampleX, seed, biome, practice);
    const prev = samples[i - 1]!;
    const delta = raw - prev;
    const maxDelta = maxSlope * CLAMP_STEP;
    samples.push(Math.abs(delta) > maxDelta ? prev + Math.sign(delta) * maxDelta : raw);
  }
  return samples;
}

export function heightAt(
  x: number,
  seed: number,
  biome: BiomeId = 'countryside',
  mode: ModeId = 'adventure',
): number {
  if (x <= 0) return BASE_HEIGHT;
  const samples = clampedSamples(seed, biome, mode, x);
  const idx = x / CLAMP_STEP;
  const i0 = Math.min(samples.length - 1, Math.floor(idx));
  const i1 = Math.min(samples.length - 1, i0 + 1);
  const t = idx - i0;
  return samples[i0]! * (1 - t) + samples[i1]! * t;
}

export function slopeAt(x: number, seed: number, dx = 0.4, biome: BiomeId = 'countryside', mode: ModeId = 'adventure'): number {
  return (heightAt(x + dx, seed, biome, mode) - heightAt(x - dx, seed, biome, mode)) / (dx * 2);
}

export function sampleHeights(
  startX: number,
  length: number,
  segments: number,
  seed: number,
  biome: BiomeId = 'countryside',
  mode: ModeId = 'adventure',
): Float32Array {
  const out = new Float32Array(segments + 1);
  for (let i = 0; i <= segments; i += 1) {
    const x = startX + (i / segments) * length;
    out[i] = heightAt(x, seed, biome, mode);
  }
  return out;
}

export { isIcyPatch } from './surfaces';
