import { describe, expect, it } from 'vitest';
import { GHOST_VERSION, VEHICLES } from '../../src/shared/config';
import { GENERATOR_VERSION } from '../../src/game/terrain/biomes';
import type { BiomeId, GhostSample, VehicleId } from '../../src/shared/types';
import { DRAFT_ENGINE, DRAFT_TOP, draftBehind, solveContacts, solveStone, type Entangled, type Racer } from '../../src/game/physics/contact';
import { freeLine } from '../../src/game/physics/steered';
import { createLateral, handlingOf, resetLateral, rollAngle, stepLateral, type Lateral } from '../../src/game/physics/steering';
import { BANK_Z, bouldersBetween, corridorAt, corridorSlope, FREE_LINE, placeAcross } from '../../src/game/terrain/corridor';
import { obstaclesForChunk, type Obstacle } from '../../src/game/terrain/obstacles';
import { heightAt } from '../../src/game/terrain/height';
import { buildSideRoad, SIDE_HALF_WIDTH, sideRoadShare, sideRoadZ } from '../../src/game/terrain/sideRoad';
import { resolveDriveInput } from '../../src/game/input/controls';
import { advanceTutorial, createTutorialState } from '../../src/game/progression/tutorial';
import { interpolateGhost } from '../../src/game/progression/ghosts';
import { isSteered } from '../../src/game/modes/modes';
import { defaultRaceSeed } from '../../src/game/race/seed';
import { lineStyle } from '../../src/game/race/lines';
import { defaultSave, validateSave } from '../../src/storage/schema';

import RAPIER from '@dimforge/rapier3d-compat';
import { raceField } from './steer-sim';

const BIOMES: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const DT = 1 / 60;

function racer(id: string, vehicle: VehicleId, x: number, z: number, vx: number, vz = 0): Racer {
  const tuning = VEHICLES[vehicle];
  return { id, x, y: 1, vx, mass: tuning.mass, lateral: { ...createLateral(z), vz }, handling: handlingOf(tuning), dvx: 0, dx: 0 };
}

function steer(vehicle: VehicleId, seconds: number, input: { steer?: number; speed?: number; grounded?: boolean; grip?: number; road?: number; assist?: number } = {}, state: Lateral = createLateral()) {
  const handling = handlingOf(VEHICLES[vehicle]);
  let lost = 0;
  for (let t = 0; t < seconds; t += DT) {
    lost += stepLateral(state, handling, { steer: 1, speed: 15, maxSpeed: VEHICLES[vehicle].maxSpeed, grounded: true, grip: 1, road: 0, assist: 1, min: -BANK_Z + 1, max: BANK_Z - 1, ...input }, DT);
  }
  return { state, lost };
}

