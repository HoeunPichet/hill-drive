import { describe, expect, it } from 'vitest';
import { defaultSave, migrateSave } from '../../src/storage/schema';
import { applyPersonality, NAMED_RIVALS } from '../../src/game/race/rivals';
import { BOT_PROFILES } from '../../src/game/race/bots';
import {
  abandonChampionship,
  applyChampionshipResult,
  championshipRaceConfig,
  pointsForPlace,
  rankChampionship,
  startChampionship,
} from '../../src/game/race/championship';
import { buyAccessory } from '../../src/game/progression/collection';
import { resolveTimeOfDay } from '../../src/game/rendering/atmosphere';
import type { RaceStandingResult } from '../../src/shared/types';

function standing(id: string, name: string, place: number, finished = true): RaceStandingResult {
  return {
    id,
    name,
    mark: name.slice(0, 1),
    place,
    finishTime: finished ? 60 + place : null,
    finished,
    dnf: !finished,
    revivals: 0,
    isPlayer: id === 'player',
    progress: finished ? 1000 : 400,
  };
}

describe('V11 Odyssey systems', () => {
  it('migrates version 7 saves to schema 8 without losing currency', () => {
    const save = migrateSave({
      ...defaultSave(),
      version: 7,
      currency: 77,
      championship: undefined,
      driver: undefined,
      trophies: undefined,
    });
    expect(save.version).toBe(11);
    expect(save.currency).toBe(77);
    expect(save.championship.status).toBe('idle');
    expect(save.cosmetics.accessory).toBe('none');
    expect(save.driver.helmet).toBe('trail');
    expect(save.timeOfDay).toBe('seeded');
  });

  it('keeps named rivals distinct from difficulty profiles', () => {
    expect(NAMED_RIVALS.map((rival) => rival.name)).toEqual(['Blaze', 'Atlas', 'Maverick']);
    const blaze = applyPersonality(BOT_PROFILES.medium, 'aggressive');
    const atlas = applyPersonality(BOT_PROFILES.medium, 'consistent');
    expect(blaze.cruise).toBeGreaterThan(atlas.cruise);
    expect(atlas.mistakeRate).toBeLessThan(BOT_PROFILES.medium.mistakeRate);
    expect(blaze.cruise).toBeLessThanOrEqual(0.96);
  });

  it('awards championship points and ignores duplicate settlement', () => {
    const started = startChampionship(defaultSave(), 'ridge-runner', 'medium');
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const first = applyChampionshipResult(started.save, 'run-1', [
      standing('player', 'You', 1),
      standing('bot-1', 'Blaze', 2),
      standing('bot-2', 'Atlas', 3),
      standing('bot-3', 'Maverick', 4, false),
    ]);
    expect(first.championship.standings.find((row) => row.id === 'player')?.points).toBe(10);
    expect(first.championship.standings.find((row) => row.id === 'bot-3')?.points).toBe(0);
    expect(first.championship.eventIndex).toBe(1);
    const again = applyChampionshipResult(first, 'run-1', [
      standing('player', 'You', 1),
      standing('bot-1', 'Blaze', 2),
      standing('bot-2', 'Atlas', 3),
      standing('bot-3', 'Maverick', 4),
    ]);
    expect(again.championship.standings.find((row) => row.id === 'player')?.points).toBe(10);
    expect(championshipRaceConfig(again.championship)?.distance).toBe(1000);
  });

  it('uses wins and finish time as deterministic tie-breaks', () => {
    const ranked = rankChampionship([
      { id: 'player', name: 'You', points: 16, wins: 1, finishTimeSum: 140, completed: 2, dnf: 0 },
      { id: 'bot-1', name: 'Blaze', points: 16, wins: 1, finishTimeSum: 132, completed: 2, dnf: 0 },
      { id: 'bot-2', name: 'Atlas', points: 12, wins: 0, finishTimeSum: 150, completed: 2, dnf: 0 },
      { id: 'bot-3', name: 'Maverick', points: 8, wins: 0, finishTimeSum: 0, completed: 0, dnf: 2 },
    ]);
    expect(ranked[0]?.id).toBe('bot-1');
    expect(ranked[1]?.id).toBe('player');
    expect(pointsForPlace(1, true)).toBe(10);
    expect(pointsForPlace(1, false)).toBe(0);
  });

  it('abandons an active series and keeps cosmetics independent of currency exploits', () => {
    const started = startChampionship(defaultSave(), 'ridge-runner', 'easy');
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(abandonChampionship(started.save).championship.status).toBe('idle');
    const poor = { ...defaultSave(), currency: 10 };
    expect(buyAccessory(poor, 'rack')).toBe(poor);
    const rich = buyAccessory({ ...defaultSave(), currency: 40 }, 'rack');
    expect(rich.cosmetics.accessory).toBe('rack');
    expect(rich.currency).toBe(5);
  });

  it('resolves seeded time of day deterministically', () => {
    expect(resolveTimeOfDay('night', 12)).toBe('night');
    expect(resolveTimeOfDay('seeded', 99)).toBe(resolveTimeOfDay('seeded', 99));
  });
});
