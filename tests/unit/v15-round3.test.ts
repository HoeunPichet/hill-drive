import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_UPGRADES, VEHICLES, applyUpgrades } from '../../src/shared/config';
import type { BiomeId, SaveData, VehicleId } from '../../src/shared/types';
import { SpeedLines } from '../../src/game/effects/speedLines';
import { noteRunBests, repeatPay, settleRun } from '../../src/game/gameplay/economy';
import { CAREER_CHALLENGES, careerGold, careerStartRush, careerTimed, evaluateChallenge } from '../../src/game/progression/career';
import { raceCourseOk } from '../../src/game/race/seed';
import { FollowCamera } from '../../src/game/rendering/camera';
import { arcadePay, createArcade, settleArcade } from '../../src/game/specials/arcade';
import { cargoGrade, cargoJobById } from '../../src/game/specials/cargo';
import { createElimination, ELIMINATION_DISTANCE, eliminationHud, eliminationSeed, settleElimination } from '../../src/game/specials/elimination';
import { boxKind, createPowers, powerUpsForChunk, RACE_POWER_UPS, SOLO_POWER_UPS, type PowerUpKind } from '../../src/game/specials/powerups';
import { createSolo, followPedal } from '../../src/game/specials/solo';
import { CONTRACTS, contractRunCounts } from '../../src/game/uncharted/contracts';
import { RIDGE_HELD, routePay } from '../../src/game/uncharted/routes';
import { defaultSave } from '../../src/storage/schema';
import { courseForkSeeds } from './round3-seeds';
import { careful, driveSolo, gasOnly, skilled, type SoloDriver } from './drive-sim';
import { driveSpecial, levelDriver, type SpecialDriver } from './special-sim';

const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];

beforeAll(() => RAPIER.init());

describe('failed contracts (N-01)', () => {
  it('never pays a failed repeat more than the cheapest finished one', () => {
    const drivers = [() => gasOnly, () => skilled(), () => careful()] as (() => SoloDriver)[];
    const previous = { bestDistance: 320, bestTime: 20, medal: 'gold' as const };
    let failures = 0;
    for (const def of CONTRACTS.filter((item) => item.mode !== 'adventure')) {
      const pays = { won: [] as number[], lost: [] as number[] };
      for (const make of drivers) {
        const run = driveSolo({ seed: def.seed, biome: def.biome, mode: def.mode, vehicle: 'ridge-runner', driver: make(), allowJumps: true, startFuelRatio: def.startFuelRatio, skipFuel: def.skipFuelPickups, weather: def.forceWeather });
        const won = contractRunCounts(def, {
          finished: run.reason === 'finish', fuelLeft: run.fuelLeft, fuelCapacity: 100, cleanLandings: run.cleanLandings, peakAir: run.peakAir, coins: run.coins, distance: run.distance, elapsed: run.time,
          hardLandings: run.hardLandings, cargo: run.cargo, vehicleId: 'ridge-runner', biome: def.biome, mode: def.mode, weather: def.forceWeather === 'haze' ? 'Haze' : 'Gusts', night: Boolean(def.night),
        });
        // The same run judged both ways, and a failed one may even call itself better than before.
        pays[won ? 'won' : 'lost'].push(repeatPay(run.score.totalAward, { previous, fixedCourse: true, improved: !won, failedJob: !won }).award);
      }
      failures += pays.lost.length;
      if (pays.won.length && pays.lost.length) expect(Math.max(...pays.lost), `${def.id} ${JSON.stringify(pays)}`).toBeLessThan(Math.min(...pays.won));
    }
    expect(failures).toBeGreaterThan(2);
  }, 60_000);
});

