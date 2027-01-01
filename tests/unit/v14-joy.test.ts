import { describe, expect, it } from 'vitest';
import { defaultSave, migrateSave, validateSave } from '../../src/storage/schema';
import { encountersForCourse, encounterWarningAt, hazardEventsFromEncounters } from '../../src/game/joy/director';
import { eventsForCourse } from '../../src/game/events/director';
import { festivalBoard, festivalComplete, markFestivalClear } from '../../src/game/joy/festival';
import { chooseExpeditionRoute, completeExpeditionStage, startExpedition, EXPEDITION_STAGES } from '../../src/game/joy/expedition';
import { createMomentTracker, noteCleanLanding, noteCloseFinish, noteOvertake } from '../../src/game/joy/moments';
import { recordRivalStories } from '../../src/game/joy/rivals';
import { grantJoyReward, settleJoyRewards } from '../../src/game/joy/rewards';
import { rideAgainTarget, recommendedFirstRide } from '../../src/game/joy/state';
import { defaultAdventureSeed, pickFreshAdventureSeed, resolveAdventureSeed } from '../../src/game/joy/seeds';
import { RACE_REVIVAL_SECONDS, RACE_MIN_DISTANCE } from '../../src/game/race/config';

describe('V14 Project Joy', () => {
  it('migrates version 8 saves and keeps progress', () => {
    const save = migrateSave({ ...defaultSave(), version: 8, currency: 420, joy: undefined });
    expect(save.version).toBe(9);
    expect(save.currency).toBe(420);
    expect(save.joy.expedition.active).toBe(false);
    expect(save.unlockedVehicles).toContain('ridge-runner');
  });

  it('recommends a short first climb and ride-again uses last play', () => {
    const fresh = defaultSave();
    expect(recommendedFirstRide()).toEqual({ mode: 'challenge', biome: 'countryside', vehicleId: 'ridge-runner' });
    expect(rideAgainTarget(fresh).mode).toBe('challenge');
    const returning = validateSave({
      ...fresh,
      stats: { ...fresh.stats, totalRuns: 2 },
      lastPlay: { mode: 'adventure', biome: 'countryside', vehicleId: 'ridge-runner' },
    });
    expect(rideAgainTarget(returning).mode).toBe('adventure');
  });

  it('builds deterministic fair encounters and keeps the V13 hazard', () => {
    const first = encountersForCourse(5370206, 'countryside', 'adventure');
    const again = encountersForCourse(5370206, 'countryside', 'adventure');
    expect(first).toEqual(again);
    expect(first.some((item) => item.kind === 'hazard')).toBe(true);
    expect(first.length).toBeGreaterThan(1);
    expect(first.length).toBeLessThanOrEqual(6);
    const hazard = eventsForCourse(5370206, 'countryside')[0]!;
    expect(hazardEventsFromEncounters(first)[0]?.startX).toBe(hazard.startX);
    const warned = first.find((item) => item.kind !== 'hazard') ?? first[0]!;
    expect(encounterWarningAt(first, warned.warnX + 1)?.id).toBe(warned.id);
    const raceA = encountersForCourse(4242, 'desert', 'race');
    const raceB = encountersForCourse(4242, 'desert', 'race');
    expect(raceA).toEqual(raceB);
  });

  it('varies adventure seeds while keeping a requested seed reproducible', () => {
    const base = defaultAdventureSeed('countryside');
    expect(resolveAdventureSeed('countryside', base)).toBe(base);
    const next = pickFreshAdventureSeed('countryside', base);
    expect(next).not.toBe(base);
    expect(resolveAdventureSeed('countryside', next)).toBe(next);
  });

  it('rotates festival activities without real-time penalties', () => {
    const save = defaultSave();
    const today = festivalBoard(save, '2027-01-01');
    const later = festivalBoard(save, '2027-01-02');
    expect(today).toHaveLength(4);
    expect(today.map((item) => item.length)).toEqual(['short', 'medium', 'long', 'medium']);
    expect(today[0]!.id).not.toBe(later[0]!.id);
    let next = markFestivalClear(save, today[0]!.id, '2027-01-01');
    next = markFestivalClear(next, today[0]!.id, '2027-01-01');
    expect(next.joy.festivalClears).toHaveLength(1);
    expect(festivalComplete(next, '2027-01-01')).toBe(false);
  });

  it('records legendary moments without farming the same landing', () => {
    const tracker = createMomentTracker();
    expect(noteCleanLanding(tracker, 1, 40)?.label).toBe('Clean landing');
    expect(noteCleanLanding(tracker, 2, 42)).toBeNull();
    expect(noteOvertake(tracker, 2, 3, 120)?.kind).toBe('overtake');
    expect(noteCloseFinish(tracker, 12, 1000)?.kind).toBe('close-finish');
    expect(tracker.moments.length).toBeLessThanOrEqual(6);
  });

  it('tracks rival stories separately from difficulty and grants rewards once', () => {
    const save = defaultSave();
    const standings = [
      { id: 'player', name: 'You', mark: 'Y', place: 1, finishTime: 80, finished: true, dnf: false, revivals: 0, isPlayer: true, progress: 1000 },
      { id: 'bot-1', name: 'Blaze', mark: 'B', place: 2, finishTime: 81, finished: true, dnf: false, revivals: 0, isPlayer: false, progress: 1000 },
      { id: 'bot-2', name: 'Atlas', mark: 'A', place: 3, finishTime: 84, finished: true, dnf: false, revivals: 1, isPlayer: false, progress: 1000 },
      { id: 'bot-3', name: 'Maverick', mark: 'M', place: 4, finishTime: 86, finished: true, dnf: false, revivals: 0, isPlayer: false, progress: 1000 },
    ];
    let next = recordRivalStories(save, standings, true, true, false);
    next = recordRivalStories(next, standings, true, false, true);
    next = recordRivalStories(next, standings, true, false, true);
    expect(next.joy.rivals['bot-1']?.wins).toBe(3);
    expect(next.joy.rivals['bot-1']?.rematches).toBe(2);
    next = settleJoyRewards(next);
    expect(next.driver.unlockedHelmets).toContain('ember');
    const again = grantJoyReward(next, 'rival-ember-lid');
    expect(again.joy.grantedRewards.filter((id) => id === 'rival-ember-lid')).toHaveLength(1);
  });

  it('advances a three-stage expedition and preserves one-second revival rules', () => {
    let save = startExpedition(defaultSave(), 'ridge-runner');
    expect(save.joy.expedition.active).toBe(true);
    expect(EXPEDITION_STAGES).toHaveLength(3);
    save = completeExpeditionStage(save);
    expect(save.joy.expedition.stageIndex).toBe(0);
    save = chooseExpeditionRoute(save, 'safe');
    save = completeExpeditionStage(save);
    save = chooseExpeditionRoute(save, 'bold');
    save = completeExpeditionStage(save);
    save = chooseExpeditionRoute(save, 'safe');
    save = completeExpeditionStage(save);
    expect(completeExpeditionStage(save).joy.expedition.stageIndex).toBe(save.joy.expedition.stageIndex);
    expect(save.joy.expedition.completed).toBe(true);
    expect(save.joy.expedition.active).toBe(false);
    expect(RACE_REVIVAL_SECONDS).toBe(1);
    expect(RACE_MIN_DISTANCE).toBe(1000);
  });
});
