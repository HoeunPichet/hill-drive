import { CHUNK_LENGTH, START_FLAT_DISTANCE } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { clamp, lerp, smoothstep } from '../../shared/math';
import { CAREER_CHALLENGES } from '../progression/career';
import { BIOMES, biomeSeed } from './biomes';
import { courseEnvelope } from './envelopes';
import { fbm1D, hash2 } from './rng';

const BASE_HEIGHT = 5.2;
const CAREER_SEEDS = new Set(CAREER_CHALLENGES.map((item) => item.seed));
const CLAMP_STEP = 0.25;
const MAX_CACHE_KEYS = 8;
/**
 * Practice and career courses flatten every crest, so a beginner can hold the throttle down. Past this distance the other
 * courses keep their crests: taken flat out they throw the vehicle, and lifting or tilting in the air is the answer.
 */
const OPEN_CREST_FROM = 90;
const OPEN_CREST_HOLD = 2;
const heightCache = new Map<string, number[]>();
const fallbackChunks = new Map<string, Set<number>>();
const stabilizedChunks = new Map<string, Set<number>>();
const crestHold = new Map<string, number>();
const leaveHold = new Map<string, number>();
/** Course read by the previous call. A run reads one course thousands of times per second. */
let recent: { seed: number; biome: BiomeId; mode: ModeId; samples: number[] } | null = null;

function easedCourse(seed: number, practice: boolean): boolean {
  return practice || CAREER_SEEDS.has(seed);
}

type SectionKind = 'recovery' | 'rhythm' | 'technical' | 'rolling' | 'stunt';

function sectionKind(x: number, seed: number): SectionKind {
  if (x < 80) return 'rolling';
  const band = Math.floor(x / 72);
  const roll = hash2(band, seed + 201);
  if (roll < 0.16) return 'recovery';
  if (roll < 0.38) return 'rhythm';
  if (roll < 0.6) return 'technical';
  if (roll < 0.82) return 'rolling';
  return 'stunt';
}

export function courseSectionAt(x: number, seed: number, biome: BiomeId): SectionKind {
  return sectionKind(x, biomeSeed(seed, biome));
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
  const width = (biome === 'desert' ? 9.6 : 8.4) + hash2(index, seed + 13) * 2.2;
  const heightScale = practice ? 0.55 : careerEase ? (biome === 'volcanic' ? 0.5 : 0.7) : biome === 'snow' ? 0.82 : biome === 'desert' ? 0.9 : biome === 'volcanic' ? 1.08 : 1;
  const rawHeight = (0.92 + difficulty * 0.88) * (0.68 + hash2(index, seed + 29) * 0.4) * heightScale;
  const height = Math.min(rawHeight, width * 0.28);
  const t = (local - center) / width;
  if (Math.abs(t) > 1.85) return 0;
  const ramp = Math.exp(-t * t * 0.92);
  let lip = 1;
  if (t > 0.08) {
    const u = clamp((t - 0.08) / 1.62, 0, 1);
    lip = 1 - u * u * (3 - 2 * u);
  }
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
  const section = sectionKind(x, mixed);
  const sectionAmp = section === 'recovery' ? 0.62 : section === 'rhythm' ? 0.88 : section === 'technical' ? 1.04 : section === 'stunt' ? 1.08 : 1;
  const amp = def.hillAmp * (practice ? 0.62 : ease ? 0.82 : 1) * sectionAmp;
  const hills = fbm1D(x * (biome === 'desert' ? 0.02 : 0.028), mixed, 4) * (2.6 + difficulty * 4.1) * amp;
  const rollerGain = section === 'rhythm' ? 1.35 : section === 'recovery' ? 0.45 : 1;
  const rollers = Math.sin(x * (biome === 'desert' ? 0.055 : 0.085) + mixed * 0.0007) * (0.45 + difficulty * 0.7) * amp * rollerGain;
  const detailGain = section === 'technical' ? 1.25 : section === 'recovery' ? 0.4 : 1;
  const detail = fbm1D(x * 0.11, mixed + 19, 2) * (0.18 + difficulty * 0.22) * def.roughness * (practice ? 0.7 : ease ? 0.85 : 1) * detailGain;
  const ice = biome === 'snow' ? Math.max(0, fbm1D(x * 0.07, mixed + 41, 2)) * 0.12 : 0;
  const roots = biome === 'jungle' ? Math.max(0, fbm1D(x * 0.12, mixed + 53, 2)) * 0.1 : 0;
  const jump = section === 'recovery' ? 0 : jumpBump(x, mixed, difficulty, biome, practice, careerEase) * (section === 'stunt' ? 1.08 : 1);
  return BASE_HEIGHT + hills + rollers + detail + ice + roots + jump;
}

