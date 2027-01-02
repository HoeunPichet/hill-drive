import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { DEFAULT_SEED, DEFAULT_UPGRADES, QUALITY, VEHICLES, applyUpgrades } from '../../src/shared/config';
import type { BiomeId, ModeId, SaveData, UpgradeLevels, VehicleId } from '../../src/shared/types';
import { courseSeed } from '../../src/game/core/Game';
import { ACHIEVEMENTS, applyAchievementUnlocks } from '../../src/game/progression/achievements';
import { CAREER_CHALLENGES, careerStartRush } from '../../src/game/progression/career';
import { bestBefore } from '../../src/game/progression/profile';
import { REPEAT_SHARE, repeatPay } from '../../src/game/gameplay/economy';
import { createAbility, abilityDriveMods, updateAbility } from '../../src/game/gameplay/ability';
import { raceAward } from '../../src/game/race/rewards';
import { quickPlayTarget } from '../../src/game/play/hub';
import { rideAgainTarget } from '../../src/game/joy/state';
import { CONTRACTS } from '../../src/game/uncharted/contracts';
import { eventsForCourse } from '../../src/game/events/director';
import { HAZARD_TARGET } from '../../src/game/joy/director';
import { goalText } from '../../src/game/joy/goals';
import { createAdaptive, stepAdaptive } from '../../src/game/rendering/adaptive';
import { atmosphereFor } from '../../src/game/rendering/atmosphere';
import { retuneFog } from '../../src/game/rendering/worldView';
import { recordKey } from '../../src/game/terrain/biomes';
import { applyDrive, constrainPlanar, pitchFromPose, readPose, spawnVehicle } from '../../src/game/physics/vehicle';
import { defaultSave, validateSave } from '../../src/storage/schema';
import { brakeTest } from './braking-sim';
import { careful, driveSolo, gasOnly, skilled, type SoloDriver } from './drive-sim';

const IDS = Object.keys(VEHICLES) as VehicleId[];
const levels = (part: Partial<UpgradeLevels>): UpgradeLevels => ({ ...DEFAULT_UPGRADES, ...part });

beforeAll(() => RAPIER.init());

describe('economy (N-01)', () => {
  /** Mean of the modelled 1,000 m race times, with the countdown. */
  const RACE_SECONDS = 72;
  const race = (place: number, difficulty: 'easy' | 'medium' | 'hard' = 'medium') =>
    (raceAward({ difficulty, distance: 1000, opponents: 3, biome: 'countryside', vehicleId: 'ridge-runner' }, place, true, 4) / RACE_SECONDS) * 60;

  it('pays a won Medium race more per minute than repeating a short solo course', () => {
    const rates: number[] = [];
    for (const biome of ['countryside', 'desert', 'snow', 'jungle', 'volcanic'] as BiomeId[]) {
      for (const mode of ['challenge', 'time-trial'] as ModeId[]) {
        for (const driver of [gasOnly, skilled()] as SoloDriver[]) {
          const run = driveSolo({ seed: courseSeed(DEFAULT_SEED, biome, mode), biome, mode, vehicle: 'ridge-runner', driver });
          const pay = repeatPay(run.score.totalAward, { previous: { bestDistance: 320, bestTime: 1, medal: 'gold' }, fixedCourse: true, improved: false, failedJob: false });
          rates.push((pay.award / run.time) * 60);
        }
      }
    }
    const mean = rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
    expect(mean, rates.map((rate) => rate.toFixed(0)).join()).toBeLessThan(race(2));
    expect(Math.max(...rates)).toBeLessThan(race(1));
  }, 60_000);

  it('pays a failed contract less than any Medium podium once it has been tried', () => {
    const rates = CONTRACTS.filter((def) => def.mode !== 'adventure').map((def) => {
      const run = driveSolo({ seed: def.seed, biome: def.biome, mode: def.mode, vehicle: 'ridge-runner', driver: gasOnly, allowJumps: true, startFuelRatio: def.startFuelRatio, skipFuel: def.skipFuelPickups, weather: def.forceWeather });
      return (run.score.totalAward * REPEAT_SHARE * 60) / run.time;
    });
    expect(rates.reduce((sum, rate) => sum + rate, 0) / rates.length, rates.join()).toBeLessThan(race(2));
  }, 60_000);

  it('keeps full pay for a first run, a better run, and open ground', () => {
    const previous = { bestDistance: 320, bestTime: 24, medal: 'bronze' as const };
    const base = { previous, fixedCourse: true, improved: false, failedJob: false };
    expect(repeatPay(100, { ...base, previous: null }).award).toBe(100);
    expect(repeatPay(100, { ...base, improved: true }).award).toBe(100);
    expect(repeatPay(100, { ...base, fixedCourse: false }).award).toBe(100);
    expect(repeatPay(101, base)).toEqual({ award: 50, cut: 51 });
    expect(repeatPay(100, { ...base, improved: true, failedJob: true }).award).toBe(50);
  });

  it('ranks prizes by difficulty and place', () => {
    expect(race(1, 'hard')).toBeGreaterThan(race(1));
    expect(race(1)).toBeGreaterThan(race(1, 'easy'));
    expect(race(4, 'hard')).toBeGreaterThan(race(4));
  });
});