describe('wide road', () => {
  it('is the same road every time, without a step or a bend nobody could follow', () => {
    for (const biome of BIOMES) {
      for (const seed of [defaultRaceSeed(biome), 4242, 99]) {
        for (let x = 0; x < 1200; x += 3) {
          const here = corridorAt(x, seed, biome);
          expect(corridorAt(x, seed, biome)).toEqual(here);
          const next = corridorAt(x + 0.1, seed, biome);
          expect(Math.abs(next.center - here.center)).toBeLessThan(0.03);
          expect(Math.abs(corridorSlope(x, seed, biome))).toBeLessThan(0.18);
          expect(here.half).toBeGreaterThanOrEqual(3.3 - 1e-9);
          expect(Math.abs(here.center) + here.half).toBeLessThanOrEqual(BANK_Z);
        }
      }
    }
  });

  it('mixes narrow and open stretches, and starts open enough for a grid of four', () => {
    for (const biome of BIOMES) {
      const widths = Array.from({ length: 60 }, (_, i) => corridorAt(i * 64, 1234, biome).half);
      expect(widths[0]).toBe(6.4);
      expect(new Set(widths.map((half) => half.toFixed(1))).size, biome).toBe(3);
      widths.forEach((half, i) => half < 3.4 && expect(widths[i + 1] ?? 9, `${biome} ${i}`).toBeGreaterThan(3.4));
    }
  });

  it('leaves a free line beside every obstacle and every stone', () => {
    for (const biome of BIOMES) {
      const seed = defaultRaceSeed(biome);
      const placed: Obstacle[] = [];
      for (let chunk = 0; chunk <= 42; chunk += 1) placed.push(...obstaclesForChunk(chunk, seed, biome, 'race').map((item) => placeAcross(item, seed, biome)));
      expect(placed.length, biome).toBeGreaterThan(0);
      for (const item of placed) {
        const { center, half } = corridorAt(item.x, seed, biome);
        const room = Math.max(item.z - item.hz - (center - half), center + half - (item.z + item.hz));
        expect(room, `${biome} ${item.kind}`).toBeGreaterThanOrEqual(FREE_LINE / 2);
        // The verge beside the road counts as room too, and together they fit the widest vehicle.
        expect(Math.max(item.z - item.hz + BANK_Z, BANK_Z - item.z - item.hz), `${biome} ${item.kind}`).toBeGreaterThanOrEqual(FREE_LINE);
      }
      const stones = bouldersBetween(0, 1000, seed, biome, (x) => heightAt(x, seed, biome, 'race'), () => false);
      expect(stones).toEqual(bouldersBetween(0, 1000, seed, biome, (x) => heightAt(x, seed, biome, 'race'), () => false));
      for (const stone of stones) {
        const { center, half } = corridorAt(stone.x, seed, biome);
        expect(Math.max(stone.z - stone.radius - (center - half), center + half - stone.z - stone.radius)).toBeGreaterThanOrEqual(FREE_LINE);
      }
    }
  });

  it('puts side roads beside the wide road and not on it', () => {
    for (const kind of ['ridge', 'old'] as const) {
      const near = buildSideRoad(kind, 300, 420, 77, 'countryside', 'adventure');
      const far = buildSideRoad(kind, 300, 420, 77, 'countryside', 'adventure', 4.8);
      expect(Array.from(far.heights)).toEqual(Array.from(near.heights));
      expect(Math.abs(sideRoadZ(far, 360)) - Math.abs(sideRoadZ(near, 360))).toBeCloseTo(4.8, 5);
      expect(Math.abs(sideRoadZ(far, 360)) - SIDE_HALF_WIDTH).toBeGreaterThan(BANK_Z - 0.6);
      expect(sideRoadShare(far, 360)).toBeCloseTo(1, 5);
    }
  });
});

describe('steering', () => {
  it('moves smoothly to the side that was asked for, and back', () => {
    const { state } = steer('ridge-runner', 0.1);
    expect(state.z).toBeGreaterThan(0);
    expect(state.z).toBeLessThan(0.3);
    steer('ridge-runner', 0.5, {}, state);
    expect(state.z).toBeGreaterThan(0.8);
    const left = steer('ridge-runner', 0.6, { steer: -1 }).state;
    expect(left.z).toBeLessThan(-0.8);
    steer('ridge-runner', 0.9, { steer: 0 }, state);
    expect(Math.abs(state.vz)).toBeLessThan(0.1);
  });

  it('turns less at speed, holds less on ice, and hardly answers in the air', () => {
    const slow = steer('ridge-runner', 1, { speed: 5 }).state.heading;
    const fast = steer('ridge-runner', 1, { speed: 19 }).state.heading;
    expect(slow).toBeGreaterThan(fast * 1.3);
    expect(steer('ridge-runner', 0.5, { grip: 0.5 }).state.vz).toBeLessThan(steer('ridge-runner', 0.5).state.vz);
    expect(steer('ridge-runner', 0.6, { grounded: false }).state.z).toBeLessThan(steer('ridge-runner', 0.6).state.z * 0.6);
  });

  it('gives a bike, a jeep, and a crawler a different feel', () => {
    const after = (vehicle: VehicleId) => steer(vehicle, 0.45).state.z;
    expect(after('dirt-bike')).toBeGreaterThan(after('ridge-runner'));
    expect(after('ridge-runner')).toBeGreaterThan(after('peak-hauler'));
    const bike = steer('dirt-bike', 0.25).state;
    const jeep = steer('ridge-runner', 0.25).state;
    // A bike leans into the bend, a car out of it.
    expect(rollAngle(bike, true)).toBeGreaterThan(0.1);
    expect(rollAngle(jeep, false)).toBeLessThan(0);
  });

  it('follows the road with the assist and goes straight without it', () => {
    expect(steer('ridge-runner', 1, { steer: 0, road: 0.15 }).state.vz).toBeCloseTo(0.15 * 15, 0);
    expect(steer('ridge-runner', 1, { steer: 0, road: 0.15, assist: 0 }).state.z).toBe(0);
  });

  it('never leaves the ground beside the road and never sticks to its edge', () => {
    for (const vehicle of Object.keys(VEHICLES) as VehicleId[]) {
      const { state, lost } = steer(vehicle, 6);
      expect(state.z).toBeLessThanOrEqual(BANK_Z - 1);
      expect(lost, vehicle).toBeLessThan(4);
      steer(vehicle, 0.8, { steer: -1 }, state);
      expect(state.z, vehicle).toBeLessThan(BANK_Z - 1.8);
    }
  });
});