describe('gold on the short Career courses (N-02)', () => {
  const timed = CAREER_CHALLENGES.filter(careerTimed);
  const levels = (n: number) => ({ ...DEFAULT_UPGRADES, engine: n, grip: n, suspension: n, brakes: n, fuel: n });
  const LOADS = (Object.keys(VEHICLES) as VehicleId[]).flatMap((id) => [0, 3, 5].map((n) => [id, n] as const));
  const hands = [() => skilled(), () => skilled({ feather: 1 }), () => skilled({ crest: 3, feather: 1 }), () => skilled({ crest: 2, feather: 1 }), () => skilled({ crest: 1.5 })];

  it('leaves a factory Trail Jeep on the printed times and asks more of a faster vehicle', () => {
    for (const item of timed) {
      expect(careerGold(item, VEHICLES['ridge-runner'])).toBe(item.gold);
      expect(careerGold(item, applyUpgrades(VEHICLES['ridge-runner'], levels(5)))).toBeLessThan(item.gold);
      for (const [id, n] of LOADS) expect(careerGold(item, applyUpgrades(VEHICLES[id], levels(n)))).toBeLessThanOrEqual(item.silver);
    }
  });

  it('keeps gold from a held throttle in nearly every vehicle and upgrade mix, and within reach of a driver', () => {
    let byGas = 0;
    let bySkill = 0;
    let all = 0;
    const gifts: string[] = [];
    for (const item of timed) {
      for (const [id, n] of LOADS) {
        const tuning = applyUpgrades(VEHICLES[id], levels(n));
        const drive = (driver: SoloDriver) => {
          const run = driveSolo({ seed: item.seed, biome: item.biome, mode: item.mode, vehicle: id, tuning, driver, fixedCourse: true, finish: item.finishDistance, startRush: careerStartRush(item), maxSeconds: 60 });
          return evaluateChallenge(item, { finished: run.reason === 'finish', distance: run.distance, elapsed: run.time, cleanLandings: run.cleanLandings, fuelLeft: run.fuelLeft, gold: careerGold(item, tuning), hardLandings: run.hardLandings }).medal;
        };
        all += 1;
        if (drive(gasOnly) === 'gold') {
          byGas += 1;
          gifts.push(`${item.id} ${id}+${n}`);
        }
        if (hands.some((make) => drive(make()) === 'gold')) bySkill += 1;
        if (n === 0 && id === 'ridge-runner') expect(drive(careful()), item.id).not.toBe('none');
      }
    }
    console.log(`gold by gas ${byGas}, by skill ${bySkill}, of ${all}: ${gifts.join(', ')}`);
    expect(byGas / all, gifts.join()).toBeLessThan(0.04);
    expect(bySkill / all).toBeGreaterThan(0.9);
  }, 120_000);

  it('gives silver to a fast run that lands hard, and stores the medal the results show', () => {
    const item = timed[0]!;
    const run = { finished: true, distance: 180, elapsed: item.gold - 0.2, cleanLandings: 1, fuelLeft: 50 };
    expect(evaluateChallenge(item, run).medal).toBe('gold');
    expect(evaluateChallenge(item, { ...run, hardLandings: 1 }).medal).toBe('silver');
    const save: SaveData = { ...defaultSave(), selectedChallenge: item.id };
    const base = { biome: item.biome, mode: item.mode, elapsed: run.elapsed, finished: true, challengeId: item.id, vehicleId: 'ridge-runner' as const };
    expect(settleRun(save, 'a', 0, 180, { ...base, careerGold: item.gold, hardLandings: 1 }).career.medals[item.id]).toBe('silver');
    expect(settleRun(save, 'b', 0, 180, { ...base, careerGold: item.gold - 1, hardLandings: 0 }).career.medals[item.id]).toBe('silver');
    const won = settleRun(save, 'c', 0, 180, { ...base, careerGold: item.gold, hardLandings: 0 });
    expect(won.career.medals[item.id]).toBe('gold');
    // A gold from before stays.
    expect(settleRun(won, 'd', 0, 180, { ...base, elapsed: item.silver, careerGold: 1, hardLandings: 3 }).career.medals[item.id]).toBe('gold');
  });
});

describe('elimination ridges (R3-01)', () => {
  it('draws a new fair ridge after every race and the same one for the same save', () => {
    for (const biome of BIOME_IDS) {
      let save = defaultSave();
      const seen = new Set<number>();
      for (let race = 0; race < 6; race += 1) {
        const seed = eliminationSeed(save, biome, null);
        expect(eliminationSeed(save, biome, null)).toBe(seed);
        expect(eliminationSeed(save, biome, seed)).not.toBe(seed);
        expect(raceCourseOk(seed, biome, ELIMINATION_DISTANCE)).toBe(true);
        seen.add(seed);
        save = settleElimination(save, `r${race}`, 'easy', { place: 2, survived: 50, order: [], distance: 900 }).save;
      }
      expect(seen.size, biome).toBe(6);
    }
  }, 60_000);
});

