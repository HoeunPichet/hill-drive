import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import type { BiomeId, GhostSample, RaceStandingResult, RunResult, SaveData } from '../../src/shared/types';
import { encountersForCourse } from '../../src/game/joy/director';
import { completeExpeditionStage, startExpedition } from '../../src/game/joy/expedition';
import { FESTIVAL_ARCHIVE_DAYS, FESTIVAL_DAYS, festivalBoard, festivalDay, festivalMedal, previousFestivalDates, recordFestivalScore } from '../../src/game/joy/festival';
import { defaultJoy } from '../../src/game/joy/state';
import { pickFreshAdventureSeed } from '../../src/game/joy/seeds';
import { RIDGE_THEMES, themeFor } from '../../src/game/joy/themes';
import { PACK_MIN_FUEL, campJobs, doCampJob, openPack, packFuel, packSpeed, settleStage } from '../../src/game/legends/expedition';
import { nextSteps } from '../../src/game/legends/nextUp';
import { addPostcard, bestMoment, makePostcard } from '../../src/game/legends/postcards';
import { clipAt, clipSeconds, createTrack, offerClip, recordTrack } from '../../src/game/legends/replay';
import { RIVAL_PLANS, duelOpen, planHoldsRush, planProfile, rivalLevel, settleRivalries } from '../../src/game/legends/rivalry';
import { SECRET_COINS, WORLD_SECRETS, findSecret, secretOn } from '../../src/game/legends/secrets';
import { POSTCARD_LIMIT, withLegends, type Postcard, type RivalPlan } from '../../src/game/legends/state';
import { EXPLORER_TOOLS, buildTool, carryTool } from '../../src/game/legends/workshop';
import { BOT_PROFILES } from '../../src/game/race/bots';
import { heightAt } from '../../src/game/terrain/height';
import { SIDE_PART, buildSideRoad, roadHeightAt } from '../../src/game/terrain/sideRoad';
import { coachReport, createCoachLog, logCoach } from '../../src/game/uncharted/coach';
import { defaultSave, migrateSave, validateSave } from '../../src/storage/schema';
import { driveSolo, gasOnly, skilled } from './drive-sim';

beforeAll(async () => {
  await RAPIER.init();
});

const BIOMES: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const withRelics = (save: SaveData, biome: BiomeId, count: number): SaveData => ({
  ...save,
  uncharted: { ...save.uncharted, specials: { ...save.uncharted.specials, relics: Array.from({ length: count }, (_, i) => `relic-${biome}-${i}`) } },
});

describe('roads that really part', () => {
  it('leaves and joins the trail at the same height and runs clearly above or below it between', () => {
    for (const biome of BIOMES) {
      for (const kind of ['ridge', 'old'] as const) {
        let apart = 0;
        for (let seed = 1; seed <= 12; seed += 1) {
          const road = buildSideRoad(kind, 306, 606, seed * 7919, biome, 'adventure');
          const gap = (x: number) => roadHeightAt(x, seed * 7919, biome, 'adventure', road) - heightAt(x, seed * 7919, biome, 'adventure');
          expect(Math.abs(gap(306 + SIDE_PART * 0.5))).toBeLessThan(0.06);
          expect(Math.abs(gap(606 - SIDE_PART * 0.5))).toBeLessThan(0.06);
          expect(gap(700)).toBe(0);
          const most = Math.max(...Array.from({ length: 20 }, (_, i) => (kind === 'ridge' ? 1 : -1) * gap(370 + i * 9)));
          if (most > 1.8) apart += 1;
        }
        expect(apart, `${kind} in ${biome}`).toBeGreaterThanOrEqual(9);
      }
    }
  });

  it.each(['ridge-runner', 'dirt-bike'] as const)('lets a skilled %s through on every road, and each road is its own drive', (vehicle) => {
    const seconds: Record<string, number> = {};
    for (const route of ['safe', 'risky', 'explore'] as const) {
      let passed = 0;
      let time = 0;
      for (const biome of BIOMES) {
        for (const seed of [7932, 15851]) {
          const run = driveSolo({ seed, biome, mode: 'adventure', vehicle, driver: skilled(), route, finish: 640, maxSeconds: 80 });
          if (run.reason === 'finish') {
            passed += 1;
            time += run.routes[0]?.seconds ?? run.time;
          }
        }
      }
      expect(passed, route).toBeGreaterThanOrEqual(9);
      seconds[route] = time / passed;
    }
    expect(Math.max(...Object.values(seconds)) - Math.min(...Object.values(seconds))).toBeGreaterThan(0.6);
  }, 60_000);
});