describe('contact', () => {
  const touch = (a: Racer, b: Racer) => solveContacts([a, b], new Map(), DT);

  it('lets a light touch push and nothing more', () => {
    const a = racer('a', 'ridge-runner', 50, 0, 15, 1);
    const b = racer('b', 'ridge-runner', 50, a.handling.halfWidth * 2 - 0.05, 15);
    expect(touch(a, b)).toEqual([]);
    expect(b.lateral.vz).toBeGreaterThan(0);
    expect(a.lateral.upset + b.lateral.upset).toBe(0);
  });

  it('keeps momentum, and weight decides who is moved', () => {
    const a = racer('a', 'dirt-bike', 50, 0, 15, 3);
    const b = racer('b', 'peak-hauler', 50, 0.9, 15);
    const before = a.mass * a.lateral.vz + b.mass * b.lateral.vz;
    touch(a, b);
    expect(a.mass * a.lateral.vz + b.mass * b.lateral.vz).toBeCloseTo(before, 3);
    expect(Math.abs(a.lateral.vz - 3)).toBeGreaterThan(Math.abs(b.lateral.vz) * 2);
  });

  it('spins after a hard blow, throws over after a heavier one, and bothers the steady one least', () => {
    const into = (speed: number, victim: VehicleId) => {
      const b = racer('b', victim, 50, 1.3, 15);
      const hits = touch(racer('a', 'ridge-runner', 50, 0, 15, speed), b);
      return { hit: hits[0]!, b };
    };
    expect(into(4, 'ridge-runner').hit.spun).toEqual([]);
    expect(into(4, 'ridge-runner').b.lateral.upset).toBeGreaterThan(0);
    expect(into(4, 'ridge-runner').b.lateral.upset).toBeGreaterThan(into(4, 'peak-hauler').b.lateral.upset);
    expect(into(13, 'ridge-runner').hit.spun).toContain('b');
    expect(into(30, 'ridge-runner').hit.rolled).toContain('b');
  });

  it('calls a run into the back what it is, names the striker, and slows that one down', () => {
    const a = racer('a', 'ridge-runner', 50, 0, 18);
    const b = racer('b', 'ridge-runner', 50 + a.handling.halfLength * 2 - 0.1, 0, 12);
    const [hit] = touch(a, b);
    expect(hit).toMatchObject({ kind: 'rear', striker: 'a', spun: [], rolled: [] });
    expect(a.dvx).toBeLessThan(0);
    expect(b.dvx).toBeCloseTo(-a.dvx, 3);
    // Nobody gains speed out of nothing: the one in front never leaves faster than the striker came.
    expect(b.vx + b.dvx).toBeLessThan(18);
  });

  it('protects whoever came back, and ends a tangle', () => {
    const a = racer('a', 'ridge-runner', 50, 0, 15, 8);
    const b = racer('b', 'ridge-runner', 50, 0.5, 0);
    resetLateral(b.lateral, 0.5, 1.4);
    expect(touch(a, b)).toEqual([]);
    expect(a.dvx).toBe(0);

    const tangled: Entangled = new Map();
    const c = racer('c', 'ridge-runner', 50, 0, 10);
    const d = racer('d', 'ridge-runner', 52, 0, 10);
    for (let i = 0; i < 90 && d.lateral.guard === 0; i += 1) {
      c.x = 50;
      d.x = 52;
      solveContacts([c, d], tangled, DT);
    }
    expect(d.lateral.guard).toBeGreaterThan(0);
  });

  it('solves four racers at once without blowing up', () => {
    const field = [racer('a', 'ridge-runner', 50, 0, 20, 2), racer('b', 'dirt-bike', 51, 0.8, 8), racer('c', 'peak-hauler', 49.5, 1.4, 14, -3), racer('d', 'rally-car', 52, 0.2, 6)];
    const energy = () => field.reduce((sum, item) => sum + 0.5 * item.mass * ((item.vx + item.dvx) ** 2 + item.lateral.vz ** 2), 0);
    const before = energy();
    solveContacts(field, new Map(), DT);
    expect(energy()).toBeLessThanOrEqual(before * 1.001);
    for (const item of field) expect(Number.isFinite(item.dvx + item.dx + item.lateral.z)).toBe(true);
  });

  it('turns a racer aside at a stone it only brushes', () => {
    const square = racer('a', 'ridge-runner', 47.9, 0.05, 15);
    const brush = racer('b', 'ridge-runner', 47.9, 1.45, 15);
    const stone = { id: 's', x: 50, z: 0, radius: 0.9 };
    expect(solveStone(square, stone, 5)?.kind).toBe('stone');
    solveStone(brush, stone, 5);
    expect(square.dvx).toBeLessThan(brush.dvx);
    expect(solveStone(racer('c', 'ridge-runner', 48.4, 0, 15), stone, 0.5)).toBeNull();
  });

  it('gives a small pull behind somebody, the same for everybody, and none beside or far behind', () => {
    const lead = racer('a', 'ridge-runner', 56, 0, 15);
    const at = (x: number, z: number, vx = 15) => draftBehind(racer('b', 'ridge-runner', x, z, vx), [lead]);
    expect(at(51, 0)).toBeGreaterThan(0.6);
    expect(at(51, 2)).toBe(0);
    expect(at(30, 0)).toBe(0);
    expect(at(51, 0, 5)).toBe(0);
    expect(DRAFT_TOP).toBeLessThan(0.06);
    expect(DRAFT_ENGINE).toBeLessThan(0.13);
  });

  it('brings nobody back on top of somebody else or in front of a stone', () => {
    const place = { seed: 1, biome: 'countryside' as const, ground: () => 0 };
    const others = [racer('a', 'ridge-runner', 30, 0, 10), racer('b', 'ridge-runner', 32, -3, 10)];
    const z = freeLine(31, 0, 1, others, [], place);
    for (const other of others) expect(Math.abs(other.lateral.z - z)).toBeGreaterThan(1 + other.handling.halfWidth - 0.01);
    expect(Math.abs(freeLine(31, 0, 1, [], [{ id: 's', x: 40, z: 0, radius: 0.9 }], place))).toBeGreaterThan(1.8);
  });
});

