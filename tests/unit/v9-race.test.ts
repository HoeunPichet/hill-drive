import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED, VEHICLES } from '../../src/shared/config';
import { defaultSave, migrateSave } from '../../src/storage/schema';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { constrainPlanar, readPose, spawnVehicle } from '../../src/game/physics/vehicle';
import { createRun, updateRaceRunProgress, updateRunProgress } from '../../src/game/gameplay/run';
import {
  RACE_DEFAULT_DISTANCE,
  RACE_MAX_DISTANCE,
  RACE_MIN_DISTANCE,
  parseRaceConfig,
  raceFuelCapacity,
  validateRaceDistance,
} from '../../src/game/race/config';
import { formatRaceStanding, interpolateFinishTime, rankRacers, updateTrackProgress } from '../../src/game/race/progress';
import { beginRevival, completeRevival, createRevivalState, detectRevivalReason, safeRespawnX, tickRevival } from '../../src/game/race/revival';
import { BOT_PROFILES, createBotMemory, decideBot, observeTerrain } from '../../src/game/race/bots';
import { raceAward, settleRace } from '../../src/game/race/rewards';
import { createRaceSession, markPlayerFinish, tickCountdown, tickSettle } from '../../src/game/race/session';
import { settleRun } from '../../src/game/gameplay/economy';

describe('V9 race configuration', () => {
  it('defaults new configurations to 1000 m medium with three opponents', () => {
    const save = defaultSave();
    expect(save.version).toBe(11);
    expect(save.raceConfig.distance).toBe(RACE_DEFAULT_DISTANCE);
    expect(save.raceConfig.difficulty).toBe('medium');
    expect(save.raceConfig.opponents).toBe(3);
  });

  it('rejects invalid distances at the domain boundary', () => {
    expect(validateRaceDistance(999).ok).toBe(false);
    expect(validateRaceDistance(1000.5).ok).toBe(false);
    expect(validateRaceDistance(Number.NaN).ok).toBe(false);
    expect(validateRaceDistance(RACE_MAX_DISTANCE + 1).ok).toBe(false);
    expect(validateRaceDistance(RACE_MIN_DISTANCE)).toEqual({ ok: true, distance: 1000 });
    expect(validateRaceDistance('2500')).toEqual({ ok: true, distance: 2500 });
  });

  it('migrates version 5 saves without losing progress', () => {
    const save = migrateSave({
      ...defaultSave(),
      version: 5,
      currency: 140,
      bestDistance: 600,
      raceConfig: undefined,
      raceStats: undefined,
    });
    expect(save.version).toBe(11);
    expect(save.currency).toBe(140);
    expect(save.bestDistance).toBe(600);
    expect(save.raceConfig.distance).toBe(1000);
    expect(save.raceStats.races).toBe(0);
  });

  it('parses a stored race configuration and falls back from invalid distance', () => {
    const parsed = parseRaceConfig({ difficulty: 'hard', distance: 12, opponents: 9 });
    expect(parsed.difficulty).toBe('hard');
    expect(parsed.distance).toBe(1000);
    expect(parsed.opponents).toBe(3);
  });
});

describe('V9 race progress and ranking', () => {
  it('measures progress from the common start line and ignores reverse travel', () => {
    expect(updateTrackProgress(0, 6)).toBe(0);
    expect(updateTrackProgress(0, 46)).toBe(40);
    expect(updateTrackProgress(40, 30)).toBe(40);
  });

  it('interpolates close finishes and ranks finishers ahead of unfinished racers', () => {
    const time = interpolateFinishTime(1004, 1008, 1000, 50, 1 / 60);
    expect(time).not.toBeNull();
    expect(time!).toBeGreaterThan(49.9);
    expect(time!).toBeLessThan(50);
    const ranked = rankRacers([
      { id: 'bot-1', name: 'Ridge', mark: 'R', progress: 1000, finishTime: 51.2, finished: true, dnf: false, revivals: 1, isPlayer: false },
      { id: 'player', name: 'You', mark: 'Y', progress: 1000, finishTime: 50.4, finished: true, dnf: false, revivals: 0, isPlayer: true },
      { id: 'bot-2', name: 'Dust', mark: 'D', progress: 880, finishTime: null, finished: false, dnf: true, revivals: 3, isPlayer: false },
    ]);
    expect(ranked.map((row) => row.id)).toEqual(['player', 'bot-1', 'bot-2']);
  });

  it('ranks the player ahead of bots when everyone is still on the start line', () => {
    const ranked = rankRacers([
      { id: 'bot-1', name: 'Ridge', mark: 'R', progress: 0, finishTime: null, finished: false, dnf: false, revivals: 0, isPlayer: false },
      { id: 'player', name: 'You', mark: 'Y', progress: 0, finishTime: null, finished: false, dnf: false, revivals: 0, isPlayer: true },
    ]);
    expect(ranked[0]?.id).toBe('player');
  });

  it('does not invent finish times for unfinished racers', () => {
    const ranked = rankRacers([
      { id: 'player', name: 'You', mark: 'Y', progress: 640, finishTime: null, finished: false, dnf: true, revivals: 2, isPlayer: true },
    ]);
    expect(ranked[0]?.finishTime).toBeNull();
  });
});

