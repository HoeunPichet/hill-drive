import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { PAINTS, paintFor } from '../../src/shared/config';
import type { SaveData } from '../../src/shared/types';
import { defaultSave, validateSave } from '../../src/storage/schema';
import { createFuel } from '../../src/game/gameplay/fuel';
import { buyPaint } from '../../src/game/gameplay/economy';
import { createRush, RUSH_MAX } from '../../src/game/gameplay/rush';
import { BOT_PROFILES, BOT_RUSH_DELAY, decideBotRush } from '../../src/game/race/bots';
import { applyPersonality } from '../../src/game/race/rivals';
import { raceAward } from '../../src/game/race/rewards';
import { raceCourseOk, resolveRaceSeed } from '../../src/game/race/seed';
import { createArcade, gateSeconds, settleArcade, stepArcade, ARCADE_SEEDS } from '../../src/game/specials/arcade';
import { BOSSES, bossGate, bossStars, createDuel, gatesWon, settleBoss, stepDuel } from '../../src/game/specials/bosses';
import { SPECIAL_KINDS, specialCards, specialSummary } from '../../src/game/specials/boards';
import { CARGO_JOBS, CARGO_TYPES, cargoGate, cargoGrade, createCargo, settleCargo, stepCargo } from '../../src/game/specials/cargo';
import { createElimination, CUT_SECONDS, eliminationHud, eliminationPlace, settleElimination, stepElimination, type EliminationRacer } from '../../src/game/specials/elimination';
import * as items from '../../src/game/specials/powerups';
import { createSolo } from '../../src/game/specials/solo';
import { defaultSpecials, parseSpecials, specialsOf, withSpecials } from '../../src/game/specials/state';
import { ARENAS, createStunt, settleStunt, stepStunt, varietyShare } from '../../src/game/specials/stunt';
import { createTreasure, settleTreasure, stepTreasure, TREASURE_BIOMES, treasureCourse, TREASURE_DISTANCE } from '../../src/game/specials/treasure';
import { buildRoute, CACHE_SPEED, forkAt, FORK_LENGTH, openCaches } from '../../src/game/uncharted/routes';
import { botDriver, driveCourse, holdThrottle } from './race-sim';
import { driveSpecial, flipDriver, levelDriver } from './special-sim';

const DT = 1 / 60;
const ALL = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'] as SaveData['unlockedBiomes'];
const open = (): SaveData => ({ ...defaultSave(), unlockedBiomes: ALL });

beforeAll(() => RAPIER.init());

describe('save state', () => {
  it('gives an old save empty tables and keeps its progress', () => {
    const old = { ...defaultSave(), currency: 777 } as unknown as Record<string, unknown>;
    const { specials: _, ...uncharted } = defaultSave().uncharted as unknown as Record<string, unknown>;
    const read = validateSave({ ...old, uncharted });
    expect(specialsOf(read)).toEqual(defaultSpecials());
    expect(read.currency).toBe(777);
  });

  it('survives a round trip and drops damaged entries only', () => {
    const filled = withSpecials(defaultSave(), { bosses: { drover: { wins: 2, losses: 1, bestTime: 66.2, stars: 3 } }, relics: ['relic-snow-1'], arcade: { snow: 640 }, cargo: { 'seed-run': { grade: 'A', integrity: 88, time: 41 } } });
    expect(specialsOf(validateSave(JSON.parse(JSON.stringify(filled))))).toEqual(specialsOf(filled));
    const bad = parseSpecials({ bosses: { drover: { wins: 1, losses: 0, bestTime: -4, stars: 99 }, 'no way!': { wins: 5 } }, cargo: { 'seed-run': { grade: 'Z' } }, arcade: { snow: NaN, desert: 300 }, relics: 'x' });
    expect(bad.bosses).toEqual({ drover: { wins: 1, losses: 0, bestTime: null, stars: 3 } });
    expect(bad.cargo).toEqual({});
    expect(bad.arcade).toEqual({ desert: 300 });
    expect(bad.relics).toEqual([]);
  });

  it('builds a board for every mode, with the first card open to a new player', () => {
    for (const kind of SPECIAL_KINDS) {
      const cards = specialCards(defaultSave(), kind);
      expect(cards.length, kind).toBeGreaterThanOrEqual(3);
      expect(cards[0]!.locked, kind).toBe('');
      expect(specialSummary(defaultSave(), kind), kind).not.toBe('');
    }
    expect(specialCards(defaultSave(), 'boss').slice(1).every((card) => card.locked)).toBe(true);
  });
});

