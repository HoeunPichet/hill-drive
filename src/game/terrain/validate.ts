import { CHUNK_LENGTH } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { pickupsForChunk } from '../gameplay/pickups';
import { chunkSeamHeights } from './mesh';
import { courseEnvelope, BLOCKER_FIXTURE } from './envelopes';
import { chunkUsedFallback, heightAt, slopeAt } from './height';
import { obstacleIsFair, obstaclesForChunk } from './obstacles';

export interface ChunkIssue {
  chunkIndex: number;
  reason: string;
}

export interface ChunkValidation {
  ok: boolean;
  fallback: boolean;
  issues: ChunkIssue[];
}

export function validateChunk(
  chunkIndex: number,
  seed: number,
  biome: BiomeId,
  mode: ModeId = 'adventure',
): ChunkValidation {
  const envelope = courseEnvelope(seed, mode, biome);
  const issues: ChunkIssue[] = [];
  const start = chunkIndex * CHUNK_LENGTH;
  const end = start + CHUNK_LENGTH;
  heightAt(end, seed, biome, mode);
  const seam = chunkSeamHeights(chunkIndex, seed, biome, mode);
  const next = chunkSeamHeights(chunkIndex + 1, seed, biome, mode);
  if (Math.abs(seam.right - next.left) > 1e-6) {
    issues.push({ chunkIndex, reason: 'seam mismatch' });
  }
  let prev = heightAt(start, seed, biome, mode);
  for (let x = start + 0.5; x <= end; x += 0.5) {
    const y = heightAt(x, seed, biome, mode);
    const grade = Math.abs(y - prev) / 0.5;
    const down = y < prev;
    if (grade > (down ? Math.min(envelope.maxGrade, 0.28) : envelope.maxGrade) + 0.04) {
      issues.push({ chunkIndex, reason: `grade ${grade.toFixed(2)}` });
      break;
    }
    const curvature = Math.abs(slopeAt(x, seed, 0.5, biome, mode) - slopeAt(x - 0.5, seed, 0.5, biome, mode));
    if (curvature > envelope.maxCurvature + 0.04) {
      issues.push({ chunkIndex, reason: `curvature ${curvature.toFixed(2)}` });
      break;
    }
    if (x >= start + 2) {
      const approach = slopeAt(x - 1.6, seed, 0.4, biome, mode);
      const leave = slopeAt(x + 1.1, seed, 0.4, biome, mode);
      if (approach > 0.34 && leave < -0.28) {
        issues.push({ chunkIndex, reason: `jump lip ${approach.toFixed(2)}/${leave.toFixed(2)}` });
        break;
      }
      const valley = slopeAt(x - 2.2, seed, 0.4, biome, mode);
      const climb = slopeAt(x + 1.2, seed, 0.4, biome, mode);
      if (valley < -0.24 && climb > 0.3) {
        issues.push({ chunkIndex, reason: `valley kicker ${valley.toFixed(2)}/${climb.toFixed(2)}` });
        break;
      }
    }
    prev = y;
  }
  for (const obstacle of obstaclesForChunk(chunkIndex, seed, biome, mode)) {
    if (!obstacleIsFair(obstacle, seed, biome, mode)) {
      issues.push({ chunkIndex, reason: `unfair ${obstacle.kind}` });
    }
    if (obstacle.solid && obstacle.rise > envelope.maxObstacleRise + 0.02) {
      issues.push({ chunkIndex, reason: `obstacle rise ${obstacle.rise.toFixed(2)}` });
    }
  }
  return {
    ok: issues.length === 0,
    fallback: chunkUsedFallback(chunkIndex, seed, biome, mode),
    issues,
  };
}

export function validateCourse(
  seed: number,
  biome: BiomeId,
  mode: ModeId,
  chunks: number,
): ChunkValidation {
  const issues: ChunkIssue[] = [];
  let fallback = false;
  for (let chunk = 0; chunk < chunks; chunk += 1) {
    const result = validateChunk(chunk, seed, biome, mode);
    fallback = fallback || result.fallback;
    issues.push(...result.issues);
  }
  issues.push(...fuelIssues(seed, biome, mode, chunks));
  return { ok: issues.length === 0, fallback, issues };
}

export function fuelIssues(seed: number, biome: BiomeId, mode: ModeId, chunks: number): ChunkIssue[] {
  const envelope = courseEnvelope(seed, mode, biome);
  const issues: ChunkIssue[] = [];
  let lastFuelX = 0;
  for (let chunk = 1; chunk < chunks; chunk += 1) {
    const fuel = pickupsForChunk(chunk, seed, biome, mode).find((item) => item.kind === 'fuel');
    if (!fuel) continue;
    if (Math.abs(slopeAt(fuel.x, seed, 0.4, biome, mode)) > 0.72) {
      issues.push({ chunkIndex: chunk, reason: 'fuel on steep slope' });
    }
    if (fuel.x - lastFuelX > envelope.fuelGap) {
      issues.push({ chunkIndex: chunk, reason: `fuel gap ${(fuel.x - lastFuelX).toFixed(0)}` });
    }
    lastFuelX = fuel.x;
  }
  const endX = chunks * CHUNK_LENGTH;
  if (endX - lastFuelX > envelope.fuelGap) {
    issues.push({ chunkIndex: chunks - 1, reason: 'fuel gap at course end' });
  }
  return issues;
}

export function blockerFixtureGrade(): number {
  return BLOCKER_FIXTURE.rise / BLOCKER_FIXTURE.run;
}
