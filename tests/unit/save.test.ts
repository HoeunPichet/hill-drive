import { describe, expect, it } from 'vitest';
import { defaultSave, migrateSave, validateSave } from '../../src/storage/schema';
import { createMemoryStore } from '../../src/storage/save';

describe('save validation and migration', () => {
  it('returns defaults for corrupted data', () => {
    const save = validateSave(null);
    expect(save.currency).toBe(0);
    expect(save.unlockedVehicles).toContain('ridge-runner');
  });

  it('migrates version 0 payloads', () => {
    const save = migrateSave({ currency: 12, bestDistance: 80 });
    expect(save.version).toBe(1);
    expect(save.currency).toBe(12);
    expect(save.bestDistance).toBe(80);
    expect(save.selectedVehicle).toBe('ridge-runner');
  });

  it('clamps invalid upgrade levels and currency', () => {
    const save = validateSave({
      version: 1,
      currency: -20,
      upgrades: { engine: 99, grip: -3, suspension: 2.8, fuel: 'x' },
      unlockedVehicles: ['nope'],
      selectedVehicle: 'peak-hauler',
    });
    expect(save.currency).toBe(0);
    expect(save.upgrades.engine).toBe(5);
    expect(save.upgrades.grip).toBe(0);
    expect(save.selectedVehicle).toBe('ridge-runner');
  });

  it('round-trips through the memory store', async () => {
    const store = createMemoryStore();
    const next = { ...defaultSave(), currency: 77, bestDistance: 210 };
    await store.save(next);
    const loaded = await store.load();
    expect(loaded.currency).toBe(77);
    expect(loaded.bestDistance).toBe(210);
  });
});