describe('ridge themes', () => {
  it('uses every theme about equally often and changes what happens on a ridge', () => {
    const count: Record<string, number> = {};
    for (let seed = 1; seed <= 1400; seed += 1) count[themeFor(seed, 'countryside').id] = (count[themeFor(seed, 'countryside').id] ?? 0) + 1;
    for (const theme of RIDGE_THEMES) expect(count[theme.id], theme.id).toBeGreaterThan(120);
    const share = (themeId: string, kinds: string[]) => {
      let hit = 0;
      let all = 0;
      for (let seed = 1; seed <= 20; seed += 1) {
        const list = encountersForCourse(seed * 7919, 'countryside', 'adventure', { theme: RIDGE_THEMES.find((item) => item.id === themeId) });
        hit += list.filter((item) => kinds.includes(item.kind)).length;
        all += list.length;
      }
      return hit / all;
    };
    expect(share('storm', ['chase'])).toBeGreaterThan(share('open', ['chase']) * 1.6);
    expect(share('airshow', ['glide', 'stunt'])).toBeGreaterThan(share('sprint', ['glide', 'stunt']) * 1.6);
    expect(share('courier', ['courier'])).toBeGreaterThan(share('sprint', ['courier']) * 2);
  });

  it('gives the same goals for the same seed', () => {
    const theme = themeFor(77, 'desert');
    expect(encountersForCourse(77, 'desert', 'adventure', { theme })).toEqual(encountersForCourse(77, 'desert', 'adventure', { theme }));
  });

  it('does not repeat one of the last three themes on a fresh ridge', () => {
    let recent: ReturnType<typeof themeFor>['id'][] = [];
    let previous = 0;
    for (let i = 0; i < 40; i += 1) {
      previous = pickFreshAdventureSeed('countryside', previous, [], recent);
      const { id } = themeFor(previous, 'countryside');
      expect(recent).not.toContain(id);
      recent = [id, ...recent].slice(0, 3);
    }
  });
});

describe('one more run', () => {
  const run = (patch: Partial<RunResult>): RunResult => ({
    runId: 'r', reason: 'fuel', distance: 940, coinsCollected: 0, airtimeBonus: 0, flipBonus: 0, distanceBonus: 0, landingBonus: 0, stuntBonus: 0, flowBonus: 0, goalBonus: 0, careerBonus: 0, rotationBonus: 0,
    weeklyBonus: 0, totalAward: 0, bestDistance: 1000, bestTime: null, newBest: false, elapsed: 60, flowPeak: 0, medal: 'none', mode: 'adventure', biome: 'countryside', cleanLandings: 0, flips: 0, stuntChains: 0,
    fuelLeft: 0, newAchievements: [], challengeId: null, challengeComplete: false, practice: false, objectiveProgress: '', ...patch,
  }) as RunResult;

  it('puts the same ridge first after a near miss and a new ridge first after a best', () => {
    const save = defaultSave();
    const close = nextSteps(save, run({}));
    expect(close[0]!.action.kind).toBe('retry');
    expect(close[0]!.reason).toContain('60 m short');
    expect(nextSteps(save, run({ newBest: true, distance: 1200, bestDistance: 1200 }))[0]!.action.kind).toBe('ridge');
    expect(nextSteps(save, run({ distance: 300 }))[0]!.action.kind).not.toBe('retry');
  });

  it('asks for a rematch after a close loss and never offers one thing twice', () => {
    const standings = [
      { id: 'bot-1', name: 'Blaze', place: 1, isPlayer: false, finished: true, finishTime: 50, progress: 1000 },
      { id: 'player', name: 'You', place: 2, isPlayer: true, finished: true, finishTime: 50.8, progress: 1000 },
    ] as unknown as RaceStandingResult[];
    const steps = nextSteps(defaultSave(), run({ mode: 'race', reason: 'finish', raceStandings: standings }));
    expect(steps[0]).toMatchObject({ action: { kind: 'rematch' } });
    expect(steps[0]!.reason).toContain('0.8 s');
    expect(new Set(steps.map((item) => item.action.kind)).size).toBe(steps.length);
  });

  it('always has something, also without a run', () => {
    expect(nextSteps(defaultSave(), null).length).toBeGreaterThanOrEqual(2);
  });
});