describe('V9 revival and lifecycle', () => {
  it('starts a one-second revival and completes once', () => {
    const state = createRevivalState();
    beginRevival(state, 'crash');
    beginRevival(state, 'rollover');
    expect(state.count).toBe(1);
    expect(state.active).toBe(true);
    expect(state.remaining).toBe(1);
    let done = false;
    for (let i = 0; i < 61; i += 1) done = tickRevival(state, 1 / 60) || done;
    expect(done).toBe(true);
    completeRevival(state);
    expect(state.active).toBe(false);
    expect(state.grace).toBeGreaterThan(0);
  });

  it('revives a racer that holds throttle without gaining progress', () => {
    const state = createRevivalState();
    let reason = null;
    for (let i = 0; i < 220; i += 1) {
      reason = detectRevivalReason({
        x: 766,
        y: heightAt(766, 5387682, 'countryside', 'race') + 1.2,
        z: 0,
        upY: 0.94,
        speed: 1.1,
        grounded: true,
        throttle: 0.9,
        brake: 0,
        fuelEmpty: false,
        progress: 760,
        dt: 1 / 60,
        seed: 5387682,
        biome: 'countryside',
        mode: 'race',
        state,
      });
      if (reason) break;
    }
    expect(reason).toBe('stuck');
  });

  it('does not treat intentional reverse as a stuck crash', () => {
    const state = createRevivalState();
    const reason = detectRevivalReason({
      x: 40,
      y: heightAt(40, DEFAULT_SEED) + 1.2,
      z: 0,
      upY: 1,
      speed: -1.2,
      grounded: true,
      throttle: 0,
      brake: 1,
      fuelEmpty: false,
      progress: 34,
      dt: 3,
      seed: DEFAULT_SEED,
      biome: 'countryside',
      mode: 'race',
      state,
    });
    expect(reason).toBeNull();
  });

  it('respawns a stalled racer on runnable ground before the 760 m climb', () => {
    const x = safeRespawnX(760, 5387682, 'countryside', 'race');
    const slope = Math.abs(heightAt(x + 1.4, 5387682, 'countryside', 'race') - heightAt(x - 1.2, 5387682, 'countryside', 'race')) / 2.6;
    expect(x).toBeGreaterThan(740);
    expect(x).toBeLessThan(766);
    expect(slope).toBeLessThan(0.32);
  });

  it('runs countdown then a bounded post-finish wait', () => {
    const session = createRaceSession(defaultSave().raceConfig);
    expect(session.phase).toBe('countdown');
    for (let i = 0; i < 181; i += 1) tickCountdown(session, 1 / 60);
    expect(session.phase).toBe('running');
    markPlayerFinish(session, 62.2);
    expect(session.phase).toBe('settling');
    expect(tickSettle(session, 27.5, false)).toBe(false);
    expect(tickSettle(session, 0.6, false)).toBe(true);
    expect(session.phase).toBe('finished');
  });

  it('extends the post-finish wait while a racer is close to the gate', () => {
    const session = createRaceSession(defaultSave().raceConfig);
    for (let i = 0; i < 181; i += 1) tickCountdown(session, 1 / 60);
    markPlayerFinish(session, 62.2);
    expect(tickSettle(session, 28.1, false, true)).toBe(false);
    expect(tickSettle(session, 18, false, true)).toBe(true);
    expect(session.phase).toBe('finished');
  });

  it('keeps race crash from ending the run while adventure still fails out', () => {
    const race = createRun('race-1', DEFAULT_SEED, 140, 'countryside', 'race', 1000);
    updateRaceRunProgress(race, 20, 0, 1, 8, true, 1, 1 / 60, 2.35);
    expect(race.ended).toBe(false);
    const adventure = createRun('adv-1', DEFAULT_SEED, 100, 'countryside', 'adventure', null);
    updateRunProgress(adventure, 20, heightAt(20, DEFAULT_SEED) - 20, 0, 1, 4, false, 1, 1 / 60, 2.35);
    expect(adventure.ended).toBe(true);
    expect(adventure.reason).toBe('crash');
  });
});

