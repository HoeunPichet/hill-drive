import { describe, expect, it } from 'vitest';
import type { RaceStandingResult, SaveData } from '../../src/shared/types';
import { defaultSave, migrateSave, validateSave } from '../../src/storage/schema';
import { FESTIVAL_DAY_BONUS, festivalBoard, festivalComplete, festivalRunClears, markFestivalClear } from '../../src/game/joy/festival';
import {
  EXPEDITION_STAGES,
  chooseExpeditionRoute,
  completeExpeditionStage,
  expeditionFinishCoins,
  expeditionRunCounts,
  expeditionSeed,
  routeBiome,
  startExpedition,
} from '../../src/game/joy/expedition';
import { MOMENT_CAP, createMomentTracker, finalMoments, noteBigAir, noteCleanLanding, noteCloseFinish, noteGoalStreak, noteOvertake } from '../../src/game/joy/moments';
import { closestRival, raceRivalLine, recordRivalStories } from '../../src/game/joy/rivals';
import { joyRewards, settleJoyRewards } from '../../src/game/joy/rewards';
import { courseOk, courseSeedFrom } from '../../src/game/joy/seeds';

const DAY = '2027-01-01';

function row(id: string, name: string, place: number, finishTime: number | null): RaceStandingResult {
  return {
    id, name, mark: name[0]!, place, finishTime, finished: finishTime != null, dnf: finishTime == null, revivals: 0, isPlayer: id === 'player', progress: 1000,
  } as RaceStandingResult;
}

describe('Festival', () => {
  const everywhere = { ...defaultSave(), unlockedBiomes: ['countryside', 'desert', 'snow', 'jungle', 'volcanic'] } as SaveData;

  it('spreads a day over different environments and gives every day its own courses', () => {
    const board = festivalBoard(everywhere, DAY);
    expect(new Set(board.map((item) => item.biome)).size).toBe(4);
    const other = festivalBoard(everywhere, '2027-01-02');
    expect(board.map((item) => item.seed)).not.toEqual(other.map((item) => item.seed));
    expect(festivalBoard(everywhere, DAY)).toEqual(board);
  });

  it('finds a valid course for each activity, the same one every time', () => {
    for (const item of festivalBoard(everywhere, DAY).filter((entry) => entry.mode !== 'race')) {
      const seed = courseSeedFrom(item.seed, item.biome, item.mode);
      expect(courseOk(seed, item.biome, item.mode)).toBe(true);
      expect(courseSeedFrom(item.seed, item.biome, item.mode)).toBe(seed);
    }
  });

  it('clears an activity only with a run of that mode, place, and result', () => {
    const [dash, , , hunt] = festivalBoard(everywhere, DAY);
    const run = { mode: dash!.mode, biome: dash!.biome, finished: true, goalsCleared: 0 };
    expect(festivalRunClears(dash!, run)).toBe(true);
    expect(festivalRunClears(dash!, { ...run, finished: false })).toBe(false);
    expect(festivalRunClears(dash!, { ...run, mode: 'adventure' })).toBe(false);
    expect(festivalRunClears(dash!, { ...run, biome: hunt!.biome })).toBe(false);
    const huntRun = { mode: hunt!.mode, biome: hunt!.biome, finished: false };
    expect(festivalRunClears(hunt!, { ...huntRun, goalsCleared: hunt!.goals! - 1 })).toBe(false);
    expect(festivalRunClears(hunt!, { ...huntRun, goalsCleared: hunt!.goals! })).toBe(true);
  });

  it('pays each clear once and adds the day bonus with the fourth', () => {
    let save = everywhere;
    const board = festivalBoard(save, DAY);
    for (const item of [...board, ...board]) save = markFestivalClear(save, item.id, DAY);
    expect(festivalComplete(save, DAY)).toBe(true);
    expect(save.currency).toBe(everywhere.currency + board.reduce((sum, item) => sum + item.coins, 0) + FESTIVAL_DAY_BONUS);
  });
});