describe('short Career courses (N-02)', () => {
  const timed = CAREER_CHALLENGES.filter((item) => careerStartRush(item) > 0);
  const drive = (item: (typeof timed)[number], driver: SoloDriver) =>
    driveSolo({ seed: item.seed, biome: item.biome, mode: item.mode, vehicle: 'ridge-runner', driver, fixedCourse: true, finish: item.finishDistance, startRush: careerStartRush(item) });

  it('keeps gold from a held throttle, and gives it to a stock Jeep that uses Rush', () => {
    expect(timed.length).toBeGreaterThanOrEqual(8);
    for (const item of timed) {
      const gas = drive(item, gasOnly);
      const good = drive(item, skilled());
      const label = `${item.id} gas ${gas.time.toFixed(2)} skilled ${good.time.toFixed(2)} gold ${item.gold}`;
      expect(gas.time, label).toBeGreaterThan(item.gold);
      expect(good.reason, label).toBe('finish');
      // Room for a person, who reacts later than the model.
      expect(good.time, label).toBeLessThan(item.gold - 0.3);
    }
  }, 60_000);

  it('stays open to a beginner', () => {
    for (const item of timed) {
      const slow = drive(item, careful());
      expect(slow.reason, item.id).toBe('finish');
      expect(slow.time, item.id).toBeLessThan(item.bronze);
    }
  }, 60_000);
});

describe('braking at speed, every vehicle and upgrade mix', () => {
  const MIXES: Partial<UpgradeLevels>[] = [
    {}, { engine: 5 }, { brakes: 5 }, { suspension: 4 }, { suspension: 5 }, { engine: 5, brakes: 5 }, { grip: 5, brakes: 5 }, { engine: 5, grip: 5, suspension: 5, brakes: 5 },
  ];

  it.each(IDS)('%s stops upright from 74 km/h or its own top speed with Rush', (id) => {
    for (const mix of MIXES) {
      const tuning = applyUpgrades(VEHICLES[id], levels(mix));
      for (const grade of [0, 0.28, -0.28]) {
        for (const grip of [1, 0.58]) {
          const run = brakeTest(tuning, { grade, speed: Math.max(20.6, tuning.maxSpeed * 1.25), grip });
          const label = `${id} ${JSON.stringify(mix)} grade ${grade} grip ${grip} ${JSON.stringify(run)}`;
          expect(run.rolled, label).toBe(false);
          expect(run.stopped, label).toBe(true);
          expect(run.noseDown, label).toBeLessThan(0.2);
          expect(run.wheelSink, label).toBeLessThan(0.08);
        }
      }
    }
  });

  it.each(IDS)('%s never stops later because its suspension was upgraded', (id) => {
    for (const grade of [0, -0.28]) {
      for (const grip of [1, 0.58]) {
        const stock = brakeTest(VEHICLES[id], { grade, speed: 18, grip });
        const tuned = brakeTest(applyUpgrades(VEHICLES[id], levels({ suspension: 5 })), { grade, speed: 18, grip });
        expect(tuned.stopSeconds, `${id} ${grade} ${grip}: ${stock.stopSeconds} to ${tuned.stopSeconds}`).toBeLessThan(stock.stopSeconds * 1.1);
      }
    }
  });
});