describe('V9 bots, rewards, and terrain', () => {
  it('gives harder bots faster reactions without changing the control interface', () => {
    expect(BOT_PROFILES.easy.reaction).toBeGreaterThan(BOT_PROFILES.medium.reaction);
    expect(BOT_PROFILES.medium.reaction).toBeGreaterThan(BOT_PROFILES.hard.reaction);
    const memory = createBotMemory();
    const terrain = observeTerrain(40, BOT_PROFILES.medium.lookAhead, (x) => heightAt(x, DEFAULT_SEED, 'countryside', 'race'));
    const decision = decideBot(
      BOT_PROFILES.medium,
      { x: 40, speed: 6, pitch: 0.1, grounded: true, upY: 1, fuelRatio: 0.8, ...terrain },
      memory,
      1 / 60,
      DEFAULT_SEED,
      1,
      1,
    );
    expect(decision.throttle).toBeGreaterThanOrEqual(0);
    expect(decision.brake).toBeGreaterThanOrEqual(0);
  });

  it('settles race rewards once and does not rewrite adventure best distance', () => {
    const save = { ...defaultSave(), currency: 10, bestDistance: 220 };
    const config = save.raceConfig;
    const standings = [
      { id: 'player', name: 'You', mark: 'Y', place: 1, progress: 1000, finishTime: 70, finished: true, dnf: false, revivals: 1, isPlayer: true },
      { id: 'bot-1', name: 'Ridge', mark: 'R', place: 2, progress: 1000, finishTime: 74, finished: true, dnf: false, revivals: 2, isPlayer: false },
    ];
    const award = raceAward(config, 1, true, 2);
    const first = settleRace(save, 'race-run', award, config, standings, 70, 1);
    const second = settleRace(first, 'race-run', award, config, standings, 70, 1);
    expect(first.currency).toBe(10 + award);
    expect(second.currency).toBe(first.currency);
    expect(first.bestDistance).toBe(220);
    expect(first.raceStats.wins).toBe(1);
    expect(first.stats.totalRuns).toBe(save.stats.totalRuns + 1);
    expect(second.stats.totalRuns).toBe(first.stats.totalRuns);
    const adventure = settleRun(first, 'adv-run', 20, 240);
    expect(adventure.bestDistance).toBe(240);
  });

  it('keeps 10 km terrain samples finite and builds a late chunk', () => {
    const y = heightAt(10006, DEFAULT_SEED, 'countryside', 'race');
    expect(Number.isFinite(y)).toBe(true);
    const mesh = buildChunkMesh(416, DEFAULT_SEED, 'countryside', 'race');
    expect(mesh.colliderVertices.length).toBeGreaterThan(10);
    expect(raceFuelCapacity(100, 1000)).toBeGreaterThan(240);
    expect(formatRaceStanding({ finished: false, finishTime: null, progress: 812 }, 1000)).toBe('DNF · 188 m left');
  });

  it('locks a racer to its lane Z', async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    const vehicle = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, 8, 1.72, true);
    vehicle.body.setTranslation({ x: 6, y: 8, z: 0.2 }, true);
    constrainPlanar(vehicle, 1.72);
    expect(readPose(vehicle).z).toBeCloseTo(1.72, 5);
    world.free();
  });
});