describe('living rivals', () => {
  const race = (save: SaveData, won: boolean, options = { rematch: false, duel: null as string | null }) => {
    const streak = won ? (save.joy.rivals['bot-1']?.streak ?? 0) + 1 : 0;
    const told: SaveData = { ...save, joy: { ...save.joy, rivals: { ...save.joy.rivals, 'bot-1': { races: 1, wins: 0, losses: 0, close: 0, rematches: 0, streak, lastLine: '' } } } };
    const rows = [
      { id: 'player', name: 'You', place: won ? 1 : 2, isPlayer: true, finished: true, finishTime: won ? 50 : 56, progress: 1000 },
      { id: 'bot-1', name: 'Blaze', place: won ? 2 : 1, isPlayer: false, finished: true, finishTime: 53, progress: 1000 },
    ] as unknown as RaceStandingResult[];
    return settleRivalries(told, rows, options);
  };

  it('grows with every race, opens the duel, and never shrinks', () => {
    let save = defaultSave();
    let points = 0;
    for (let i = 0; i < 12; i += 1) {
      save = race(save, i % 3 === 0).save;
      const now = save.legends.rivals['bot-1']!.points;
      expect(now).toBeGreaterThan(points);
      points = now;
    }
    expect(duelOpen(save, 'bot-1')).toBe(true);
    expect(rivalLevel(points).index).toBeGreaterThanOrEqual(2);
    expect(race(save, true, { rematch: false, duel: 'bot-1' }).save.legends.rivals['bot-1']).toMatchObject({ duels: 1, duelWins: 1 });
  });

  it('tries another plan after two defeats in a row, and keeps one that wins', () => {
    const one = race(defaultSave(), true);
    expect(one.changes[0]!.plan).toBeNull();
    const two = race(one.save, true);
    expect(two.changes[0]!.plan).not.toBeNull();
    expect(race(two.save, false).changes[0]!.plan).toBeNull();
  });

  it('only moves effort around: no plan is faster over a whole race than the field', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (const plan of Object.keys(RIVAL_PLANS) as RivalPlan[]) {
        const shares = Array.from({ length: 100 }, (_, i) => i / 100);
        const mean = shares.reduce((sum, share) => sum + planProfile(BOT_PROFILES[difficulty], plan, share).cruise, 0) / 100;
        expect(mean, `${plan} ${difficulty}`).toBeLessThanOrEqual(BOT_PROFILES[difficulty].cruise + 0.004);
      }
    }
    expect(planHoldsRush('save', 0.3)).toBe(true);
    expect(planHoldsRush('save', 0.9)).toBe(false);
  });
});