function maxSlopeFor(seed: number, biome: BiomeId, mode: ModeId): number {
  const envelope = courseEnvelope(seed, mode, biome);
  if (mode === 'practice') return Math.min(0.62, envelope.maxGrade, BIOMES[biome].maxSlope);
  if (CAREER_SEEDS.has(seed)) return Math.min(0.32, envelope.maxGrade, BIOMES[biome].maxSlope);
  return Math.min(0.3, envelope.maxGrade, BIOMES[biome].maxSlope);
}

function heightAtUnclamped(x: number, seed: number, biome: BiomeId, practice: boolean): number {
  if (x <= 0) return BASE_HEIGHT;
  const blend = smoothstep(8, START_FLAT_DISTANCE, x);
  return lerp(BASE_HEIGHT, rawHeightAt(x, seed, biome, practice), blend);
}

function cacheKey(seed: number, biome: BiomeId, mode: ModeId): string {
  return `${seed}:${biome}:${mode}`;
}

function rememberCache(key: string, samples: number[]): void {
  if (!heightCache.has(key) && heightCache.size >= MAX_CACHE_KEYS) {
    const oldest = heightCache.keys().next().value;
    if (oldest) {
      heightCache.delete(oldest);
      fallbackChunks.delete(oldest);
      stabilizedChunks.delete(oldest);
      crestHold.delete(oldest);
      leaveHold.delete(oldest);
    }
  }
  heightCache.set(key, samples);
}

function chunkMaxSlope(samples: number[], chunkIndex: number): number {
  const start = Math.max(1, Math.floor((chunkIndex * CHUNK_LENGTH) / CLAMP_STEP));
  const end = Math.min(samples.length - 1, Math.ceil(((chunkIndex + 1) * CHUNK_LENGTH) / CLAMP_STEP));
  let max = 0;
  for (let i = start; i <= end; i += 1) {
    max = Math.max(max, Math.abs(samples[i]! - samples[i - 1]!) / CLAMP_STEP);
  }
  return max;
}

function stabilizeChunk(samples: number[], chunkIndex: number, maxSlope: number): boolean {
  if (chunkIndex < 1) return false;
  const start = Math.max(1, Math.floor((chunkIndex * CHUNK_LENGTH) / CLAMP_STEP));
  const end = Math.min(samples.length - 1, Math.ceil(((chunkIndex + 1) * CHUNK_LENGTH) / CLAMP_STEP));
  if (end <= start + 2) return false;
  let changed = chunkMaxSlope(samples, chunkIndex) > maxSlope + 0.001;
  const maxDelta = maxSlope * CLAMP_STEP;
  const maxDownDelta = Math.min(maxSlope, 0.28) * CLAMP_STEP;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    for (let i = start + 1; i < end; i += 1) {
      const prev = samples[i - 1]!;
      const next = samples[i + 1] ?? samples[i]!;
      const slopeDelta = Math.abs((next - samples[i]!) / CLAMP_STEP - (samples[i]! - prev) / CLAMP_STEP);
      if (slopeDelta > 0.48) {
        let averaged = (prev + next) * 0.5;
        if (averaged - prev > maxDelta) averaged = prev + maxDelta;
        if (prev - averaged > maxDownDelta) averaged = prev - maxDownDelta;
        samples[i] = averaged;
        changed = true;
      }
    }
    for (let i = start + 1; i <= end; i += 1) {
      const prev = samples[i - 1]!;
      const delta = samples[i]! - prev;
      if (delta > maxDelta) {
        samples[i] = prev + maxDelta;
        changed = true;
      } else if (delta < -maxDownDelta) {
        samples[i] = prev - maxDownDelta;
        changed = true;
      }
    }
    if (chunkMaxSlope(samples, chunkIndex) <= maxSlope + 0.001) break;
  }
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = start + 1; i < end; i += 1) {
      const prev = samples[i - 1]!;
      const next = samples[i + 1] ?? samples[i]!;
      samples[i] = prev * 0.22 + samples[i]! * 0.56 + next * 0.22;
    }
    for (let i = start + 1; i <= end; i += 1) {
      const prev = samples[i - 1]!;
      const delta = samples[i]! - prev;
      if (delta > maxDelta) samples[i] = prev + maxDelta;
      else if (delta < -maxDownDelta) samples[i] = prev - maxDownDelta;
    }
  }
  return changed;
}