describe('rivals on the wide road', () => {
  it('differ by level and by character', () => {
    const easy = lineStyle('easy', 'aggressive');
    const hard = lineStyle('hard', 'aggressive');
    expect(easy.lean).toBe(0);
    expect(hard.lean).toBeGreaterThan(0);
    expect(hard.sight).toBeGreaterThan(easy.sight);
    expect(hard.room).toBeLessThan(easy.room);
    expect(lineStyle('hard', 'risk').jumps).toBeGreaterThan(hard.jumps);
    expect(lineStyle('hard', 'consistent').lean).toBe(0);
  });
});

describe('where steering applies', () => {
  it('keeps Classic Hill Climb on its one line', () => {
    expect(isSteered('race')).toBe(true);
    expect(isSteered('adventure')).toBe(true);
    expect(isSteered('time-trial')).toBe(true);
    expect(isSteered('challenge')).toBe(false);
    expect(isSteered('adventure', { career: true })).toBe(false);
    expect(isSteered('time-trial', { custom: true })).toBe(false);
    expect(isSteered('adventure', { academy: true })).toBe(false);
    expect(isSteered('adventure', { special: 'stunt' })).toBe(false);
    expect(isSteered('challenge', { special: 'cargo' })).toBe(true);
    expect(isSteered('challenge', { special: 'stunt' })).toBe(false);
    expect(isSteered('adventure', { special: 'treasure' })).toBe(true);
  });

  it('moves the keys over only where there is a wheel', () => {
    const wheel = { steered: true, touch: 0, gamepad: 0 };
    expect(resolveDriveInput(['KeyW', 'KeyA'], 'standard', false, false, 0, 0, false, false, wheel)).toMatchObject({ throttle: 1, brake: 0, steer: -1 });
    expect(resolveDriveInput(['ArrowDown', 'ArrowRight'], 'arrows', false, false, 0, 0, false, false, wheel)).toMatchObject({ throttle: 0, brake: 1, steer: 1 });
    expect(resolveDriveInput(['KeyA', 'KeyD'], 'standard', false, false, 0, 0, false, false, wheel).steer).toBe(0);
    expect(resolveDriveInput([], 'standard', true, false, 0, 0, true, false, { ...wheel, touch: 1 })).toMatchObject({ throttle: 1, rush: true, steer: 1 });
    expect(resolveDriveInput(['KeyD'], 'standard', false, false, 0, 0)).toMatchObject({ throttle: 1, steer: 0 });
  });

  it('teaches the wheel only where there is one', () => {
    const gas = { distance: 12, speed: 8, throttle: 1, brake: 0, pitch: 0, grounded: true, fuelRatio: 1, coinsOrFuelPicked: false };
    expect(advanceTutorial(createTutorialState(), gas).step).toBe('brake');
    const wheel = advanceTutorial(createTutorialState(), { ...gas, steer: 0 });
    expect(wheel.step).toBe('steer');
    expect(advanceTutorial(wheel, { ...gas, steer: 0 }).step).toBe('steer');
    expect(advanceTutorial(wheel, { ...gas, steer: -1 }).step).toBe('brake');
  });
});