describe('expeditions that carry on', () => {
  const stage = { mode: 'adventure' as const, cleared: true, explored: false, fuelShare: 0.3, hardLandings: 4, wrecks: 1, finds: 1 };

  it('takes fuel and wear to the next stage and lets one job be done for free', () => {
    let save = openPack(startExpedition(defaultSave(), 'ridge-runner'));
    save = settleStage(completeExpeditionStage(save), stage);
    const { pack } = save.legends;
    expect(pack).toMatchObject({ fuel: 0.3, camp: true, kits: 1, finds: 1 });
    expect(packFuel(pack)).toBe(PACK_MIN_FUEL);
    expect(packSpeed(pack)).toBeLessThan(1);
    expect(packSpeed({ ...pack, wear: 1 })).toBeGreaterThan(0.8);
    const fixed = doCampJob(save, 'repair');
    expect(packSpeed(fixed.legends.pack)).toBeGreaterThan(packSpeed(pack));
    expect(campJobs(fixed)).toEqual({ free: false, left: 1 });
    const both = doCampJob(fixed, 'refuel');
    expect(both.legends.pack.fuel).toBeCloseTo(0.85);
    expect(doCampJob(both, 'scout')).toBe(both);
  });

  it('is never a dead end, and the explore route brings a kit', () => {
    const save = openPack(startExpedition(defaultSave(), 'ridge-runner'));
    expect(settleStage(save, { ...stage, cleared: false, fuelShare: 0 }).legends.pack.fuel).toBe(PACK_MIN_FUEL);
    expect(settleStage(completeExpeditionStage(save), { ...stage, explored: true }).legends.pack.kits).toBe(2);
  });
});

describe('places and tools', () => {
  it('hides every place somewhere a player can meet it, and pays once', () => {
    const met = new Set<string>();
    for (const biome of BIOMES) {
      for (let seed = 1; seed <= 90; seed += 1) {
        for (const kind of ['ridge', 'old'] as const) {
          const place = secretOn(buildSideRoad(kind, 306, 606, seed * 7919, biome, 'adventure'), seed * 7919, biome);
          if (!place) continue;
          met.add(place.id);
          expect(place.x).toBeGreaterThan(306 + SIDE_PART);
          expect(place.x).toBeLessThan(606 - SIDE_PART);
        }
      }
    }
    expect(met.size).toBe(WORLD_SECRETS.length);
    const first = findSecret(defaultSave(), WORLD_SECRETS[0]!.id);
    expect(first).toMatchObject({ first: true });
    expect(first.save.currency).toBe(SECRET_COINS);
    expect(findSecret(first.save, WORLD_SECRETS[0]!.id)).toMatchObject({ first: false, save: { currency: SECRET_COINS } });
  });

  it('builds a tool from three relics, keeps them, and carries one tool at a time', () => {
    const [detector, falcon] = EXPLORER_TOOLS;
    expect(buildTool(withRelics(defaultSave(), detector!.biome, 2), detector!.id).legends.tools).toEqual([]);
    const ready = withRelics(defaultSave(), detector!.biome, 3);
    const built = buildTool(ready, detector!.id);
    expect(built.legends).toMatchObject({ tools: [detector!.id], tool: detector!.id });
    expect(built.uncharted.specials.relics).toHaveLength(3);
    expect(carryTool(built, falcon!.id)).toBe(built);
    expect(carryTool(built, null).legends.tool).toBeNull();
  });
});

