import RAPIER from '@dimforge/rapier3d-compat';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FUEL_PICKUP_AMOUNT, GHOST_MAX_SAMPLES, VEHICLES } from '../../src/shared/config';
import { consumeFuel, createFuel, addFuel } from '../../src/game/gameplay/fuel';
import { collectNearby, fuelInCan, pickupsForChunk } from '../../src/game/gameplay/pickups';
import { createRush, updateRush } from '../../src/game/gameplay/rush';
import { createControls } from '../../src/game/input/controls';
import { applyDrive, constrainPlanar, readPose, spawnVehicle } from '../../src/game/physics/vehicle';
import { CAREER_CHALLENGES, evaluateChallenge } from '../../src/game/progression/career';
import { closeGhost, createGhostRecorder, ghostIsBetter, recordGhostSample } from '../../src/game/progression/ghosts';
import { championshipSeed, rankChampionship, startChampionship } from '../../src/game/race/championship';
import { createRevivalState, detectRevivalReason } from '../../src/game/race/revival';
import { raceCourseOk } from '../../src/game/race/seed';
import { createAdaptive, stepAdaptive } from '../../src/game/rendering/adaptive';
import { makeFerryAccentGeometry, makeFerryWoodGeometry } from '../../src/game/rendering/worldView';
import { recordKey } from '../../src/game/terrain/biomes';
import { heightAt } from '../../src/game/terrain/height';
import { obstaclesForChunk } from '../../src/game/terrain/obstacles';
import { createSaveStore, READ_FAILED_WARNING } from '../../src/storage/save';
import { defaultSave } from '../../src/storage/schema';
import type { BiomeId, GhostSample, SaveData } from '../../src/shared/types';

afterEach(() => vi.unstubAllGlobals());

/** The smallest IndexedDB that can fail the way a browser does. */
function fakeIndexedDb(behaviour: { read: 'ok' | 'fail'; write: 'ok' | 'abort' }, stored: { value: unknown }) {
  const later = (run: () => void) => queueMicrotask(run);
  const db = {
    objectStoreNames: { contains: () => true },
    transaction: () => {
      const tx: Record<string, unknown> = { error: new Error('QuotaExceededError') };
      tx.objectStore = () => ({
        get: () => {
          const request: Record<string, unknown> = { result: stored.value, error: new Error('read failed') };
          later(() => (request[behaviour.read === 'ok' ? 'onsuccess' : 'onerror'] as () => void)());
          return request;
        },
        put: (value: unknown) => {
          later(() => {
            if (behaviour.write === 'abort') return (tx.onabort as (() => void) | undefined)?.();
            stored.value = value;
            (tx.oncomplete as () => void)();
          });
        },
      });
      return tx;
    },
  };
  return {
    open: () => {
      const request: Record<string, unknown> = { result: db };
      later(() => (request.onsuccess as () => void)());
      return request;
    },
  };
}

describe('saved progress', () => {
  it('never writes defaults over a slot it could not read', async () => {
    const stored = { value: { ...defaultSave(), currency: 900 } as unknown };
    const behaviour = { read: 'fail' as 'ok' | 'fail', write: 'ok' as const };
    vi.stubGlobal('indexedDB', fakeIndexedDb(behaviour, stored));
    const store = await createSaveStore();
    await store.load();
    await store.save({ ...defaultSave(), currency: 5 });
    expect(stored.value).toMatchObject({ currency: 900 });
    expect(store.warning).toBe(READ_FAILED_WARNING);

    behaviour.read = 'ok';
    expect((await store.load()).currency).toBe(900);
    await store.save({ ...defaultSave(), currency: 950 });
    expect(stored.value).toMatchObject({ currency: 950 });
    expect(store.warning).toBeNull();
  });

  it('reports an aborted write instead of waiting forever', async () => {
    vi.stubGlobal('indexedDB', fakeIndexedDb({ read: 'ok', write: 'abort' }, { value: undefined }));
    const store = await createSaveStore();
    await expect(store.save(defaultSave())).rejects.toThrow('Quota');
  });
});

describe('records and ghosts', () => {
  it('keeps a career course apart from free play', () => {
    expect(recordKey('desert', 'challenge', 'rally-car', 331)).not.toBe(recordKey('desert', 'challenge', 'rally-car'));
    expect(recordKey('desert', 'challenge', 'rally-car', 331)).not.toBe(recordKey('desert', 'challenge', 'rally-car', 332));
  });

  const ghost = (t: number, x: number): GhostSample[] => [
    { t: 0, x: 6, y: 0, pitch: 0 },
    { t, x: x + 6, y: 0, pitch: 0 },
  ];

  it('prefers a finish to a longer clock, and the faster of two finishes', () => {
    expect(ghostIsBetter(ghost(9, 120), ghost(40, 300), 300)).toBe(true);
    expect(ghostIsBetter(ghost(40, 300), ghost(9, 120), 300)).toBe(false);
    expect(ghostIsBetter(ghost(40, 300), ghost(35, 300), 300)).toBe(true);
    expect(ghostIsBetter(ghost(40, 900), ghost(35, 300), null)).toBe(false);
  });

  it('records a long run to its end inside the sample budget', () => {
    const recorder = createGhostRecorder();
    const seconds = 900;
    for (let step = 1; step <= seconds * 60; step += 1) {
      recordGhostSample(recorder, 1 / 60, { t: step / 60, x: step / 10, y: 0, pitch: 0 });
    }
    const samples = closeGhost(recorder, { t: seconds + 0.01, x: 9999, y: 0, pitch: 0 });
    expect(samples.length).toBeLessThanOrEqual(GHOST_MAX_SAMPLES);
    expect(samples.at(-1)!.x).toBe(9999);
  });
});