describe('saves', () => {
  it('fills in the steering settings for an older save and bounds them', () => {
    const save = defaultSave();
    expect(save.settings).toMatchObject({ steerSensitivity: 1, steerAssist: true });
    const old = structuredClone(save) as unknown as { settings: Record<string, unknown> };
    delete old.settings.steerSensitivity;
    delete old.settings.steerAssist;
    expect(validateSave(old).settings).toMatchObject({ steerSensitivity: 1, steerAssist: true });
    expect(validateSave({ ...save, settings: { ...save.settings, steerSensitivity: 9, steerAssist: false } }).settings).toMatchObject({ steerSensitivity: 1.4, steerAssist: false });
  });

  it('keeps the place across the road in a ghost, and older ghosts without one', () => {
    const samples: GhostSample[] = [{ t: 0, x: 0, y: 0, pitch: 0, z: -1 }, { t: 1, x: 10, y: 0, pitch: 0, z: 3 }];
    expect(interpolateGhost(samples, 0.5)?.z).toBeCloseTo(1);
    const old = samples.map(({ z: _, ...rest }) => rest);
    expect(interpolateGhost(old, 0.5)).not.toHaveProperty('z');
    const recording = { version: GHOST_VERSION, generatorVersion: GENERATOR_VERSION, seed: 1, biome: 'countryside', mode: 'time-trial', vehicleId: 'ridge-runner', duration: 1, distance: 10 };
    const save = validateSave({ ...defaultSave(), ghosts: { a: { ...recording, samples }, b: { ...recording, samples: old } } });
    expect(save.ghosts.a?.samples[1]?.z).toBe(3);
    expect(save.ghosts.b?.samples[1]).not.toHaveProperty('z');
  });
});

it('runs a whole race that ends, repeats exactly, and pays for a good line', async () => {
  await RAPIER.init();
  const race = (player: 'gas' | 'skilled') => raceField({ seed: defaultRaceSeed('countryside'), biome: 'countryside', vehicle: 'ridge-runner', difficulty: 'medium', player, distance: 600 });
  const skilled = race('skilled');
  const gas = race('gas');
  expect(skilled.finished && gas.finished).toBe(true);
  expect(skilled.time).toBeLessThan(gas.time);
  expect(race('gas').time).toBe(gas.time);
  // Nobody is stuck on somebody else, and nobody has to leave the road.
  expect(Math.max(skilled.longestTouch, gas.longestTouch)).toBeLessThan(4);
  expect(skilled.offRoadShare).toBeLessThan(0.1);
}, 60_000);
