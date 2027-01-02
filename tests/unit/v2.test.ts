import { describe, expect, it } from 'vitest';
import { GENERATOR_VERSION } from '../../src/game/terrain/biomes';
import { applyUpgrades, VEHICLES } from '../../src/shared/config';
import { defaultSave, migrateSave } from '../../src/storage/schema';
import { settleRun } from '../../src/game/gameplay/economy';
import { CAREER_CHALLENGES, challengeUnlocked, evaluateChallenge } from '../../src/game/progression/career';
import { localDateKey, rotationChallenge, rotationHistory } from '../../src/game/progression/rotation';
import { selectRotation } from '../../src/game/gameplay/economy';
import { ROTATION_REWARD } from '../../src/shared/config';
import { BIOME_ICONS, ICON_PATHS, MODE_ICONS, UPGRADE_ICONS, VEHICLE_ICONS } from '../../src/app/icons';
import { BIOMES } from '../../src/game/terrain/biomes';
import { MODES } from '../../src/game/modes/modes';
import { existsSync, readFileSync } from 'node:fs';
import { isCompatibleGhost, makeGhost } from '../../src/game/progression/ghosts';
import { createAdaptive, stepAdaptive } from '../../src/game/rendering/adaptive';
import { obstaclesForChunk, obstacleIsFair } from '../../src/game/terrain/obstacles';
import { boundedGrip, surfaceAt, SURFACES } from '../../src/game/terrain/surfaces';
import { heightAt } from '../../src/game/terrain/height';

const v2Fixture = {
  version: 2,
  currency: 120,
  upgrades: { engine: 2, grip: 1, suspension: 1, fuel: 3 },
  unlockedVehicles: ['ridge-runner', 'summit-buggy'],
  selectedVehicle: 'summit-buggy',
  bestDistance: 260,
  settings: { masterVolume: 0.4, mute: false, quality: 'medium', cameraShake: false, reducedMotion: true, controlLayout: 'arrows' },
  lastSettledRunId: 'run-v2',
  selectedBiome: 'desert',
  selectedMode: 'challenge',
  unlockedBiomes: ['countryside', 'desert', 'snow'],
  cosmetics: { paint: 'ember', wheels: 'rally', unlockedPaints: ['stock', 'ember'], unlockedWheels: ['stock', 'rally'] },
  records: { 'desert:challenge': { bestDistance: 320, bestTime: 40, medal: 'silver' } },
  achievements: ['first-ride'],
};

describe('v2 surfaces and practice', () => {
  it('keeps surface grip bounded and deterministic', () => {
    expect(surfaceAt(80, 9, 'desert')).toBe(surfaceAt(80, 9, 'desert'));
    expect(SURFACES.ice.grip).toBeLessThan(SURFACES.grass.grip);
    expect(boundedGrip(0.2)).toBe(0.55);
    expect(boundedGrip(2)).toBe(1.15);
  });

  it('makes the practice course gentler than adventure', () => {
    const adventure = Math.abs(heightAt(120, 7, 'countryside', 'adventure') - heightAt(80, 7, 'countryside', 'adventure'));
    const practice = Math.abs(heightAt(120, 7, 'countryside', 'practice') - heightAt(80, 7, 'countryside', 'practice'));
    expect(practice).toBeLessThanOrEqual(adventure + 0.01);
  });
});

describe('tuning and career', () => {
  it('keeps tuning presets bounded and upgrade-preserving', () => {
    const base = applyUpgrades(VEHICLES['ridge-runner'], { engine: 2, grip: 1, suspension: 1, brakes: 1, fuel: 1 }, 'balanced');
    const climb = applyUpgrades(VEHICLES['ridge-runner'], { engine: 2, grip: 1, suspension: 1, brakes: 1, fuel: 1 }, 'climbing');
    const speed = applyUpgrades(VEHICLES['ridge-runner'], { engine: 2, grip: 1, suspension: 1, brakes: 1, fuel: 1 }, 'speed');
    expect(climb.engineForce).toBeGreaterThan(base.engineForce);
    expect(speed.maxSpeed).toBeGreaterThan(base.maxSpeed);
    expect(climb.maxSpeed).toBeLessThan(base.maxSpeed);
  });

  it('validates twelve career challenges with no dead-end starter path', () => {
    expect(CAREER_CHALLENGES).toHaveLength(12);
    const save = defaultSave();
    expect(challengeUnlocked(save, CAREER_CHALLENGES[0]!)).toBe(true);
    const first = evaluateChallenge(CAREER_CHALLENGES[0]!, {
      finished: true,
      distance: 180,
      elapsed: 20,
      cleanLandings: 0,
      fuelLeft: 40,
    });
    expect(first.complete).toBe(true);
  });

  it('settles career rewards once and ignores practice payouts', () => {
    const save = { ...defaultSave(), selectedChallenge: 'intro-ridge' };
    const once = settleRun(save, 'career-1', 10, 180, {
      biome: 'countryside',
      mode: 'challenge',
      elapsed: 20,
      medal: 'gold',
      finished: true,
      challengeId: 'intro-ridge',
      fuelLeft: 30,
      practice: false,
    });
    const twice = settleRun(once, 'career-1', 10, 180, { challengeId: 'intro-ridge', finished: true, elapsed: 20 });
    expect(once.career.completed).toContain('intro-ridge');
    expect(once.currency).toBe(10 + CAREER_CHALLENGES[0]!.reward);
    expect(twice.currency).toBe(once.currency);
    const practice = settleRun(defaultSave(), 'p1', 40, 90, { mode: 'practice', practice: true });
    expect(practice.currency).toBe(0);
  });
});

