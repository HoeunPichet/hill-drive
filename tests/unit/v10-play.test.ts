import { describe, expect, it } from 'vitest';
import { defaultSave, migrateSave, validateSave } from '../../src/storage/schema';
import {
  applyRacePreset,
  canStartPlay,
  deleteRacePreset,
  resolveLastPlay,
  saveRacePreset,
} from '../../src/game/play/hub';
import { defaultRaceSeed, pickFreshRaceSeed, raceCourseOk } from '../../src/game/race/seed';
import { defaultRaceConfig } from '../../src/game/race/config';

describe('V10 play hub and save migration', () => {
  it('migrates version 6 saves with empty play memory and presets', () => {
    const save = migrateSave({
      ...defaultSave(),
      version: 6,
      currency: 90,
      lastPlay: undefined,
      lastRaceSeed: undefined,
      racePresets: undefined,
    });
    expect(save.version).toBe(11);
    expect(save.currency).toBe(90);
    expect(save.lastPlay).toBeNull();
    expect(save.lastRaceSeed).toBeNull();
    expect(save.racePresets).toEqual([]);
  });

  it('revalidates last play against unlocks', () => {
    const save = validateSave({
      ...defaultSave(),
      lastPlay: { mode: 'race', biome: 'desert', vehicleId: 'monster-truck' },
    });
    expect(resolveLastPlay(save)).toBeNull();
    expect(canStartPlay(save, 'adventure', 'desert', 'ridge-runner').ok).toBe(false);
    expect(canStartPlay(save, 'adventure', 'countryside', 'ridge-runner').ok).toBe(true);
  });

  it('never silently overwrites a named race preset', () => {
    const first = saveRacePreset(defaultSave(), 'Dust 2k', { ...defaultRaceConfig(), distance: 2000 });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const clash = saveRacePreset(first.save, 'Dust 2k', { ...defaultRaceConfig(), distance: 3000 });
    expect(clash.ok).toBe(false);
    const preset = first.save.racePresets[0];
    expect(preset).toBeDefined();
    const loaded = applyRacePreset(first.save, preset!.id);
    expect(loaded?.distance).toBe(2000);
    expect(deleteRacePreset(first.save, preset!.id).racePresets).toHaveLength(0);
  });

  it('keeps the default race seed stable and can pick a fresh valid seed', () => {
    const biome = 'countryside';
    const current = defaultRaceSeed(biome);
    expect(raceCourseOk(current, biome)).toBe(true);
    const fresh = pickFreshRaceSeed(biome, current);
    expect(fresh).not.toBe(current);
    expect(raceCourseOk(fresh, biome)).toBe(true);
  });
});