describe('career medals', () => {
  it('gives no medal for a challenge that is not complete', () => {
    const fuel = CAREER_CHALLENGES.find((item) => item.id === 'adv-fuel')!;
    const input = { finished: false, elapsed: 8, cleanLandings: 0, fuelLeft: 92 };
    expect(evaluateChallenge(fuel, { ...input, distance: 60 })).toMatchObject({ complete: false, medal: 'none' });
    expect(evaluateChallenge(fuel, { ...input, distance: 200 })).toMatchObject({ complete: true, medal: 'gold' });
    expect(fuel.finishDistance).toBe(200);
  });
});

describe('championship', () => {
  const begin = (save: SaveData) => {
    const started = startChampionship(save, 'ridge-runner', 'medium');
    if (!started.ok) throw new Error(started.error);
    return started.save.championship;
  };

  it('draws raceable courses that differ between series', () => {
    const unlocked: BiomeId[] = ['countryside', 'desert', 'snow'];
    const state = begin({ ...defaultSave(), unlockedBiomes: unlocked });
    for (const event of state.events) {
      const seeds = ['series-a', 'series-b', 'series-c'].map((id) => championshipSeed(id, event));
      for (const seed of seeds) expect(raceCourseOk(seed, event.biome, event.distance)).toBe(true);
      expect(new Set(seeds).size).toBeGreaterThan(1);
    }
  });

  it('does not reward a missed race with a shorter time total', () => {
    const base = begin(defaultSave()).standings;
    const [a, b] = base.map((row) => ({ ...row, points: 0, wins: 0 }));
    const ranked = rankChampionship([
      { ...a!, points: 10, wins: 1, completed: 1, finishTimeSum: 60 },
      { ...b!, points: 10, wins: 1, completed: 2, finishTimeSum: 130 },
    ]);
    expect(ranked[0]!.id).toBe(b!.id);
  });
});

describe('race recovery', () => {
  const stalled = (throttle: number, grounded = true) => {
    const state = createRevivalState();
    for (let step = 0; step < 60 * 30; step += 1) {
      const reason = detectRevivalReason({
        x: 60, y: heightAt(60, 1337, 'countryside', 'race') + 0.9, z: 0, upY: 1, speed: 0, grounded,
        throttle, brake: 0, fuelEmpty: false, progress: 54, dt: 1 / 60, seed: 1337, biome: 'countryside', mode: 'race', state,
      });
      if (reason) return reason;
    }
    return null;
  };

  it('moves a stalled racer but leaves one who chose to wait', () => {
    expect(stalled(1)).toBe('stuck');
    expect(stalled(0)).toBeNull();
  });

  it('moves a racer left hanging with its wheels in the air', () => {
    expect(stalled(0, false)).toBe('stuck');
  });
});

describe('Rush meter', () => {
  const input = {
    dt: 1 / 60, distance: 50, speed: 14, grounded: true, throttle: 1, cleanLandings: 0, flips: 0, landedAirTime: 0, activate: false, paused: false,
  };

  it('pays for a clean flip landing once for each stunt', () => {
    const both = createRush(true);
    const landing = createRush(true);
    updateRush(both, { ...input, cleanLandings: 1, flips: 1 });
    updateRush(landing, { ...input, cleanLandings: 1 });
    expect(both.value).toBeGreaterThan(landing.value + 1);
  });
});

describe('adaptive quality', () => {
  const run = (state: ReturnType<typeof createAdaptive>, frameMs: number, seconds: number, manual: 'low' | 'medium' | 'high') => {
    for (let t = 0; t < seconds; t += 0.1) state = stepAdaptive(state, frameMs, 0.1, true, manual);
    return state;
  };

  it('drops under load and recovers only up to the chosen setting', () => {
    const slow = run(createAdaptive('medium'), 30, 6, 'medium');
    expect(slow.quality).toBe('low');
    expect(run(slow, 10, 60, 'medium').quality).toBe('medium');
  });
});