describe('obstacles, ghosts, adaptive quality, migration', () => {
  it('places fair obstacles only after the opening chunks', () => {
    expect(obstaclesForChunk(0, 3, 'countryside')).toEqual([]);
    const later = obstaclesForChunk(4, 11, 'volcanic');
    for (const obstacle of later) {
      expect(obstacleIsFair(obstacle, 11, 'volcanic', 'adventure')).toBe(true);
    }
  });

  it('rejects incompatible ghost recordings', () => {
    const ghost = makeGhost(
      { seed: 1, biome: 'countryside', mode: 'challenge', vehicleId: 'ridge-runner', tuning: 'balanced' },
      [
        { t: 0, x: 6, y: 6, pitch: 0 },
        { t: 0.1, x: 7, y: 6, pitch: 0 },
      ],
    );
    expect(isCompatibleGhost(ghost, { seed: 1, biome: 'countryside', mode: 'challenge', vehicleId: 'ridge-runner', tuning: 'balanced' })).toBe(true);
    expect(isCompatibleGhost({ ...ghost, generatorVersion: 1 }, { seed: 1, biome: 'countryside', mode: 'challenge', vehicleId: 'ridge-runner', tuning: 'balanced' })).toBe(false);
  });

  it('drops adaptive quality under sustained slow frames and respects override', () => {
    let state = createAdaptive('high');
    for (let i = 0; i < 55; i += 1) state = stepAdaptive(state, 30, 0.1, true, 'high');
    expect(state.quality).toBe('medium');
    const manual = stepAdaptive(state, 30, 0.1, false, 'low');
    expect(manual.quality).toBe('low');
  });

  it('migrates a version 2 fixture without losing progress', () => {
    const save = migrateSave(v2Fixture);
    expect(save.version).toBe(11);
    expect(save.currency).toBe(120);
    expect(save.upgrades.engine).toBe(2);
    expect(save.upgrades.brakes).toBe(0);
    expect(save.selectedVehicle).toBe('summit-buggy');
    expect(save.cosmetics.paint).toBe('ember');
    expect(save.selectedBiome).toBe('desert');
    expect(save.bestDistance).toBe(260);
    expect(save.records[`desert:challenge:g${GENERATOR_VERSION}`]?.bestDistance).toBe(320);
  });
});

describe('rotation, assets, and career settlement extras', () => {
  it('picks a stable daily challenge and keeps a seven-day history', () => {
    expect(rotationChallenge('2026-12-30').id).toBe(rotationChallenge('2026-12-30').id);
    expect(rotationHistory('2026-12-30')).toHaveLength(7);
    expect(localDateKey(new Date(2026, 11, 30))).toBe('2026-12-30');
  });

  it('awards a daily reward once per date and ignores clock rollback', () => {
    const dateKey = '2026-12-30';
    const challenge = rotationChallenge(dateKey);
    const save = selectRotation(defaultSave(), dateKey);
    const first = settleRun(save, 'rot-1', 10, challenge.finishDistance ?? 200, {
      biome: challenge.biome,
      mode: challenge.mode,
      elapsed: 12,
      finished: true,
      challengeId: challenge.id,
      fuelLeft: 40,
      cleanLandings: 4,
      rotationDate: dateKey,
    });
    const second = settleRun(first, 'rot-2', 10, challenge.finishDistance ?? 200, {
      biome: challenge.biome,
      mode: challenge.mode,
      elapsed: 12,
      finished: true,
      challengeId: challenge.id,
      fuelLeft: 40,
      cleanLandings: 4,
      rotationDate: dateKey,
    });
    expect(first.currency).toBe(10 + ROTATION_REWARD);
    expect(first.career.completed).toEqual([]);
    expect(second.currency).toBe(first.currency + 10);
    expect(first.rotationClaimed).toContain(dateKey);
  });

  it('covers shipped catalogs with original icons and a local favicon', () => {
    for (const id of Object.keys(VEHICLES)) expect(VEHICLE_ICONS[id]).toBeTruthy();
    for (const id of Object.keys(BIOMES)) expect(BIOME_ICONS[id]).toBeTruthy();
    for (const id of Object.keys(MODES)) expect(MODE_ICONS[id]).toBeTruthy();
    for (const id of ['engine', 'grip', 'suspension', 'brakes', 'fuel']) expect(UPGRADE_ICONS[id]).toBeTruthy();
    for (const [name, path] of Object.entries(ICON_PATHS)) {
      expect(path.length).toBeGreaterThan(8);
      expect(name).not.toMatch(/emoji/i);
    }
    expect(existsSync('public/favicon.svg')).toBe(true);
    expect(readFileSync('public/favicon.svg', 'utf8')).toContain('<svg');
  });
});