describe('Boss Race', () => {
  it('gives a gate to whoever is there first, once', () => {
    const duel = createDuel(1000);
    expect(stepDuel(duel, 249, 240)).toBeNull();
    expect(stepDuel(duel, 251, 250.5)).toEqual({ index: 0, winner: 'player' });
    expect(stepDuel(duel, 252, 251)).toBeNull();
    expect(stepDuel(duel, 480, 500)).toEqual({ index: 1, winner: 'boss' });
    expect(gatesWon(duel)).toBe(1);
    expect([bossStars(false, 3, 0), bossStars(true, 0, 2), bossStars(true, 2, 1), bossStars(true, 3, 0)]).toEqual([0, 1, 2, 3]);
  });

  it('opens the next boss, pays the first win in full, and settles a run once', () => {
    const [first, second] = BOSSES;
    expect(bossGate(open(), second!).ok).toBe(false);
    const won = settleBoss(open(), 'run-1', first!, { won: true, time: 64, gates: 3, revivals: 0 });
    expect(won.save.currency).toBe(won.result.coins);
    expect(won.save.cosmetics.unlockedPaints).toContain(first!.paint);
    expect(won.save.trophies).toContain(first!.trophy);
    expect(bossGate(won.save, second!).ok).toBe(true);
    expect(settleBoss(won.save, 'run-1', first!, { won: true, time: 60, gates: 3, revivals: 0 }).save).toEqual(won.save);
    const rematch = settleBoss(won.save, 'run-2', first!, { won: true, time: 70, gates: 3, revivals: 0 });
    expect(rematch.result.coins).toBeLessThan(first!.coins / 2);
    expect(rematch.save.trophies.filter((id) => id === first!.trophy)).toHaveLength(1);
    expect(specialsOf(rematch.save).bosses[first!.id]).toEqual({ wins: 2, losses: 0, bestTime: 64, stars: 3 });
  });

  it('can be beaten in the starter by good driving, and the later ones not by full gas alone', () => {
    for (const boss of BOSSES) {
      expect(raceCourseOk(boss.seed, boss.biome, boss.distance), boss.id).toBe(true);
      expect(resolveRaceSeed(boss.biome, boss.seed, boss.distance)).toBe(boss.seed);
      const course = { seed: boss.seed, biome: boss.biome, vehicle: 'ridge-runner' as const, distance: boss.distance, obstacles: true, gravity: boss.rule.gravity, startRush: boss.rule.startRush, strict: true };
      const rival = driveCourse({ ...course, lookAhead: boss.profile.lookAhead, driver: botDriver(boss.profile, boss.seed, 0), rush: (view, ready) => decideBotRush(boss.personality, 'hard', ready, view, boss.rushDelay) });
      // The best of four tries, the way a player who wants the trophy comes back for it.
      const tries = [2, 3, 4, 5].map((index) => driveCourse({ ...course, lookAhead: 20, driver: botDriver(BOT_PROFILES.hard, boss.seed, index), rush: (view, ready) => decideBotRush(index % 2 ? 'risk' : 'consistent', 'hard', ready, view, 0.3) }));
      const skilled = tries.sort((a, b) => a.time - b.time)[0]!;
      expect(rival.finished && skilled.finished, boss.id).toBe(true);
      expect(skilled.time, boss.id).toBeLessThan(rival.time);
      if (boss === BOSSES[0]) continue;
      const gas = driveCourse({ ...course, lookAhead: 14, driver: holdThrottle, rush: (view) => view.grounded });
      expect(gas.time, boss.id).toBeGreaterThan(rival.time);
    }
  }, 240_000);
});