describe('gamepad', () => {
  it('finds a pad that is not in the first slot', () => {
    vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} });
    vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {} });
    const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: i === 7, value: i === 7 ? 1 : 0 }));
    vi.stubGlobal('navigator', { getGamepads: () => [null, { connected: true, buttons, axes: [0, 0] }] });
    const controls = createControls(() => {}, () => {});
    controls.pollGamepad();
    expect(controls.snapshot().throttle).toBeGreaterThan(0.9);
    controls.dispose();
  });
});

describe('quick taps', () => {
  it('keeps a tap that ends before the next physics step, and fires it once', () => {
    const listeners = new Map<string, (event: unknown) => void>();
    vi.stubGlobal('window', { addEventListener: (type: string, run: (event: unknown) => void) => listeners.set(type, run), removeEventListener: () => {} });
    vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {} });
    const controls = createControls(() => {}, () => {});
    const tap = (code: string) => {
      listeners.get('keydown')!({ code, preventDefault: () => {} });
      listeners.get('keyup')!({ code });
    };
    tap('KeyE');
    tap('KeyQ');
    expect([controls.consumeRush(), controls.consumeAbility()]).toEqual([true, true]);
    expect([controls.consumeRush(), controls.consumeAbility()]).toEqual([false, false]);
    controls.setTouchRush(true);
    controls.setTouchRush(false);
    expect(controls.consumeRush()).toBe(true);
    controls.dispose();
  });
});

describe('fuel in Endless Adventure', () => {
  const chunks = Array.from({ length: 260 }, (_, i) => i + 1);

  it('spaces cans inside every stock tank', () => {
    for (const biome of ['countryside', 'desert', 'snow', 'jungle', 'volcanic'] as const) {
      const cans = chunks.flatMap((chunk) => pickupsForChunk(chunk, 1337, biome, 'adventure').filter((item) => item.kind === 'fuel'));
      for (let i = 1; i < cans.length; i += 1) expect(cans[i]!.x - cans[i - 1]!.x).toBeLessThan(168);
    }
  });

  it('ends a run held at full throttle, but not early', () => {
    for (const vehicle of Object.values(VEHICLES)) {
      const tank = createFuel(vehicle.fuelCapacity);
      let distance = 0;
      const speed = 15;
      let nextCan = 144;
      while (tank.fuel > 0 && distance < 20_000) {
        consumeFuel(tank, 1, 0.1, vehicle.fuelBurnRate, speed);
        distance += speed * 0.1;
        if (distance >= nextCan) {
          addFuel(tank, fuelInCan(nextCan, 'adventure'));
          nextCan += 144;
        }
      }
      expect(distance, vehicle.id).toBeGreaterThan(600);
      expect(distance, vehicle.id).toBeLessThan(1500);
    }
  });

  it('leaves the cans of other modes alone', () => {
    expect(fuelInCan(5000, 'race')).toBe(FUEL_PICKUP_AMOUNT);
    const can = pickupsForChunk(6, 1337, 'countryside', 'adventure').find((item) => item.kind === 'fuel')!;
    expect(collectNearby([can], can.x, can.y, new Set()).fuel).toBe(can.amount);
  });

  it('lets a rival collect without taking the pickup from the player', () => {
    const can = pickupsForChunk(6, 1337, 'countryside', 'adventure').find((item) => item.kind === 'fuel')!;
    collectNearby([can], can.x, can.y, new Set(), false);
    expect(can.collected).toBe(false);
  });
});

describe('empty tank', () => {
  const roll = (throttle: number, brake: number, fuelled: boolean) => {
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    world.timestep = 1 / 60;
    world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 20).setTranslation(0, -1, 0));
    const vehicle = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 0, 1.35);
    for (let step = 0; step < 180; step += 1) {
      applyDrive(vehicle, throttle, brake, 1 / 60, 1, 1, { fuelled });
      vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      world.step();
      constrainPlanar(vehicle);
    }
    const { x } = readPose(vehicle);
    world.free();
    return x;
  };

  it('gives no drive forward or in reverse', async () => {
    await RAPIER.init();
    expect(roll(1, 0, true)).toBeGreaterThan(8);
    expect(roll(0, 1, true)).toBeLessThan(-3);
    expect(Math.abs(roll(1, 0, false))).toBeLessThan(0.5);
    expect(Math.abs(roll(0, 1, false))).toBeLessThan(0.5);
  });
});

describe('scene geometry', () => {
  it('builds the ferry from its real parts', () => {
    let ferry;
    for (const biome of ['desert', 'jungle', 'snow', 'volcanic', 'countryside'] as const) {
      for (let chunk = 1; chunk < 160 && !ferry; chunk += 1) {
        ferry = obstaclesForChunk(chunk, 1337, biome, 'race').find((item) => item.kind === 'ferry');
      }
    }
    expect(ferry).toBeDefined();
    for (const geometry of [makeFerryWoodGeometry(ferry!), makeFerryAccentGeometry(ferry!)]) {
      expect(geometry.getAttribute('position').count).toBeGreaterThan(24);
      expect(geometry.getAttribute('normal').count).toBe(geometry.getAttribute('position').count);
    }
  });
});
