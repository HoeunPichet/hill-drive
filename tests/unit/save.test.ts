import { describe, expect, it } from 'vitest';
import { defaultSave, migrateSave, validateSave } from '../../src/storage/schema';
import { createMemoryStore, createSaveStore } from '../../src/storage/save';

const v1Fixture = {
  version: 1,
  currency: 80,
  upgrades: { engine: 1, grip: 0, suspension: 2, fuel: 0 },
  unlockedVehicles: ['ridge-runner', 'summit-buggy'],
  selectedVehicle: 'summit-buggy',
  bestDistance: 146,
  settings: { masterVolume: 0.5, mute: true, quality: 'low' },
  lastSettledRunId: 'run-old',
};

describe('save validation and migration', () => {
  it('returns defaults for corrupted data', () => {
    const save = validateSave(null);
    expect(save.currency).toBe(0);
    expect(save.unlockedVehicles).toContain('ridge-runner');
    expect(save.version).toBe(11);
  });

  it('migrates version 0 payloads', () => {
    const save = migrateSave({ currency: 12, bestDistance: 80 });
    expect(save.version).toBe(11);
    expect(save.currency).toBe(12);
    expect(save.bestDistance).toBe(80);
    expect(save.selectedVehicle).toBe('ridge-runner');
  });

  it('migrates a version 1 fixture without losing progress', () => {
    const save = migrateSave(v1Fixture);
    expect(save.version).toBe(11);
    expect(save.currency).toBe(80);
    expect(save.upgrades.engine).toBe(1);
    expect(save.upgrades.suspension).toBe(2);
    expect(save.selectedVehicle).toBe('summit-buggy');
    expect(save.bestDistance).toBe(146);
    expect(save.settings.mute).toBe(true);
    expect(save.settings.quality).toBe('low');
    expect(save.unlockedBiomes).toContain('countryside');
    expect(save.unlockedBiomes).toContain('desert');
    expect(save.cosmetics.paint).toBe('stock');
    expect(save.lastSettledRunId).toBe('run-old');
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

  it('falls back to memory when IndexedDB access throws', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      get() {
        throw new Error('IndexedDB blocked');
      },
    });
    try {
      const store = await createSaveStore();
      expect(store.available).toBe(false);
      expect(store.warning).toMatch(/memory only/);
      const loaded = await store.load();
      expect(loaded.version).toBe(11);
    } finally {
      if (original) Object.defineProperty(globalThis, 'indexedDB', original);
      else delete (globalThis as { indexedDB?: unknown }).indexedDB;
    }
  });
});