describe('wheelie (N-05)', () => {
  function ride(useAbility: boolean) {
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    world.timestep = 1 / 60;
    const road = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(RAPIER.ColliderDesc.cuboid(300, 1, 6).setTranslation(0, -1, 0).setFriction(1.05), road);
    const bike = spawnVehicle(RAPIER, world, VEHICLES['dirt-bike'], -100, 1.25);
    const ability = createAbility('dirt-bike', useAbility);
    ability.energy = 100;
    let active = 0;
    let lifted = 0;
    let highest = 0;
    for (let i = 0; i < 600; i += 1) {
      const mods = abilityDriveMods(ability, 0, true);
      applyDrive(bike, 1, 0, 1 / 60, 1, 1, mods);
      bike.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      world.step();
      constrainPlanar(bike);
      updateAbility(ability, { dt: 1 / 60, distance: 0, speed: 10, throttle: 1, activate: i === 180, paused: false });
      if (i > 180 && ability.active) {
        active += 1;
        if (!bike.controller.wheelIsInContact(0) && bike.controller.wheelIsInContact(1)) lifted += 1;
      }
      if (i > 180) highest = Math.max(highest, pitchFromPose(readPose(bike)));
    }
    const end = pitchFromPose(readPose(bike));
    world.free();
    return { share: lifted / Math.max(1, active), highest, end };
  }

  it('lifts the front wheel while it lasts, and sets it down again', () => {
    const run = ride(true);
    expect(run.share).toBeGreaterThan(0.8);
    expect(run.highest).toBeGreaterThan(0.18);
    expect(run.highest).toBeLessThan(0.5);
    expect(Math.abs(run.end)).toBeLessThan(0.1);
    expect(ride(false).highest).toBeLessThan(0.1);
  });
});

describe('records and navigation', () => {
  it('names a longer Career drive next to the free one (BUG-07)', () => {
    const save = defaultSave();
    save.records[recordKey('countryside', 'adventure', 'ridge-runner')] = { bestDistance: 835, bestTime: null, medal: 'none' };
    save.records[recordKey('countryside', 'adventure', 'ridge-runner', 111)] = { bestDistance: 1681, bestTime: null, medal: 'gold' };
    expect(bestBefore(save, 'countryside', 'adventure', 'ridge-runner')).toMatchObject({ here: true, longer: 1681, record: { bestDistance: 835 } });
    expect(bestBefore(save, 'desert', 'adventure', 'ridge-runner')).toBeNull();
  });

  it('starts Quick Play and Ride again in the vehicle chosen last (N-03)', () => {
    const save: SaveData = { ...defaultSave(), unlockedVehicles: ['ridge-runner', 'dirt-bike'], selectedVehicle: 'dirt-bike', lastPlay: { mode: 'challenge', biome: 'countryside', vehicleId: 'ridge-runner' } };
    expect(quickPlayTarget(save)).toEqual({ mode: 'challenge', biome: 'countryside', vehicleId: 'dirt-bike' });
    expect(rideAgainTarget(save).vehicleId).toBe('dirt-bike');
  });

  it('keeps the colour of the night when the quality changes (BUG-10)', () => {
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x101828, 28, QUALITY.high.fogFar);
    retuneFog(scene, 'low');
    const fog = scene.fog as THREE.Fog;
    expect(fog.color.getHex()).toBe(0x101828);
    expect(fog.far).toBe(QUALITY.low.fogFar);
  });

  it('has no horizon at night that is brighter than a dim room (BUG-10)', () => {
    for (const biome of ['countryside', 'desert', 'snow', 'jungle', 'volcanic'] as BiomeId[]) {
      const fog = atmosphereFor(biome, 'night', false).fog;
      expect(Math.max((fog >> 16) & 255, (fog >> 8) & 255, fog & 255), biome).toBeLessThan(75);
    }
  });

  it('asks for the same thing in the ice bridge warning and its goal (BUG-15)', () => {
    const warning = eventsForCourse(1, 'snow')[0]!.warning;
    const goal = goalText({ kind: 'hazard', targetRatio: HAZARD_TARGET } as Parameters<typeof goalText>[0], 20);
    expect(warning).toMatch(/keep the speed/i);
    expect(warning).toMatch(/wheels spin/i);
    expect(goal).toMatch(/no wheelspin/i);
    expect(goal).toMatch(/stay above/i);
  });
});