describe('Elimination Race', () => {
  const field = (...progress: number[]): EliminationRacer[] => progress.map((value, index) => ({ id: index ? `bot-${index}` : 'player', name: index ? `Bot ${index}` : 'You', isPlayer: index === 0, progress: value, revivals: 0 }));
  const until = (state: ReturnType<typeof createElimination>, racers: EliminationRacer[], seconds: number) => { const gone: string[] = []; for (let t = 0; t < seconds; t += DT) { const out = stepElimination(state, DT, racers); if (out) gone.push(out.id); } return gone; };

  it('cuts the last racer at each bell until one is left', () => {
    const state = createElimination();
    expect(until(state, field(300, 280, 290, 270), CUT_SECONDS[0]! - 1)).toEqual([]);
    expect(until(state, field(300, 280, 290, 270), 2)).toEqual(['bot-3']);
    expect(until(state, field(600, 580, 590, 0), CUT_SECONDS[1]!)).toEqual(['bot-1']);
    expect(until(state, field(800, 0, 790, 0), CUT_SECONDS[2]!)).toEqual(['bot-2']);
    expect(state.winner).toBe('player');
    expect([eliminationPlace(state, 'player', 4), eliminationPlace(state, 'bot-3', 4)]).toEqual([1, 4]);
  });

  it('breaks a tie by revivals, then for the player, and ends at the finish line', () => {
    const level = createElimination();
    const racers = field(200, 200.05, 300, 300);
    racers[1]!.revivals = 1;
    level.left = DT / 2;
    expect(stepElimination(level, DT, racers)?.id).toBe('bot-1');
    const even = createElimination();
    even.left = DT / 2;
    expect(stepElimination(even, DT, field(200, 200, 300, 300))?.id).toBe('bot-1');
    const done = createElimination();
    stepElimination(done, DT, field(2000, 1500, 1990, 1600), 2000);
    expect(done.winner).toBe('player');
    expect(done.out).toEqual(['bot-1', 'bot-3', 'bot-2']);
    expect(eliminationHud(createElimination(), field(10, 40, 50, 60)).danger).toBe(true);
  });

  it('pays a streak with a limit, ends it on a loss, and pays nothing for waiting or leaving', () => {
    let save = defaultSave();
    const pays: number[] = [];
    for (let run = 0; run < 8; run += 1) {
      const settled = settleElimination(save, `win-${run}`, 'medium', { place: 1, survived: 57, order: [], distance: 850 });
      pays.push(settled.result.coins);
      save = settled.save;
    }
    expect(pays[1]).toBeGreaterThan(pays[0]!);
    expect(pays[7]).toBe(pays[6]);
    const lost = settleElimination(save, 'loss', 'medium', { place: 3, survived: 42, order: [], distance: 600 });
    expect(specialsOf(lost.save).elimination.medium).toMatchObject({ streak: 0, bestStreak: 8, wins: 8, runs: 9 });
    expect(settleElimination(lost.save, 'loss', 'medium', { place: 1, survived: 42, order: [], distance: 600 }).save).toEqual(lost.save);
    expect(settleElimination(save, 'idle', 'hard', { place: 4, survived: 24, order: [], distance: 3 }).result.coins).toBe(0);
    expect(settleElimination(save, 'left', 'hard', { place: 4, survived: 24, order: [], distance: 400, left: true }).result.coins).toBe(0);
  });

  it('leaves room on easy and asks for clean driving on hard', () => {
    const seed = resolveRaceSeed('countryside', 4242, 2000);
    const at = (driver: Parameters<typeof driveCourse>[0]['driver'], rush: Parameters<typeof driveCourse>[0]['rush'], seconds: number) => {
      let best = 0;
      driveCourse({ seed, biome: 'countryside', vehicle: 'ridge-runner', distance: 900, lookAhead: 20, obstacles: true, driver, rush, onStep: (x, _, time) => { if (time <= seconds) best = Math.max(best, x); } });
      return best;
    };
    const end = CUT_SECONDS.reduce((sum, item) => sum + item, 0);
    const gas = at(holdThrottle, (view) => view.grounded, end);
    const rival = (difficulty: 'easy' | 'hard') => at(botDriver(applyPersonality(BOT_PROFILES[difficulty], 'consistent'), seed, 1), (view, ready) => decideBotRush('consistent', difficulty, ready, view, BOT_RUSH_DELAY[difficulty]), end);
    expect(rival('easy')).toBeLessThan(gas);
    expect(rival('hard')).toBeGreaterThan(gas);
  }, 120_000);
});