describe('the elimination line', () => {
  it('measures the gap to whoever is last, and never shows a negative one', () => {
    const row = (id: string, progress: number, isPlayer = false) => ({ id, name: id, isPlayer, progress, revivals: 0 });
    const field = [row('You', 100, true), row('Near', 95), row('Last', 60)];
    expect(eliminationHud(createElimination(), field).detail).toBe('Last is last, 40 m behind you');
    expect(eliminationHud(createElimination(), [row('You', 0, true), row('A', 0.06), row('B', 0.05)]).detail).not.toMatch(/-/);
  });
});

describe('item boxes (R3-03)', () => {
  const order = (seed: number, pool: PowerUpKind[], n = 60) => Array.from({ length: n }, (_, i) => boxKind(i, seed, pool));

  it.each([['solo', SOLO_POWER_UPS], ['race', RACE_POWER_UPS]] as const)('deals every %s item once per round, never twice in a row', (_, pool) => {
    for (let seed = 1; seed < 200; seed += 1) {
      const items = order(seed, pool);
      for (let i = 0; i < items.length; i += pool.length) expect(new Set(items.slice(i, i + pool.length)).size).toBe(pool.length);
      for (let i = 1; i < items.length; i += 1) expect(items[i]).not.toBe(items[i - 1]);
    }
  });

  it('changes the order from round to round and run to run, and repeats it for the same seed', () => {
    const rounds = new Set(Array.from({ length: 10 }, (_, r) => order(7, SOLO_POWER_UPS).slice(r * 6, r * 6 + 6).join()));
    expect(rounds.size).toBeGreaterThan(6);
    expect(order(7, SOLO_POWER_UPS)).toEqual(order(7, SOLO_POWER_UPS));
    const save = defaultSave();
    const first = createSolo(save, { kind: 'arcade', id: 'countryside' })!;
    const later = createSolo({ ...save, stats: { ...save.stats, totalRuns: 1 } }, { kind: 'arcade', id: 'countryside' })!;
    const boxes = (rules: typeof first) => [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap((c) => powerUpsForChunk(c * 24, c * 24 + 24 * 1, rules.seed, rules.biome, rules.mode, SOLO_POWER_UPS, rules.itemSeed));
    expect(later.seed).toBe(first.seed);
    expect(boxes(first).map((item) => item.x)).toEqual(boxes(later).map((item) => item.x));
    expect(order(first.itemSeed!, SOLO_POWER_UPS)).not.toEqual(order(later.itemSeed!, SOLO_POWER_UPS));
  });
});

describe('records and coins (R3-04, R3-05)', () => {
  it('raises a record from any mode and never lowers one', () => {
    const once = noteRunBests(defaultSave(), { flips: 3, cleanLandings: 9, stuntChains: 1, flowPeak: 40, coinsCollected: 12 });
    expect(once.stats).toMatchObject({ bestFlips: 3, bestCleanLandings: 9 });
    expect(noteRunBests(once, { flips: 1, cleanLandings: 2, stuntChains: 0, flowPeak: 0, coinsCollected: 0 }).stats).toEqual(once.stats);
  });

  it('shows arcade lines that add up to what was paid', () => {
    for (const [distance, coins, before] of [[2325, 335, 0], [700, 80, 0], [700, 81, 900], [150, 3, 0], [40, 2, 0]] as const) {
      const save = defaultSave();
      save.uncharted.specials.arcade = before ? { countryside: before } : {};
      const { result, save: after } = settleArcade(save, 'x', 'countryside', createArcade(), { distance, coins, powers: createPowers(true), timeUp: true });
      const sum = result.lines.filter((line) => /^[+-]\d+$/.test(line.value)).reduce((total, line) => total + Number(line.value), 0);
      expect(sum, JSON.stringify(result.lines)).toBe(result.coins);
      expect(after.currency - save.currency).toBe(result.coins);
      expect(arcadePay(distance, coins, distance > before).total).toBe(result.coins);
    }
  });
});

describe('a load of water (R3-07)', () => {
  const tap = (hz: number, duty: number): SpecialDriver => (view) => ({ throttle: (view.time * hz) % 1 < duty ? 1 : 0, brake: 0 });
  const smooth = (): SpecialDriver => {
    const level = levelDriver();
    return (view) => (view.grounded && view.speed > 9 && view.slope(view.x + 3) < -0.05 ? { throttle: 0, brake: 0 } : level(view));
  };
  const deliver = (id: string, driver: SpecialDriver) => {
    const run = driveSpecial(createSolo(defaultSave(), { kind: 'cargo', id })!, { vehicle: 'ridge-runner', driver });
    const load = run.hud.meter!.value * 100;
    return { load, time: run.time, grade: run.reason === 'finish' ? cargoGrade(cargoJobById(id)!, load, run.time) : null };
  };

  it.each(['dry-well', 'vent-station'])('%s: pumping the key saves nothing, letting off before a downhill does', (id) => {
    const hold = deliver(id, () => ({ throttle: 1, brake: 0 }));
    const eased = deliver(id, smooth());
    const label = JSON.stringify({ hold, eased });
    expect(eased.load, label).toBeGreaterThan(hold.load + 4);
    for (const [hz, duty] of [[4, 0.7], [5, 0.6], [6, 0.5], [8, 0.5]] as const) {
      const pumped = deliver(id, tap(hz, duty));
      expect(pumped.load, `${hz} Hz ${JSON.stringify(pumped)} ${label}`).toBeLessThan(hold.load + 4);
      expect(pumped.load).toBeLessThan(eased.load);
    }
    expect(hold.grade, label).not.toBe('S');
    expect(['S', 'A'], label).toContain(eased.grade);
  }, 60_000);

  it('moves the gas like a careful foot only where a mode asks for it', () => {
    expect(followPedal(0, 1, 15, 1 / 60)).toBeGreaterThan(0.2);
    expect(followPedal(0, 1, 15, 0.1, { down: 2, up: 0.9 })).toBeCloseTo(0.2);
    expect(followPedal(1, 0, 15, 0.1, { down: 2, up: 0.9 })).toBeCloseTo(0.91);
    expect(createSolo(defaultSave(), { kind: 'cargo', id: 'seed-run' })!.pedal).toBeUndefined();
  });
});

describe('three ways to drive one stretch (R3-02)', () => {
  it('pays twice the marked trail for the ridge line, and two of them in a row empty the tank of a held throttle', () => {
    const tally = (driver: () => SoloDriver, route: 'safe' | 'risky') => {
      let coins = 0;
      let passed = 0;
      let lost = 0;
      for (const { biome, seed } of courseForkSeeds(3)) {
        const run = driveSolo({ seed, biome, mode: 'adventure', vehicle: 'ridge-runner', driver: driver(), route, finish: 1130, maxSeconds: 120 });
        const fork = run.routes[0]!;
        if (fork.passed) {
          passed += 1;
          coins += fork.coins + (fork.held ? RIDGE_HELD : 0);
        }
        if (run.reason !== 'finish') lost += 1;
      }
      return { mean: coins / Math.max(1, passed), lost };
    };
    const marked = tally(() => skilled(), 'safe');
    const ridge = tally(() => skilled(), 'risky');
    expect(ridge.mean, JSON.stringify({ marked, ridge })).toBeGreaterThan(marked.mean * 1.8);
    // V16 made the ridge a road of its own. A driver who uses the brake gets along it nearly always, and it may still bite.
    expect(ridge.lost).toBeLessThanOrEqual(1);
    expect(tally(() => gasOnly, 'risky').lost).toBeGreaterThan(tally(() => gasOnly, 'safe').lost + 7);
    expect(routePay('risky')).not.toEqual(routePay('safe'));
  }, 90_000);
});

describe('sense of speed', () => {
  const settle = (reducedMotion: boolean, pace: number) => {
    const follow = new FollowCamera(16 / 9);
    follow.setFeel({ shake: true, reducedMotion });
    follow.snap(0, 1, 0);
    for (let i = 0, x = 0; i < 240; i += 1, x += (pace * 18) / 60) follow.update(x, 1, pace * 18, 1 / 60, 1, 0, pace);
    return follow.camera;
  };

  it('widens and lowers the view with speed, and keeps it still with reduced motion', () => {
    expect(settle(false, 1).fov - settle(false, 0.1).fov).toBeGreaterThan(10);
    expect(settle(false, 1).position.y).toBeLessThan(settle(true, 1).position.y);
    expect(settle(true, 1).fov).toBe(settle(true, 0.1).fov);
  });

  it('draws wind only at speed and never with reduced motion', () => {
    const lines = new SpeedLines(6, () => 0.5);
    const run = (pace: number, enabled: boolean) => { for (let i = 0; i < 120; i += 1) lines.update(i, 0, 18 * pace, pace, 1 / 60, enabled); return lines.mesh.visible; };
    expect(run(0.4, true)).toBe(false);
    expect(run(1, true)).toBe(true);
    expect(run(1, false)).toBe(false);
    lines.dispose();
  });
});