describe('postcards and replays', () => {
  const moment = { kind: 'spectacular-jump' as const, label: 'Spectacular jump', distance: 120 };
  const track = Array.from({ length: 120 }, (_, i) => ({ x: 90 + i * 0.5, y: 4 + Math.max(0, 3 - Math.abs(i - 66) * 0.1), ground: 4 }));
  const about = { id: 'a', biome: 'snow' as const, vehicleId: 'ridge-runner' as const, date: '2027-01-02' };

  it('draws the jump and keeps it through a save', () => {
    expect(bestMoment([{ kind: 'clean-landing', label: '', distance: 1 }])).toBeNull();
    const card = makePostcard(moment, track, about)!;
    expect(Math.max(...card.path)).toBeGreaterThan(20);
    expect(Math.max(...card.road)).toBe(0);
    const { save } = addPostcard(defaultSave(), card);
    expect(validateSave(JSON.parse(JSON.stringify(save))).legends.postcards).toEqual([card]);
  });

  it('never gives up a kept card and never grows past the limit', () => {
    const card = makePostcard(moment, track, about)!;
    let save = defaultSave();
    for (let i = 0; i < POSTCARD_LIMIT; i += 1) save = addPostcard(save, { ...card, id: `c${i}`, score: i, kept: i === 0 }).save;
    save = addPostcard(save, { ...card, id: 'new', score: 50 }).save;
    expect(save.legends.postcards).toHaveLength(POSTCARD_LIMIT);
    const ids = save.legends.postcards.map((item: Postcard) => item.id);
    expect(ids).toContain('c0');
    expect(ids).not.toContain('c1');
    expect(addPostcard(save, { ...card, id: 'weak', score: 1 }).added).toBe(false);
  });

  it('records one short clip around the best moment, however long the run is', () => {
    const state = createTrack();
    for (let i = 0; i < 60 * 300; i += 1) {
      recordTrack(state, 1 / 60, { x: i * 0.2, y: 2, qz: 0, qw: 1, ground: 1, lane: 0 });
      if (i > 3000) offerClip(state, { ...moment, distance: 600 }, 400, null, false);
    }
    const { clip } = state;
    expect(clip).not.toBeNull();
    expect(state.recent.length).toBeLessThanOrEqual(104);
    expect(clipSeconds(clip!)).toBeLessThan(5.3);
    expect(clipAt(clip!, clip!.peak).x).toBeCloseTo(3001 * 0.2, -1);
  });
});

describe('the coach', () => {
  const samples = (pace: (x: number) => number): GhostSample[] => {
    const list: GhostSample[] = [];
    let t = 0;
    for (let x = 0; x <= 480; x += 2) {
      list.push({ t, x: x + 6, y: 0, pitch: 0 });
      t += 2 / pace(x);
    }
    return list;
  };

  it('finds the stretch that cost the time and names what was done there', () => {
    const log = createCoachLog();
    for (let distance = 0; distance < 480; distance += 0.25) {
      const slow = distance > 180 && distance < 240;
      logCoach(log, { dt: 1 / 60, distance, throttle: slow ? 0 : 1, brake: slow ? 1 : 0, grounded: true, slip: 0, hard: false, climbing: false });
    }
    const report = coachReport(log, { finished: true, reason: 'finish', distance: 480, samples: samples((x) => (x > 180 && x < 240 ? 8 : 16)), previous: samples(() => 15) })!;
    expect(report).toMatchObject({ cause: 'brake', from: 180, to: 240 });
    expect(report.sectors).toHaveLength(8);
    expect(report.sectors.reduce((sum, item) => sum + item.delta, 0)).toBeCloseTo(report.total!, 5);
    expect(report.praise).toMatch(/faster than your best/);
  });

  it('says nothing about a run that hardly began, and compares nothing without an earlier run', () => {
    const log = createCoachLog();
    logCoach(log, { dt: 1, distance: 10, throttle: 1, brake: 0, grounded: true, slip: 0, hard: true, climbing: false });
    expect(coachReport(log, { finished: false, reason: 'crash', distance: 20, samples: [], previous: null })).toBeNull();
    const report = coachReport(log, { finished: false, reason: 'rollover', distance: 90, samples: samples(() => 10), previous: null })!;
    expect(report.sectors).toEqual([]);
    expect(report.title).toBe('Keep it on its wheels');
  });
});