describe('Stunt Arena', () => {
  const ground = { dt: DT, x: 0, pitch: 0, flying: false, grounded: true, upY: 1, perfect: false, wreck: false, reviving: false };
  const jump = (state: ReturnType<typeof createStunt>, x: number, spin: number, air = 1) => {
    for (let t = 0, steps = Math.round(air / DT); t < steps; t += 1) stepStunt(state, { ...ground, x, flying: true, grounded: false, pitch: (spin * t) / steps });
    return stepStunt(state, { ...ground, x: x + 20 });
  };
  const hold = (state: ReturnType<typeof createStunt>, x: number) => { for (let t = 0; t < 0.8; t += DT) stepStunt(state, { ...ground, x }); };

  it('scores a landing only when the vehicle stays on its wheels', () => {
    const state = createStunt([{ startX: 100, endX: 140 } as never]);
    expect(jump(state, 100, Math.PI * 2).landed?.label).toBe('Backflip in the zone');
    expect(state.score).toBe(0);
    stepStunt(state, { ...ground, x: 121, wreck: true });
    hold(state, 122);
    expect(state.score).toBe(0);
    expect(state.tally).toEqual({});
    jump(state, 200, -Math.PI * 2);
    hold(state, 221);
    expect(state.score).toBeGreaterThan(600);
    expect(Object.keys(state.tally)).toEqual(['Front flip']);
    expect(Object.values(state.tally).reduce((sum, item) => sum + item.points, 0)).toBe(state.score);
  });

  it('scores a wheelie that comes down, and not a short one or a wrecked one', () => {
    const roll = (seconds: number, end: object) => { const state = createStunt([]); for (let t = 0; t < seconds; t += DT) stepStunt(state, { ...ground, x: 100 + t, nose: 0.4 }); stepStunt(state, { ...ground, x: 104, ...end }); hold(state, 105); return state.score; };
    expect(roll(1.5, {})).toBeGreaterThan(300);
    expect(roll(0.4, {})).toBe(0);
    expect(roll(1.5, { wreck: true })).toBe(0);
    expect(roll(30, {})).toBe(roll(3, {}));
  });

  it('pays less for the same trick and nothing for hopping on one spot', () => {
    expect([0, 1, 2, 3, 4].map((n) => varietyShare(Array(n).fill('backflip'), 'backflip'))).toEqual([1, 0.7, 0.5, 0.35, 0.25]);
    const state = createStunt([]);
    jump(state, 100, 0);
    hold(state, 120);
    const once = state.score;
    jump(state, 105, 0);
    hold(state, 125);
    expect(state.score).toBe(once);
  });

  it('pays a medal once and keeps the best score', () => {
    const state = { ...createStunt([]), score: 9000 };
    const first = settleStunt(open(), 'a', ARENAS[0]!, state);
    expect(first.result).toMatchObject({ medal: 'silver', stars: 2, newBest: true });
    const second = settleStunt(first.save, 'b', ARENAS[0]!, { ...state, score: 3500 });
    expect(second.result.coins).toBeLessThan(first.result.coins / 2);
    expect(specialsOf(second.save).stunt[ARENAS[0]!.id]).toEqual({ best: 9000, medal: 'silver' });
  });

  it('rewards flips over plain jumps in every arena, and ends by the clock', () => {
    for (const arena of ARENAS) {
      const score = (driver: 'flip' | 'level') => { const rules = createSolo(open(), { kind: 'stunt', id: arena.id })!; const run = driveSpecial(rules, { vehicle: 'rally-car', driver: driver === 'flip' ? flipDriver(rules) : levelDriver() }); expect(run.reason).toBe('finish'); return run.hud.score!; };
      const flips = score('flip');
      expect(flips, arena.id).toBeGreaterThan(score('level'));
      expect(flips, arena.id).toBeGreaterThan(arena.limits.silver);
    }
  }, 240_000);
});