describe('Expedition', () => {
  const start = () => startExpedition(defaultSave(), 'ridge-runner');

  it('pays more for bold routes, at the stage and at the summit', () => {
    const ride = (routeId: 'safe' | 'bold') => {
      let save = start();
      for (let i = 0; i < 3; i += 1) save = completeExpeditionStage(chooseExpeditionRoute(save, routeId));
      return save;
    };
    const safe = ride('safe');
    const bold = ride('bold');
    expect(bold.currency).toBeGreaterThan(safe.currency * 1.5);
    expect(bold.joy.expedition).toMatchObject({ bolds: 3, runs: 1, completed: true });
    expect(expeditionFinishCoins(3)).toBeGreaterThan(expeditionFinishCoins(0));
  });

  it('is not advanced by a run that was not started for the current stage', () => {
    const save = chooseExpeditionRoute(start(), 'safe');
    const started = { stageIndex: 0, routeId: 'safe' as const, mode: 'challenge' as const, biome: 'countryside' as const };
    const run = { mode: 'challenge' as const, biome: 'countryside' as const, finished: true };
    expect(expeditionRunCounts(save, started, run)).toBe(true);
    expect(expeditionRunCounts(save, started, { ...run, finished: false })).toBe(false);
    expect(expeditionRunCounts(save, started, { ...run, mode: 'adventure' as never })).toBe(false);
    expect(expeditionRunCounts(completeExpeditionStage(save), started, run)).toBe(false);
  });

  it('uses new ground for each stage and each trip, and owned environments only', () => {
    const save = start();
    const second = { ...save, joy: { ...save.joy, expedition: { ...save.joy.expedition, runs: 1 } } };
    expect(expeditionSeed(save, 'safe')).not.toBe(expeditionSeed(save, 'bold'));
    expect(expeditionSeed(second, 'safe')).not.toBe(expeditionSeed(save, 'safe'));
    for (const stage of EXPEDITION_STAGES) for (const route of stage.routes) expect(save.unlockedBiomes).toContain(routeBiome(save, route));
  });

  it('keeps the trip through a save and reads saves from before the new counters', () => {
    const save = completeExpeditionStage(chooseExpeditionRoute(start(), 'bold'));
    expect(validateSave(save).joy.expedition).toEqual(save.joy.expedition);
    const old = JSON.parse(JSON.stringify(save));
    delete old.joy.expedition.bolds;
    delete old.joy.expedition.runs;
    old.joy.expedition.completed = true;
    expect(migrateSave(old).joy.expedition).toMatchObject({ bolds: 0, runs: 1, stageIndex: 1 });
  });
});

describe('Moments', () => {
  it('keeps the close finish of a run full of landings', () => {
    const tracker = createMomentTracker();
    for (let i = 1; i < 20; i += 1) noteCleanLanding(tracker, i, i * 50);
    noteOvertake(tracker, 2, 3, 300, 'Atlas');
    noteOvertake(tracker, 1, 2, 500, 'Blaze');
    noteBigAir(tracker, 0.9, 620);
    noteGoalStreak(tracker, 3, 700);
    noteCloseFinish(tracker, 0.2, 1000, 'Blaze');
    const kept = finalMoments(tracker);
    expect(kept.length).toBeLessThanOrEqual(MOMENT_CAP);
    expect(kept.at(-1)).toMatchObject({ kind: 'close-finish', label: '0.20 s from Blaze' });
    expect(kept.filter((item) => item.kind === 'clean-landing').length).toBeLessThanOrEqual(1);
    expect(kept.map((item) => item.distance)).toEqual([...kept.map((item) => item.distance)].sort((a, b) => a - b));
  });

  it('ignores place changes in the crowd after the start', () => {
    const tracker = createMomentTracker();
    expect(noteOvertake(tracker, 1, 4, 12)).toBeNull();
    expect(noteOvertake(tracker, 1, 2, 200, 'Maverick')?.label).toBe('Passed Maverick for P1');
  });

  it('survives a save, and four different kinds earn the banner', () => {
    const tracker = createMomentTracker();
    noteBigAir(tracker, 1, 100);
    noteGoalStreak(tracker, 4, 200);
    const save = defaultSave();
    noteOvertake(tracker, 1, 2, 250, 'Blaze');
    const two = { ...save, joy: { ...save.joy, lastMoments: finalMoments(tracker) } };
    expect(validateSave(two).joy.lastMoments).toEqual(two.joy.lastMoments);
    expect(settleJoyRewards(two).joy.grantedRewards).not.toContain('legend-banner');
    noteCleanLanding(tracker, 1, 300);
    const three = settleJoyRewards({ ...two, joy: { ...two.joy, lastMoments: finalMoments(tracker) } });
    expect(three.joy.grantedRewards).toContain('legend-banner');
    expect(joyRewards(three).find((item) => item.id === 'legend-banner')).toMatchObject({ owned: true, have: 4 });
  });
});

describe('Rival stories', () => {
  const standings = [row('bot-2', 'Atlas', 1, 60), row('player', 'You', 2, 60.5), row('bot-1', 'Blaze', 3, 66), row('bot-3', 'Maverick', 4, null)];

  it('marks only the rival who was close, and lets that one speak', () => {
    const save = recordRivalStories(defaultSave(), standings, false);
    expect(save.joy.rivals['bot-2']).toMatchObject({ losses: 1, wins: 0, close: 1 });
    expect(save.joy.rivals['bot-1']).toMatchObject({ losses: 0, wins: 1, close: 0 });
    expect(save.joy.rivals['bot-3']).toMatchObject({ wins: 1, close: 0 });
    expect(closestRival(standings)?.row.id).toBe('bot-2');
    expect(raceRivalLine(save, standings)).toMatch(/^Atlas: Close/);
  });

  it('counts a winning streak and ends it with a loss', () => {
    let save = defaultSave();
    const win = [row('player', 'You', 1, 50), row('bot-1', 'Blaze', 2, 58)];
    for (let i = 0; i < 3; i += 1) save = recordRivalStories(save, win, true);
    expect(save.joy.rivals['bot-1']).toMatchObject({ streak: 3, rematches: 3 });
    expect(save.joy.rivals['bot-1']!.lastLine).toContain('three in a row');
    save = recordRivalStories(save, [row('bot-1', 'Blaze', 1, 50), row('player', 'You', 2, 58)], false);
    expect(save.joy.rivals['bot-1']!.streak).toBe(0);
  });
});
