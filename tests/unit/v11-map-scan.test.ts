import { describe, expect, it } from 'vitest';
import { CHUNK_LENGTH, DEFAULT_SEED } from '../../src/shared/config';
import { courseSeed } from '../../src/game/core/Game';
import { pickupsForChunk } from '../../src/game/gameplay/pickups';
import { finishX, RACE_MAX_DISTANCE } from '../../src/game/race/config';
import { safeRespawnX, safeRespawnY } from '../../src/game/race/revival';
import { defaultRaceSeed } from '../../src/game/race/seed';
import { chunksCoveringDistance } from '../../src/game/terrain/chunks';
import { heightAt, resetHeightCache, slopeAt } from '../../src/game/terrain/height';
import { obstaclesForChunk } from '../../src/game/terrain/obstacles';
import { validateCourse } from '../../src/game/terrain/validate';
import type { BiomeId, ModeId } from '../../src/shared/types';

const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const MODES: ModeId[] = ['adventure', 'challenge', 'time-trial', 'practice', 'race'];

describe('V11 map scan', () => {
  it('scans 10 km validation, revival, pickups, water, and finish placement', () => {
    const findings: string[] = [];
    for (const biome of BIOME_IDS) {
      for (const mode of MODES) {
        const seeds =
          mode === 'race'
            ? [defaultRaceSeed(biome), defaultRaceSeed(biome) + 17, 99, 2026]
            : [courseSeed(DEFAULT_SEED, biome, mode), 99, 2026];
        for (const seed of seeds) {
          resetHeightCache();
          const chunks = mode === 'race' ? chunksCoveringDistance(RACE_MAX_DISTANCE) : chunksCoveringDistance(2000);
          const result = validateCourse(seed, biome, mode, chunks);
          if (!result.ok) {
            findings.push(`validate ${biome} ${mode} ${seed} ${result.issues[0]?.reason}@${result.issues[0]?.chunkIndex}`);
          }
          for (let chunk = 1; chunk < Math.min(chunks, 80); chunk += 1) {
            for (const pickup of pickupsForChunk(chunk, seed, biome, mode)) {
              const slope = Math.abs(slopeAt(pickup.x, seed, 0.4, biome, mode));
              if (slope > 0.72) findings.push(`pickup slope ${biome} ${mode} ${seed} x=${pickup.x.toFixed(1)} ${slope.toFixed(2)}`);
              if (pickup.y < heightAt(pickup.x, seed, biome, mode) + 0.7) {
                findings.push(`pickup buried ${biome} ${mode} ${seed} x=${pickup.x.toFixed(1)}`);
              }
              for (const obstacle of obstaclesForChunk(chunk, seed, biome, mode)) {
                if (obstacle.solid && Math.abs(pickup.x - obstacle.x) < 1.15) {
                  findings.push(`pickup overlap ${biome} ${mode} ${seed} x=${pickup.x.toFixed(1)} ${obstacle.kind}`);
                }
              }
            }
          }
        }
      }
      const raceSeed = defaultRaceSeed(biome);
      for (let progress = 0; progress <= 10000; progress += 250) {
        const x = safeRespawnX(progress, raceSeed, biome, 'race');
        const y = safeRespawnY(x, raceSeed, biome, 'race', false);
        const slope = Math.abs(slopeAt(x, raceSeed, 0.5, biome, 'race'));
        if (!Number.isFinite(x) || !Number.isFinite(y)) findings.push(`revival nan ${biome} ${progress}`);
        if (y <= heightAt(x, raceSeed, biome, 'race')) findings.push(`revival buried ${biome} ${progress}`);
        if (slope > 0.42) findings.push(`revival slope ${biome} p=${progress} x=${x.toFixed(1)} ${slope.toFixed(2)}`);
      }
      for (const distance of [1000, 2500, 5000, 10000]) {
        const x = finishX(distance);
        const y = heightAt(x, raceSeed, biome, 'race');
        const slope = Math.abs(slopeAt(x, raceSeed, 0.5, biome, 'race'));
        if (!Number.isFinite(y)) findings.push(`finish nan ${biome} ${distance}`);
        if (slope > 0.42) findings.push(`finish slope ${biome} ${distance} ${slope.toFixed(2)}`);
      }
      if (biome === 'jungle' || biome === 'volcanic') {
        for (let x = 8; x < 4000; x += 8) {
          let minY = heightAt(x, raceSeed, biome, 'race');
          for (let dx = -16; dx <= 40; dx += 4) minY = Math.min(minY, heightAt(x + dx, raceSeed, biome, 'race'));
          const waterY = minY - 1.35;
          for (let dx = -16; dx <= 40; dx += 1) {
            const terrain = heightAt(x + dx, raceSeed, biome, 'race');
            if (terrain < waterY + 0.05) findings.push(`water clip ${biome} x=${(x + dx).toFixed(1)} terrain=${terrain.toFixed(2)} water=${waterY.toFixed(2)}`);
          }
        }
      }
      for (let chunk = 0; chunk < 40; chunk += 1) {
        const seam = heightAt(chunk * CHUNK_LENGTH, raceSeed, biome, 'race');
        const next = heightAt((chunk + 1) * CHUNK_LENGTH, raceSeed, biome, 'race');
        if (!Number.isFinite(seam) || !Number.isFinite(next)) findings.push(`seam nan ${biome} ${chunk}`);
      }
    }
    expect(findings.slice(0, 40), findings.slice(0, 40).join(' | ')).toEqual([]);
  }, 180000);
});
