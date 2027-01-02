import { describe, expect, it } from 'vitest';
import { defaultSave, migrateSave, validateSave } from '../../src/storage/schema';
import { SAVE_VERSION } from '../../src/shared/config';
import { CONTRACTS, contractById, contractProgress, releasedContracts, settleContract, type ContractProof } from '../../src/game/uncharted/contracts';
import { MASTERY_CHALLENGES, masteryProgress, settleMastery } from '../../src/game/uncharted/mastery';
import { makeLabConfig, settleLabRun } from '../../src/game/uncharted/lab';
import { decodeShare, encodeShare } from '../../src/game/uncharted/share';
import { EXPEDITION_EXPLORE_GOALS, EXPEDITION_STAGES, chooseExpeditionRoute, expeditionRunCounts, expeditionSeed, startExpedition } from '../../src/game/joy/expedition';
import { makeGhost, trimGhosts } from '../../src/game/progression/ghosts';
import { ghostTimeAtDistance, sectorTimes } from '../../src/game/uncharted/sectors';
import { validateCourse } from '../../src/game/terrain/validate';
import { pickupsForChunk } from '../../src/game/gameplay/pickups';
import { CHUNK_LENGTH } from '../../src/shared/config';
import { encountersForCourse, jumpsFromEncounters } from '../../src/game/joy/director';
import { RACE_REVIVAL_SECONDS } from '../../src/game/race/config';
import { canBuyPaint } from '../../src/game/gameplay/economy';

const proof = (partial: Partial<ContractProof> = {}): ContractProof => ({
  finished: true,
  fuelLeft: 40,
  fuelCapacity: 100,
  cleanLandings: 2,
  peakAir: 1,
  coins: 6,
  distance: 320,
  elapsed: 22,
  hardLandings: 0,
  cargo: 100,
  vehicleId: 'ridge-runner',
  biome: 'countryside',
  mode: 'challenge',
  weather: 'Clear',
  night: false,
  ...partial,
});