describe('Cargo Delivery', () => {
  const step = { dt: DT, speed: 10, grounded: true, impact: null, wreck: false, reviving: false };
  it('breaks glass sooner than crates, bounds each knock, and takes the same for every wreck', () => {
    const glass = createCargo();
    const crates = createCargo();
    stepCargo(glass, 'glass', { ...step, impact: 5 });
    stepCargo(crates, 'crates', { ...step, impact: 5 });
    expect(glass.integrity).toBeLessThan(100);
    expect(crates.integrity).toBe(100);
    stepCargo(crates, 'crates', { ...step, impact: 500 });
    expect(crates.integrity).toBe(72);
    const wrecked = createCargo();
    let lost = false;
    for (let i = 0; i < 4; i += 1) { lost = stepCargo(wrecked, 'stone', { ...step, wreck: true }).lost; if (i < 3) expect(lost).toBe(false); }
    expect(lost).toBe(true);
    const waiting = createCargo();
    for (let t = 0; t < 1; t += DT) stepCargo(waiting, 'liquid', { ...step, reviving: true, speed: t * 40 });
    expect(waiting.integrity).toBe(100);
  });

  it('spills for stamping and not for a smooth start', () => {
    const drive = (accel: (time: number) => number) => { const state = createCargo(); let speed = 0; for (let t = 0; t < 8; t += DT) { speed = Math.max(0, speed + accel(t) * DT); stepCargo(state, 'liquid', { ...step, speed }); } return state.integrity; };
    expect(drive(() => 1.5)).toBe(100);
    expect(drive((t) => (Math.floor(t / 0.75) % 2 ? -9 : 9))).toBeLessThan(90);
  });

  it('grades, opens the next job, and pays a better grade in full and a repeat at less', () => {
    const job = CARGO_JOBS[0]!;
    expect([cargoGrade(job, 95, job.par), cargoGrade(job, 95, job.par + 1), cargoGrade(job, 50, 20), cargoGrade(job, 20, 20)]).toEqual(['S', 'A', 'B', 'C']);
    const fail = settleCargo(open(), 'x', job, { ...createCargo(), integrity: 0 }, { delivered: true, time: 30, distance: 600 });
    expect(fail.result.cleared).toBe(false);
    expect(cargoGate(fail.save, CARGO_JOBS[1]!).ok).toBe(false);
    const b = settleCargo(open(), 'a', job, { ...createCargo(), integrity: 50 }, { delivered: true, time: 40, distance: 600 });
    expect(cargoGate(b.save, CARGO_JOBS[1]!).ok).toBe(true);
    const s = settleCargo(b.save, 'b', job, createCargo(), { delivered: true, time: 36, distance: 600 });
    const again = settleCargo(s.save, 'c', job, createCargo(), { delivered: true, time: 36.5, distance: 600 });
    expect(s.result.coins).toBeGreaterThan(b.result.coins);
    expect(again.result.coins).toBeLessThan(s.result.coins / 2);
    expect(specialsOf(again.save).cargo[job.id]).toMatchObject({ grade: 'S', time: 36 });
    expect(Object.keys(CARGO_TYPES)).toHaveLength(4);
  });

  it('can be delivered in the starter for every job', () => {
    for (const job of CARGO_JOBS) {
      const best = [levelDriver(), levelDriver({ crest: 1.5, saver: true })].map((driver) => {
        const rules = createSolo(open(), { kind: 'cargo', id: job.id })!;
        const run = driveSpecial(rules, { vehicle: 'ridge-runner', driver });
        return rules.settle(open(), 'x', { reason: run.reason as 'finish', distance: run.distance, time: run.time, coins: 0, powers: run.powers }).result.grade;
      });
      expect(best.some((grade) => grade && grade !== 'C'), `${job.id} ${best.join()}`).toBe(true);
    }
  }, 240_000);
});

