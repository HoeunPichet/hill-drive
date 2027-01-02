import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, achievementHasProgress, achievementProgress, nearestAchievements } from '../../src/game/progression/achievements';
import { bestBefore, longestDrive, parseRecordKey, recordList } from '../../src/game/progression/profile';
import { giveBackSelection, takeSelection } from '../../src/game/play/selection';
import { createAdaptive, stepAdaptive } from '../../src/game/rendering/adaptive';
import { recordKey } from '../../src/game/terrain/biomes';
import { makeLabConfig } from '../../src/game/uncharted/lab';
import { runSplits } from '../../src/game/uncharted/sectors';
import { defaultSave, migrateSave } from '../../src/storage/schema';
import type { GhostSample, SaveData } from '../../src/shared/types';

const best = (distance: number, time: number | null = null) => ({ bestDistance: distance, bestTime: time, medal: 'none' as const });

describe('borrowed selection', () => {
  const save: SaveData = { ...defaultSave(), unlockedVehicles: ['ridge-runner', 'dirt-bike'], selectedVehicle: 'dirt-bike' };

  it('gives the own vehicle, place, and mode back', () => {
    const own = takeSelection(save);
    const borrowed: SaveData = { ...save, selectedVehicle: 'ridge-runner', selectedMode: 'challenge', currency: 90 };
    const back = giveBackSelection(borrowed, own);
    expect(takeSelection(back)).toEqual(own);
    expect(back.currency, 'earnings stay').toBe(90);
    expect(giveBackSelection(borrowed, null)).toBe(borrowed);
  });

  it('never selects something that is locked', () => {
    const back = giveBackSelection(defaultSave(), { selectedVehicle: 'monster-truck', selectedBiome: 'volcanic', selectedMode: 'adventure' });
    expect(back.selectedVehicle).toBe('ridge-runner');
    expect(back.selectedBiome).toBe('countryside');
  });
});

describe('records', () => {
  const save = migrateSave({
    ...defaultSave(),
    bestDistance: 900,
    records: {
      [recordKey('countryside', 'adventure', 'ridge-runner')]: best(900),
      [recordKey('countryside', 'challenge', 'ridge-runner')]: best(320, 24.2),
    },
  });

  it('names the vehicle and place of the longest drive from the drive itself', () => {
    const longest = longestDrive({ ...save, selectedVehicle: 'dirt-bike', selectedBiome: 'snow' });
    expect(longest).toMatchObject({ distance: 900, vehicleId: 'ridge-runner', biome: 'countryside' });
  });

  it('lists a record once, with its own mode and vehicle', () => {
    const rows = recordList(save);
    expect(rows.every((row) => row.vehicleId === 'ridge-runner')).toBe(true);
    expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length);
    for (const row of rows) expect(parseRecordKey(row.key)).not.toBeNull();
    expect(bestBefore(save, 'countryside', 'challenge', 'ridge-runner')?.record.bestTime).toBe(24.2);
    expect(bestBefore(save, 'desert', 'challenge', 'ridge-runner')).toBeNull();
  });
});

describe('achievement guidance', () => {
  it('recommends open achievements that are partly done, closest first', () => {
    const save = { ...defaultSave(), stats: { ...defaultSave().stats, bestFlow: 36, runs: 4 } };
    const near = nearestAchievements(save);
    expect(near.length).toBeGreaterThan(0);
    expect(near.length).toBeLessThanOrEqual(3);
    const shares = near.map(({ item, progress }) => progress / item.target);
    expect([...shares].sort((a, b) => b - a)).toEqual(shares);
    expect(shares.every((share) => share > 0 && share < 1)).toBe(true);
  });

  it('moves the Flow bar with the best Flow, and hides bars that cannot move', () => {
    const flow = ACHIEVEMENTS.find((item) => item.id === 'flow-peak')!;
    expect(achievementHasProgress(flow)).toBe(true);
    expect(achievementProgress({ ...defaultSave(), stats: { ...defaultSave().stats, bestFlow: 31 } }, flow)).toBe(31);
  });
});

describe('Summit Lab seeds', () => {
  it('refuses a seed outside the range and keeps one inside it', () => {
    for (const seed of [-5, 0, 100000, Number.NaN]) expect(makeLabConfig({ biome: 'countryside', mode: 'challenge', seed }).ok, String(seed)).toBe(false);
    const made = makeLabConfig({ biome: 'countryside', mode: 'challenge', seed: 42 });
    expect(made.ok && made.config.seed).toBe(42);
  });
});

describe('adaptive quality', () => {
  const run = (state: ReturnType<typeof createAdaptive>, frameMs: number, seconds: number) => {
    let next = state;
    for (let t = 0; t < seconds; t += 1 / 60) next = stepAdaptive(next, frameMs, 1 / 60, true, 'high');
    return next;
  };

  it('ignores the slow frames of the first seconds', () => {
    expect(run(run(createAdaptive('high'), 60, 2.5), 17, 5).quality).toBe('high');
  });

  it('comes back at a steady 55 FPS', () => {
    const low = run(createAdaptive('high'), 40, 14);
    expect(low.quality).toBe('low');
    expect(run(low, 18.1, 30).quality).toBe('high');
  });
});

describe('results pace', () => {
  const drive = (speed: number): GhostSample[] => Array.from({ length: 60 }, (_, i) => ({ t: i, x: 6 + i * speed, y: 0, a: 0 }) as unknown as GhostSample).filter((item) => item.x - 6 <= 322);

  it('compares every quarter with an earlier finished run', () => {
    const first = runSplits(drive(10), null, 320);
    expect(first.map((item) => item.share)).toEqual([0.25, 0.5, 0.75, 1]);
    expect(first.every((item) => item.delta === null)).toBe(true);
    expect(runSplits(drive(16), drive(10), 320).every((item) => item.delta! < 0)).toBe(true);
    expect(runSplits(drive(10).slice(0, 10), null, 320), 'no finish, no splits').toEqual([]);
  });
});