describe('V15 Project Uncharted', () => {
  it('migrates version 9 saves to the current version without losing joy progress', () => {
    const save = defaultSave();
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.version).toBe(11);
    const migrated = migrateSave({ ...save, version: 9, uncharted: undefined, currency: 44, joy: { ...save.joy, onboardingDismissed: true } });
    expect(migrated.version).toBe(11);
    expect(migrated.currency).toBe(44);
    expect(migrated.joy.onboardingDismissed).toBe(true);
    expect(migrated.uncharted.contracts).toEqual([]);
  });

  it('releases all ten contracts on validated courses', () => {
    expect(releasedContracts().map((item) => item.id)).toEqual([
      'fuel-crisis',
      'giant-leap',
      'perfect-driver',
      'mountain-rescue',
      'fragile-cargo',
      'storm-escape',
      'collector',
      'against-all-odds',
      'night-expedition',
      'survivor',
    ]);
    for (const contract of releasedContracts()) {
      expect(validateCourse(contract.seed, contract.biome, contract.mode, 12).ok).toBe(true);
    }
    expect(CONTRACTS).toHaveLength(10);
    const leap = contractById('giant-leap')!;
    const jumps = jumpsFromEncounters(
      encountersForCourse(leap.seed, leap.biome, leap.mode, { distance: 320, allowJumps: true }),
      leap.seed,
      leap.mode,
    );
    expect(jumps.length).toBeGreaterThan(1);
    expect(jumpsFromEncounters(encountersForCourse(leap.seed, leap.biome, leap.mode, { distance: 320 }), leap.seed, leap.mode)).toHaveLength(0);
    const landings = contractById('perfect-driver')!;
    expect(
      jumpsFromEncounters(
        encountersForCourse(landings.seed, landings.biome, landings.mode, { distance: 320, allowJumps: true }),
        landings.seed,
        landings.mode,
      ).length,
    ).toBeGreaterThan(0);
    const collector = contractById('collector')!;
    let coins = 0;
    for (let chunk = 1; chunk * CHUNK_LENGTH < 320; chunk += 1) {
      coins += pickupsForChunk(chunk, collector.seed, collector.biome, collector.mode).filter((item) => item.kind === 'coin').length;
    }
    expect(coins).toBeGreaterThanOrEqual(collector.need);
    const rescue = contractById('mountain-rescue')!;
    expect(contractProgress(rescue, proof({ biome: 'snow', weather: 'Clear', cargo: 100 })).cleared).toBe(false);
    expect(contractProgress(rescue, proof({ biome: 'snow', weather: 'Haze', cargo: 68 })).cleared).toBe(false);
    expect(contractProgress(rescue, proof({ biome: 'snow', weather: 'Haze', cargo: 70 })).cleared).toBe(true);
    const cargo = contractById('fragile-cargo')!;
    expect(cargo.need).toBe(85);
    expect(contractProgress(cargo, proof({ biome: 'desert', cargo: 85 })).cleared).toBe(true);
    expect(contractProgress(cargo, proof({ biome: 'desert', cargo: 84 })).cleared).toBe(false);
    expect(contractProgress(cargo, proof({ biome: 'desert', cargo: 68 })).cleared).toBe(false);
    expect(contractById('against-all-odds')?.stock).toBe(true);
    expect(contractById('night-expedition')?.night).toBe(true);
  });

  it('pays a contract once and ignores a mismatched run', () => {
    const def = contractById('fuel-crisis')!;
    const save = defaultSave();
    const miss = settleContract(save, def, proof({ fuelLeft: 10 }));
    expect(miss.cleared).toBe(false);
    expect(miss.save.currency).toBe(0);
    const first = settleContract(save, def, proof({ fuelLeft: 40 }));
    expect(first.cleared).toBe(true);
    expect(first.coins).toBe(def.coins);
    const second = settleContract(first.save, def, proof({ fuelLeft: 50 }));
    expect(second.coins).toBe(0);
    expect(second.cleared).toBe(true);
    expect(second.save.currency).toBe(def.coins);
    const failedReplay = settleContract(first.save, def, proof({ finished: false, fuelLeft: 4 }));
    expect(failedReplay.cleared).toBe(false);
    expect(failedReplay.coins).toBe(0);
    expect(contractProgress(def, proof({ finished: false, fuelLeft: 80 })).cleared).toBe(false);
    expect(def.startFuelRatio).toBe(0.56);
    expect(def.skipFuelPickups).toBe(true);
    expect(contractProgress(def, proof({ fuelLeft: 11 })).cleared).toBe(false);
    expect(contractProgress(def, proof({ fuelLeft: 12 })).cleared).toBe(true);
  });

  it('keeps hatch clock mastery beatable after a Rush gold run', () => {
    const def = MASTERY_CHALLENGES.find((item) => item.id === 'modern-rally-precision')!;
    expect(def.need).toBe(28);
    const proof = {
      finished: true,
      stuntChains: 0,
      cleanLandings: 5,
      peakAir: 0.4,
      fuelLeft: 40,
      fuelCapacity: 90,
      cargo: 80,
      elapsed: 27.1,
      vehicleId: 'modern-rally' as const,
      biome: 'countryside' as const,
      mode: 'time-trial' as const,
    };
    expect(masteryProgress(def, proof).cleared).toBe(true);
    expect(masteryProgress(def, { ...proof, elapsed: 29.2 }).cleared).toBe(false);
  });

  it('clears bike mastery from two clean landings, not an unreachable stunt-chain count', () => {
    const def = MASTERY_CHALLENGES.find((item) => item.id === 'bike-stunts')!;
    const proof = {
      finished: true,
      stuntChains: 0,
      cleanLandings: 2,
      peakAir: 0.48,
      fuelLeft: 40,
      fuelCapacity: 78,
      cargo: 100,
      elapsed: 24,
      vehicleId: 'dirt-bike' as const,
      biome: 'countryside' as const,
      mode: 'challenge' as const,
    };
    expect(masteryProgress(def, proof).cleared).toBe(true);
    expect(masteryProgress(def, { ...proof, cleanLandings: 1 }).cleared).toBe(false);
  });

  it('keeps mastery rewards cosmetic and idempotent', () => {
    const def = MASTERY_CHALLENGES.find((item) => item.id === 'jeep-finish')!;
    const save = defaultSave();
    const miss = settleMastery(save, def, {
      finished: false,
      stuntChains: 0,
      cleanLandings: 0,
      peakAir: 0,
      fuelLeft: 10,
      fuelCapacity: 100,
      cargo: 100,
      elapsed: 20,
      vehicleId: 'ridge-runner',
      biome: 'countryside',
      mode: 'challenge',
    });
    expect(miss.cleared).toBe(false);
    const first = settleMastery(save, def, {
      finished: true,
      stuntChains: 0,
      cleanLandings: 1,
      peakAir: 0.4,
      fuelLeft: 40,
      fuelCapacity: 100,
      cargo: 100,
      elapsed: 22,
      vehicleId: 'ridge-runner',
      biome: 'countryside',
      mode: 'challenge',
    });
    expect(first.cleared).toBe(true);
    expect(first.save.cosmetics.unlockedPaints).toContain('ridge');
    expect(first.save.trophies).toContain('mastery-jeep');
    const second = settleMastery(first.save, def, {
      finished: true,
      stuntChains: 0,
      cleanLandings: 1,
      peakAir: 0.4,
      fuelLeft: 40,
      fuelCapacity: 100,
      cargo: 100,
      elapsed: 21,
      vehicleId: 'ridge-runner',
      biome: 'countryside',
      mode: 'challenge',
    });
    expect(second.save.cosmetics.unlockedPaints.filter((id) => id === 'ridge')).toHaveLength(1);
    expect(canBuyPaint(defaultSave(), 'ridge')).toBe(false);
    expect(masteryProgress(def, { finished: true, stuntChains: 0, cleanLandings: 0, peakAir: 0, fuelLeft: 1, fuelCapacity: 1, cargo: 100, elapsed: 1, vehicleId: 'dirt-bike', biome: 'countryside', mode: 'challenge' }).cleared).toBe(false);
  });

  it('validates Lab courses, share strings, and separate records', () => {
    const made = makeLabConfig({ biome: 'countryside', mode: 'challenge', seed: 42, weather: 'gust', gravity: 'light', hazards: true, powerUps: false });
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    const encoded = encodeShare(made.config);
    expect(encoded.startsWith('SRU1.')).toBe(true);
    const decoded = decodeShare(encoded);
    expect(decoded.ok).toBe(true);
    expect(decodeShare('javascript:alert(1)').ok).toBe(false);
    expect(decodeShare('SRU1.%%%%').ok).toBe(false);
    expect(makeLabConfig({ biome: 'countryside', mode: 'challenge', seed: 42, powerUps: true }).ok).toBe(true);
    const save = defaultSave();
    const crashed = settleLabRun(save, made.config, 'ridge-runner', 180, 12, false);
    expect(crashed.currency).toBe(0);
    const settled = settleLabRun(crashed, made.config, 'ridge-runner', 320, 24, true);
    expect(settled.currency).toBe(12);
    expect(settled.records).toEqual(save.records);
    const again = settleLabRun(settled, made.config, 'ridge-runner', 320, 22, true);
    expect(again.currency).toBe(12);
    expect(validateSave(again).uncharted.labRecords[`${made.config.id}:ridge-runner`]?.bestTime).toBe(22);
  });

  it('adds an exploration route to every expedition stage without changing revival', () => {
    expect(EXPEDITION_STAGES.every((stage) => stage.routes.some((route) => route.id === 'explore'))).toBe(true);
    const save = defaultSave();
    expect(expeditionSeed(save, 'explore')).not.toBe(expeditionSeed(save, 'safe'));
    expect(expeditionSeed(save, 'explore')).not.toBe(expeditionSeed(save, 'bold'));
    expect(RACE_REVIVAL_SECONDS).toBe(1);
    const started = chooseExpeditionRoute(startExpedition(save, 'ridge-runner'), 'explore');
    const trip = { stageIndex: 0, routeId: 'explore' as const, mode: 'adventure' as const, biome: 'countryside' as const };
    expect(expeditionRunCounts(started, trip, { mode: 'adventure', biome: 'countryside', finished: false, goalsCleared: 1 })).toBe(false);
    expect(expeditionRunCounts(started, trip, { mode: 'adventure', biome: 'countryside', finished: false, goalsCleared: EXPEDITION_EXPLORE_GOALS })).toBe(true);
  });

  it('keeps Lab ghosts from pushing personal-best ghosts out of storage', () => {
    const sample = [{ t: 0, x: 6, y: 1, pitch: 0 }, { t: 1, x: 16, y: 1, pitch: 0 }];
    const ghosts: Record<string, ReturnType<typeof makeGhost>> = {};
    for (let i = 0; i < 12; i += 1) {
      ghosts[`countryside:challenge:ridge-runner:${i}:g8`] = makeGhost({ seed: i, biome: 'countryside', mode: 'challenge', vehicleId: 'ridge-runner', tuning: 'balanced' }, sample);
    }
    ghosts['lab:countryside:challenge:ridge-runner:42:g8'] = makeGhost({ seed: 42, biome: 'countryside', mode: 'challenge', vehicleId: 'ridge-runner', tuning: 'balanced' }, sample);
    const trimmed = trimGhosts(ghosts);
    expect(Object.keys(trimmed).filter((key) => !key.startsWith('lab:'))).toHaveLength(12);
    expect(trimmed['lab:countryside:challenge:ridge-runner:42:g8']).toBeTruthy();
  });

  it('compares ghost sectors from bounded samples', () => {
    const samples = [
      { t: 0, x: 6, y: 1, pitch: 0 },
      { t: 4, x: 86, y: 1, pitch: 0 },
      { t: 8, x: 166, y: 1, pitch: 0 },
      { t: 12, x: 246, y: 1, pitch: 0 },
      { t: 16, x: 326, y: 1, pitch: 0 },
    ];
    expect(sectorTimes(samples, 320)).toEqual([4, 8, 12]);
    expect(ghostTimeAtDistance(samples, 80)).toBe(4);
  });
});