describe('Treasure Expedition', () => {
  it('digs only at a standstill on the spot', () => {
    const state = createTreasure(treasureCourse(open(), 'desert'));
    const cache = state.course.caches[0]!;
    const at = (speed: number, seconds: number, x = cache.x) => { let found = null; for (let t = 0; t < seconds; t += DT) found ??= stepTreasure(state, { dt: DT, x, y: cache.y, speed, grounded: true }).found; return found; };
    expect(at(8, 3)).toBeNull();
    expect(at(0, 3, cache.x + 12)).toBeNull();
    expect(at(0, 1.1)).toBe(cache);
    expect(at(0, 3)).toBeNull();
  });

  it('keeps relics for good, never pays one twice, and moves the supplies of a finished ridge', () => {
    let save = open();
    const trip = (run: string, ids: number[], finished = true) => {
      const state = createTreasure(treasureCourse(save, 'snow'));
      for (const index of ids) if (!state.course.caches[index]!.known) state.course.caches[index]!.found = true;
      const settled = settleTreasure(save, run, 'snow', state, { finished, time: 60 });
      save = settled.save;
      return settled.result;
    };
    const first = trip('1', [0, 1], false);
    expect(specialsOf(save).relics).toHaveLength(2);
    expect(treasureCourse(save, 'snow').caches.filter((cache) => cache.known)).toHaveLength(2);
    const repeat = trip('2', [0, 1]);
    expect(repeat.coins).toBeLessThanOrEqual(20);
    expect(first.coins).toBeGreaterThan(0);
    expect(trip('3', [2, 3, 4]).unlocked).toEqual(['Relic totem']);
    expect(save.trophies).toContain('relics-snow');
    const supplies = treasureCourse(save, 'snow');
    expect(supplies.supplies).toBe(true);
    trip('4', [0]);
    expect(specialsOf(save).relics).toHaveLength(5);
    expect(treasureCourse(save, 'snow').caches.map((cache) => cache.x)).not.toEqual(supplies.caches.map((cache) => cache.x));
  });

  it('gives the set of all five ridges one paint, and every ridge can be crossed', () => {
    let save = open();
    for (const biome of TREASURE_BIOMES) {
      const state = createTreasure(treasureCourse(save, biome));
      expect(state.course.caches.filter((cache) => cache.high)).toHaveLength(2);
      for (const cache of state.course.caches) cache.found = true;
      save = settleTreasure(save, biome, biome, state, { finished: true, time: 60 }).save;
      const rules = createSolo(open(), { kind: 'treasure', id: biome })!;
      const run = driveSpecial(rules, { vehicle: 'ridge-runner', driver: levelDriver({ crest: 1.3 }) });
      expect(run.reason, biome).toBe('finish');
      expect(run.distance, biome).toBeGreaterThanOrEqual(TREASURE_DISTANCE);
    }
    expect(save.cosmetics.unlockedPaints).toContain('aurum');
    expect(specialsOf(save).relics).toHaveLength(25);
  }, 240_000);
});