describe('Festival 2.0', () => {
  it('has seven different days in a row and keeps four weeks open', () => {
    const days = ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'].map((key) => festivalDay(key).name);
    expect(new Set(days).size).toBe(FESTIVAL_DAYS.length);
    expect(previousFestivalDates()).toHaveLength(FESTIVAL_ARCHIVE_DAYS);
  });

  it('gives a medal for how well it went and only keeps a better one, without paying twice', () => {
    const save = defaultSave();
    const hunt = festivalBoard(save, '2027-01-02').find((item) => item.goals)!;
    expect(hunt.theme).toBe(festivalDay('2027-01-02').theme);
    const run = (goalsCleared: number) => ({ mode: hunt.mode, biome: hunt.biome, finished: false, goalsCleared });
    expect(festivalMedal(hunt, run(hunt.goals! - 1)).medal).toBe('none');
    expect(festivalMedal(hunt, run(hunt.goals!)).medal).toBe('bronze');
    const silver = recordFestivalScore(save, hunt, run(hunt.goals! + 2));
    const gold = recordFestivalScore(silver.save, hunt, run(hunt.goals! + 4));
    expect(gold.save.legends.festival).toEqual([{ id: hunt.id, medal: 'gold', value: hunt.goals! + 4 }]);
    expect(recordFestivalScore(gold.save, hunt, run(hunt.goals!)).save).toBe(gold.save);
    expect(gold.save.currency).toBe(save.currency);
  });
});

describe('saves', () => {
  it('moves a version 10 save to 11, keeps everything, and lets old rivals remember', () => {
    const { legends: _legends, ...old } = defaultSave();
    const before = { ...old, version: 10, currency: 777, joy: { ...defaultJoy(), rivals: { 'bot-2': { races: 9, wins: 5, losses: 4, close: 2, rematches: 1, streak: 0, lastLine: '' } } } };
    const save = migrateSave(before);
    expect(save).toMatchObject({ version: 11, currency: 777 });
    expect(save.legends.rivals['bot-2']!.points).toBe(17);
    expect(save.joy.rivals['bot-2']!.races).toBe(9);
  });

  it('drops broken values instead of the save', () => {
    const save = validateSave({ ...defaultSave(), legends: { recentThemes: ['nope', 'storm'], themeBests: { storm: -4, open: 50 }, rivals: { 'bot-1': { points: 'x' } }, pack: { fuel: 9, wear: -1 }, postcards: [{}, 3], secrets: ['secret-snow-1', 'x'], tools: ['gun'], tool: 'gun', festival: 'no' } });
    expect(save.legends).toMatchObject({ recentThemes: ['storm'], postcards: [], secrets: ['secret-snow-1'], tools: [], tool: null, festival: [] });
    expect(save.legends.pack.fuel).toBeLessThanOrEqual(1);
    expect(save.legends.pack.wear).toBeGreaterThanOrEqual(0);
  });

  it('stays small with everything full', () => {
    const point = Array.from({ length: 32 }, () => 123);
    const card = { id: 'x'.repeat(30), kind: 'recovery', label: 'Saved it at the last moment', biome: 'countryside', vehicleId: 'ridge-runner', distance: 1234, date: '2027-01-02', score: 400, kept: false, road: point, path: point } as Postcard;
    const save = withLegends(defaultSave(), { postcards: Array.from({ length: 12 }, (_, i) => ({ ...card, id: `${i}` })), secrets: WORLD_SECRETS.map((item) => item.id), festival: Array.from({ length: 120 }, (_, i) => ({ id: `2027-01-${i}-short`, medal: 'gold' as const, value: 22.35 })) });
    expect(JSON.stringify(save.legends).length).toBeLessThan(20_000);
  });
});

describe('driving well still matters', () => {
  it('pays a skilled driver clearly more than a held throttle on themed ridges', () => {
    const pay = (driver: () => Parameters<typeof driveSolo>[0]['driver']) => {
      let sum = 0;
      for (const theme of RIDGE_THEMES) for (const seed of [7932, 15851]) sum += driveSolo({ seed, biome: 'countryside', mode: 'adventure', vehicle: 'ridge-runner', driver: driver(), theme, maxSeconds: 100 }).score.totalAward;
      return sum / (RIDGE_THEMES.length * 2);
    };
    const gas = pay(() => gasOnly);
    const good = pay(() => skilled({ crest: 1.1 }));
    expect(good, JSON.stringify({ gas, good })).toBeGreaterThan(gas * 1.25);
  }, 90_000);
});