describe('adaptive graphics', () => {
  function run(frameFor: (quality: string, t: number) => number, seconds: number) {
    let state = createAdaptive('high');
    const seen = ['high'];
    for (let t = 0; t < seconds; t += 1 / 30) {
      state = stepAdaptive(state, frameFor(state.quality, t), 1 / 30, true, 'high');
      if (seen.at(-1) !== state.quality) seen.push(state.quality);
    }
    return seen;
  }

  it('gives the quality back when the screen, not the drawing, holds the frame rate down', () => {
    expect(run(() => 31.3, 90)).toEqual(['high', 'medium', 'low', 'high']);
  });

  it('stays low on a machine that lower quality helps', () => {
    expect(run((quality) => ({ high: 45, medium: 34, low: 26 })[quality]!, 90)).toEqual(['high', 'medium', 'low']);
  });

  it('comes back after a slow spell, and drops again when a capped screen gets slower still', () => {
    expect(run((_, t) => (t > 5 && t < 15 ? 50 : 16.7), 60).at(-1)).toBe('high');
    expect(run((_, t) => (t < 40 ? 31.3 : 60), 90).at(-1)).toBe('low');
  });
});

describe('achievements and older saves', () => {
  it('keeps every unlocked achievement, and the coins of a rich save', () => {
    const ids = ACHIEVEMENTS.map((item) => item.id);
    expect(ids.length).toBe(127);
    const rich = validateSave({ ...defaultSave(), currency: 35_306, achievements: ids, unlockedVehicles: ['ridge-runner', 'rally-car'] });
    expect(rich.currency).toBe(35_306);
    expect(rich.achievements).toEqual(ids);
    expect(rich.unlockedVehicles).toContain('rally-car');
    expect(applyAchievementUnlocks(rich).save.achievements).toEqual(ids);
  });

  it('leaves most of the list for after the first hour', () => {
    // The Round 2 player: 47 minutes, 20 runs, 6 races with two wins and the cup, all five places, 3 vehicles.
    const save: SaveData = {
      ...defaultSave(), currency: 3200, bestDistance: 1681, unlockedBiomes: ['countryside', 'desert', 'snow', 'jungle', 'volcanic'], unlockedVehicles: ['ridge-runner', 'dirt-bike', 'monster-truck'],
      stats: { ...defaultSave().stats, totalRuns: 26, bestFlips: 1, bestCleanLandings: 6, bestStuntChains: 2, bestFlow: 80, bestCoins: 90 },
      mastery: { ...defaultSave().mastery, 'ridge-runner': { runs: 14, finishes: 9, bestDistance: 1681 } },
      raceStats: { ...defaultSave().raceStats, races: 8, wins: 4, podiums: 6 },
      career: { ...defaultSave().career, completed: CAREER_CHALLENGES.slice(0, 6).map((item) => item.id), claimed: CAREER_CHALLENGES.slice(0, 6).map((item) => item.id), medals: { 'intro-ridge': 'silver' } },
    };
    let next = save;
    for (const biome of save.unlockedBiomes) {
      next = applyAchievementUnlocks(next, { mode: 'challenge', biome, vehicleId: 'ridge-runner', distance: 320, finished: true, cleanLandings: 2, airtime: 1.5, coinsCollected: 38, fuelLeft: 70, flowPeak: 80, weatherEffect: 'Haze' }).save;
    }
    next = applyAchievementUnlocks(next, { mode: 'race', biome: 'countryside', vehicleId: 'ridge-runner', distance: 1000, finished: true, racePlace: 1, raceWon: true, raceDifficulty: 'medium', raceDistance: 1000, revivals: 0, cleanLandings: 4, airtime: 9 }).save;
    expect(next.achievements.length, next.achievements.join()).toBeLessThan(ACHIEVEMENTS.length / 2);
    expect(next.achievements.length).toBeGreaterThan(20);
  });
});