describe('power-ups', () => {
  const targets = () => ({ fuel: createFuel(100), rush: createRush(true) });
  it('holds one item, refreshes the same kind, and waits between two', () => {
    const state = items.createPowers(true);
    expect(items.pickPower(state, 'nitro')).toBe(true);
    expect(items.pickPower(state, 'magnet')).toBe(false);
    expect(items.usePower(state, targets())).toBe('nitro');
    expect(items.powerDrive(state)).toEqual({ engine: items.NITRO_ENGINE, top: items.NITRO_TOP });
    items.pickPower(state, 'nitro');
    expect(items.usePower(state, targets())).toBeNull();
    items.stepPowers(state, 1);
    expect(items.usePower(state, targets())).toBe('nitro');
    expect(state.active).toEqual([{ kind: 'nitro', remaining: items.POWER_UPS.nitro.duration }]);
    items.stepPowers(state, 3);
    expect(items.powerDrive(state)).toEqual({ engine: 1, top: 1 });
  });

  it('spends the shield on one wreck, and the multiplier has a cap', () => {
    const state = items.createPowers(true);
    items.pickPower(state, 'shield');
    items.usePower(state, targets());
    expect([items.powersOnWreck(state), items.powersOnWreck(state)]).toEqual([true, false]);
    state.active = [{ kind: 'multiplier', remaining: 9 }];
    let extra = 0;
    for (let i = 0; i < 100; i += 1) extra += items.multiplierBonus(state, 1);
    expect(extra).toBe(items.MULTIPLIER_CAP);
  });

  it('repairs fuel and Rush within their limits and does nothing where items are off', () => {
    const state = items.createPowers(true);
    const to = targets();
    to.fuel.fuel = 90;
    to.rush.value = 80;
    items.pickPower(state, 'repair');
    items.usePower(state, to);
    expect(to.fuel.fuel).toBe(100);
    expect(to.rush.value).toBe(RUSH_MAX);
    expect(items.pickPower(items.createPowers(false), 'nitro')).toBe(false);
  });

  it('puts the same boxes on the same course, in turn, whatever the chunks', () => {
    const whole = items.powerUpsForChunk(0, 2000, 5, 'countryside', 'race', items.RACE_POWER_UPS);
    const parts = Array.from({ length: 20 }, (_, i) => items.powerUpsForChunk(i * 100, (i + 1) * 100, 5, 'countryside', 'race', items.RACE_POWER_UPS)).flat();
    expect(parts).toEqual(whole);
    expect(whole.length).toBeGreaterThan(15);
    whole.slice(1).forEach((box, i) => expect(box.item).not.toBe(whole[i]!.item));
  });

  it('stays out of bosses and the solo modes that measure driving', () => {
    for (const [kind, id] of [['stunt', 'meadow'], ['cargo', 'seed-run'], ['treasure', 'snow']] as const) expect(createSolo(open(), { kind, id })!.powerUps).toBe(false);
    expect(createSolo(open(), { kind: 'arcade', id: 'snow' })!.powerUps).toBe(true);
  });
});

describe('Arcade Run', () => {
  it('ends by the clock, and checkpoints give less each time', () => {
    const state = createArcade();
    let over = false;
    let time = 0;
    while (!over && time < 99) { over = stepArcade(state, DT, 0).over; time += DT; }
    expect(time).toBeCloseTo(32, 0);
    expect(gateSeconds(1)).toBeGreaterThan(gateSeconds(5));
    expect(gateSeconds(99)).toBe(8.5);
    const idle = settleArcade(open(), 'x', 'snow', state, { distance: 0, coins: 0, powers: items.createPowers(true), timeUp: true });
    expect(idle.result.coins).toBe(0);
    const rich = settleArcade(open(), 'y', 'snow', state, { distance: 9000, coins: 900, powers: items.createPowers(true), timeUp: true });
    expect(rich.result.coins).toBeLessThanOrEqual(320);
    expect(Object.keys(ARCADE_SEEDS)).toHaveLength(5);
  });
});