function clampedSamples(seed: number, biome: BiomeId, mode: ModeId, x: number): number[] {
  if (
    recent &&
    recent.seed === seed &&
    recent.biome === biome &&
    recent.mode === mode &&
    recent.samples.length > Math.ceil((x + CHUNK_LENGTH) / CLAMP_STEP)
  ) {
    return recent.samples;
  }
  const key = cacheKey(seed, biome, mode);
  let samples = heightCache.get(key);
  if (!samples) {
    samples = [BASE_HEIGHT];
    rememberCache(key, samples);
  }
  const needed = Math.ceil(Math.max(0, x + CHUNK_LENGTH) / CLAMP_STEP);
  const practice = mode === 'practice';
  const maxSlope = maxSlopeFor(seed, biome, mode);
  const maxUpDelta = maxSlope * CLAMP_STEP;
  const maxDownDelta = Math.min(maxSlope, 0.28) * CLAMP_STEP;
  const maxSlopeStep = 0.042;
  const eased = easedCourse(seed, practice);
  let hold = crestHold.get(key) ?? 0;
  let leave = leaveHold.get(key) ?? 0;
  for (let i = samples.length; i <= needed; i += 1) {
    const sampleX = i * CLAMP_STEP;
    const raw = heightAtUnclamped(sampleX, seed, biome, practice);
    const prev = samples[i - 1]!;
    let next = raw;
    const delta = next - prev;
    if (delta > maxUpDelta) next = prev + maxUpDelta;
    if (delta < -maxDownDelta) next = prev - maxDownDelta;
    if (i >= 2) {
      const prevSlope = (samples[i - 1]! - samples[i - 2]!) / CLAMP_STEP;
      let slope = (next - prev) / CLAMP_STEP;
      const open = !eased && sampleX > OPEN_CREST_FROM;
      if (hold <= 0 && prevSlope > 0.04 && slope < -0.01) hold = open ? OPEN_CREST_HOLD : 18;
      if (hold > 0) {
        next = prev + Math.max(-0.035, Math.min(0.03, slope)) * CLAMP_STEP;
        hold -= 1;
        if (hold === 0 && !open) leave = 22;
      } else if (leave > 0) {
        next = prev + Math.max(-0.12, Math.min(0.08, slope)) * CLAMP_STEP;
        leave -= 1;
      } else {
        const descentOnset = prevSlope > -0.04 && slope < -0.12;
        const climbOnset = prevSlope < -0.04 && slope > 0.12;
        const step = descentOnset || climbOnset ? 0.024 : maxSlopeStep;
        if (slope > prevSlope + step) next = prev + (prevSlope + step) * CLAMP_STEP;
        if (slope < prevSlope - step) next = prev + (prevSlope - step) * CLAMP_STEP;
      }
      const limited = next - prev;
      if (limited > maxUpDelta) next = prev + maxUpDelta;
      if (limited < -maxDownDelta) next = prev - maxDownDelta;
    }
    samples.push(next);
    const completed = Math.floor((i * CLAMP_STEP) / CHUNK_LENGTH) - 1;
    if (completed >= 1) finalizeChunk(key, samples, completed, maxSlope);
  }
  crestHold.set(key, hold);
  leaveHold.set(key, leave);
  recent = { seed, biome, mode, samples };
  return samples;
}

function finalizeChunk(key: string, samples: number[], chunkIndex: number, maxSlope: number): void {
  const done = stabilizedChunks.get(key) ?? new Set<number>();
  if (done.has(chunkIndex)) return;
  const used = fallbackChunks.get(key) ?? new Set<number>();
  if (stabilizeChunk(samples, chunkIndex, maxSlope)) used.add(chunkIndex);
  done.add(chunkIndex);
  fallbackChunks.set(key, used);
  stabilizedChunks.set(key, done);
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

export function chunkUsedFallback(chunkIndex: number, seed: number, biome: BiomeId, mode: ModeId): boolean {
  heightAt(chunkIndex * CHUNK_LENGTH + CHUNK_LENGTH, seed, biome, mode);
  return fallbackChunks.get(cacheKey(seed, biome, mode))?.has(chunkIndex) ?? false;
}

export function heightCacheSize(): number {
  return heightCache.size;
}

export function resetHeightCache(): void {
  recent = null;
  heightCache.clear();
  fallbackChunks.clear();
  stabilizedChunks.clear();
  crestHold.clear();
  leaveHold.clear();
}

export { isIcyPatch } from './surfaces';