describe('what a repeated run pays', () => {
  it('never beats winning a Hard Bot Race per minute', () => {
    const perMinute = (coins: number, seconds: number) => (coins * 60) / (seconds + 12);
    const race = perMinute(raceAward({ difficulty: 'hard', distance: 1000, opponents: 3, biome: 'countryside', vehicleId: 'ridge-runner' }, 1, true, 4), 70);
    let save = open();
    const twice = (settle: (from: SaveData, run: string) => { save: SaveData; result: { coins: number } }) => settle(settle(save, 'first').save, 'again').result.coins;
    const last = BOSSES.at(-1)!;
    expect(perMinute(twice((from, run) => settleBoss(from, run, last, { won: true, time: 88, gates: 3, revivals: 0 })), 91)).toBeLessThan(race);
    expect(perMinute(twice((from, run) => settleStunt(from, run, ARENAS[0]!, { ...createStunt([]), score: 30_000 })), 75)).toBeLessThan(race);
    for (const job of CARGO_JOBS) expect(perMinute(twice((from, run) => settleCargo(from, run, job, createCargo(), { delivered: true, time: job.par - 1, distance: job.distance })), job.par), job.id).toBeLessThan(race);
    // Full gas for two minutes with every item in use, as measured in the browser.
    expect(perMinute(twice((from, run) => settleArcade(from, run, 'snow', createArcade(), { distance: 1550, coins: 225, powers: items.createPowers(true), timeUp: false })), 116)).toBeLessThan(race / 2);
    for (let i = 0; i < 6; i += 1) save = settleElimination(save, `w${i}`, 'hard', { place: 1, survived: 57, order: [], distance: 850 }).save;
    expect(perMinute(settleElimination(save, 'w7', 'hard', { place: 1, survived: 57, order: [], distance: 850 }).result.coins, 60)).toBeLessThan(race * 1.05);
  });
});

describe('route forks', () => {
  it('builds the same route for the same choice, and each choice its own', () => {
    const build = (choice: 'safe' | 'risky' | 'explore') => buildRoute(choice, forkAt(0), 77, 'desert', 'adventure', []);
    expect(build('risky')).toEqual(build('risky'));
    expect(build('safe').pickups.map((item) => item.kind)).toEqual(['fuel']);
    expect(build('explore').pickups.map((item) => item.kind)).toEqual(['cache', 'cache', 'cache']);
    expect(build('risky').pickups.every((item) => item.kind === 'coin')).toBe(true);
  });

  it('opens a cache once, for a slow vehicle only', () => {
    const route = buildRoute('explore', forkAt(0), 77, 'desert', 'adventure', []);
    const x = route.pickups[0]!.x;
    const got = new Set<string>();
    expect(openCaches(route, x, CACHE_SPEED + 2, got)).toEqual({ coins: 0, missed: true });
    expect(openCaches(route, x, CACHE_SPEED - 1, got).coins).toBeGreaterThan(0);
    expect(openCaches(route, x, 0, got).coins).toBe(0);
  });

  it('keeps the risky ramps within the starter on every ridge', () => {
    let ramps = 0;
    for (const biome of ALL) for (const seed of [11, 502]) {
      const route = buildRoute('risky', forkAt(0), seed, biome, 'adventure', []);
      ramps += route.ramps.length;
      const base = createSolo(open(), { kind: 'arcade', id: biome })!;
      const run = driveSpecial({ ...base, seed, ramps: route.ramps, finish: forkAt(0) + FORK_LENGTH, step: () => ({}) }, { vehicle: 'ridge-runner', driver: levelDriver() });
      expect(run.reason, `${biome} ${seed}`).toBe('finish');
      expect(run.revivals, `${biome} ${seed}`).toBeLessThanOrEqual(1);
    }
    expect(ramps).toBeGreaterThan(8);
  }, 240_000);
});

describe('paint per vehicle', () => {
  it('paints one vehicle and leaves the others, and boss paint cannot be bought', () => {
    const save: SaveData = { ...defaultSave(), currency: 5000, unlockedVehicles: ['ridge-runner', 'rally-car'] };
    const jeep = buyPaint(save, 'ember', 'ridge-runner');
    const both = buyPaint(jeep, 'tide', 'rally-car');
    expect([paintFor(both, 'ridge-runner'), paintFor(both, 'rally-car')]).toEqual(['ember', 'tide']);
    const shared = buyPaint(both, 'ember', 'rally-car');
    expect(shared.currency).toBe(both.currency);
    expect(paintFor(validateSave(JSON.parse(JSON.stringify(both))), 'rally-car')).toBe('tide');
    expect(buyPaint(save, 'cinder').cosmetics.unlockedPaints).not.toContain('cinder');
    expect(PAINTS.cinder.cost).toBe(0);
  });
});
