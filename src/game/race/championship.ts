import type {
  BiomeId,
  ChampionshipEvent,
  ChampionshipRacer,
  ChampionshipResult,
  ChampionshipState,
  RaceConfig,
  RaceDifficulty,
  RaceStandingResult,
  SaveData,
  VehicleId,
} from '../../shared/types';
import { STARTER_BIOME, STARTER_VEHICLE } from '../../shared/config';
import { hash2 } from '../terrain/rng';
import { NAMED_RIVALS } from './rivals';
import { defaultRaceSeed, pickFreshRaceSeed, raceCourseOk } from './seed';

export const CHAMPIONSHIP_POINTS = [10, 6, 4, 2] as const;
export const CHAMPIONSHIP_TROPHY_ID = 'summit-cup';
export const CHAMPIONSHIP_TROPHY_REWARD = 300;
export const CHAMPIONSHIP_EVENT_COUNT = 3;

const EVENT_BLUEPRINTS: Array<{ id: string; name: string; preferred: BiomeId; salt: number }> = [
  { id: 'pine-gate', name: 'Pine Gate', preferred: 'countryside', salt: 0x5101 },
  { id: 'dust-line', name: 'Dust Line', preferred: 'desert', salt: 0x5102 },
  { id: 'summit-final', name: 'Summit Final', preferred: 'snow', salt: 0x5103 },
];

export function idleChampionship(): ChampionshipState {
  return {
    status: 'idle',
    seriesId: '',
    eventIndex: 0,
    vehicleId: STARTER_VEHICLE,
    difficulty: 'medium',
    events: [],
    results: [],
    standings: [],
    settledRunIds: [],
    trophyAwarded: false,
  };
}

export function championshipField(): ChampionshipRacer[] {
  return [
    { id: 'player', name: 'You', points: 0, wins: 0, finishTimeSum: 0, completed: 0, dnf: 0 },
    ...NAMED_RIVALS.map((rival) => ({
      id: rival.id,
      name: rival.name,
      points: 0,
      wins: 0,
      finishTimeSum: 0,
      completed: 0,
      dnf: 0,
    })),
  ];
}

export function resolveChampionshipBiome(preferred: BiomeId, unlocked: BiomeId[]): BiomeId {
  return unlocked.includes(preferred) ? preferred : STARTER_BIOME;
}

export function buildChampionshipEvents(unlocked: BiomeId[]): ChampionshipEvent[] {
  return EVENT_BLUEPRINTS.map((item) => ({
    id: item.id,
    name: item.name,
    biome: resolveChampionshipBiome(item.preferred, unlocked),
    distance: 1000,
    seedSalt: item.salt,
  }));
}

function hashText(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

/** Every series draws its own courses. Only seeds that pass race validation are used, so no event falls back to the default ridge. */
export function championshipSeed(seriesId: string, event: ChampionshipEvent): number {
  const series = hashText(seriesId);
  const hashed = Math.floor(hash2(event.seedSalt, series) * 0xffffffff) >>> 0;
  const origin = (defaultRaceSeed(event.biome) ^ hashed ^ event.seedSalt) >>> 0;
  if (raceCourseOk(origin, event.biome, event.distance)) return origin;
  return pickFreshRaceSeed(event.biome, origin, event.distance);
}

export function startChampionship(
  save: SaveData,
  vehicleId: VehicleId,
  difficulty: RaceDifficulty,
): { ok: true; save: SaveData } | { ok: false; error: string } {
  if (!save.unlockedVehicles.includes(vehicleId)) return { ok: false, error: 'That vehicle is still locked.' };
  if (save.championship.status === 'active') return { ok: false, error: 'A championship is already underway.' };
  const events = buildChampionshipEvents(save.unlockedBiomes);
  const seriesId = `cup-${Date.now().toString(36)}`;
  return {
    ok: true,
    save: {
      ...save,
      selectedVehicle: vehicleId,
      championship: {
        status: 'active',
        seriesId,
        eventIndex: 0,
        vehicleId,
        difficulty,
        events,
        results: [],
        standings: championshipField(),
        settledRunIds: [],
        trophyAwarded: false,
      },
    },
  };
}

export function currentChampionshipEvent(state: ChampionshipState): ChampionshipEvent | null {
  if (state.status !== 'active') return null;
  return state.events[state.eventIndex] ?? null;
}

export function championshipRaceConfig(state: ChampionshipState): RaceConfig | null {
  const event = currentChampionshipEvent(state);
  if (!event) return null;
  return {
    difficulty: state.difficulty,
    distance: event.distance,
    opponents: 3,
    biome: event.biome,
    vehicleId: state.vehicleId,
  };
}

export function pointsForPlace(place: number, finished: boolean): number {
  if (!finished || place < 1 || place > CHAMPIONSHIP_POINTS.length) return 0;
  return CHAMPIONSHIP_POINTS[place - 1] ?? 0;
}

export function rankChampionship(standings: ChampionshipRacer[]): Array<ChampionshipRacer & { rank: number; shared: boolean }> {
  const sorted = [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    // A time total only compares between racers who finished the same number of races.
    if (b.completed !== a.completed) return b.completed - a.completed;
    if (a.finishTimeSum !== b.finishTimeSum) return a.finishTimeSum - b.finishTimeSum;
    return a.id.localeCompare(b.id);
  });
  const ranked: Array<ChampionshipRacer & { rank: number; shared: boolean }> = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const row = sorted[i]!;
    const prev = ranked[i - 1];
    const tied =
      prev &&
      prev.points === row.points &&
      prev.wins === row.wins &&
      prev.finishTimeSum === row.finishTimeSum &&
      prev.completed === row.completed;
    ranked.push({ ...row, rank: tied ? prev.rank : i + 1, shared: Boolean(tied) });
  }
  for (let i = 0; i < ranked.length; i += 1) {
    const row = ranked[i]!;
    const next = ranked[i + 1];
    if (next && next.rank === row.rank) row.shared = true;
  }
  return ranked;
}

export function applyChampionshipResult(
  save: SaveData,
  runId: string,
  standings: RaceStandingResult[],
): SaveData {
  const cup = save.championship;
  if (cup.status !== 'active') return save;
  if (cup.settledRunIds.includes(runId)) return save;
  const event = currentChampionshipEvent(cup);
  if (!event) return save;

  const nextStandings = cup.standings.map((racer) => {
    const row = standings.find((item) => item.id === racer.id);
    if (!row) {
      return { ...racer, dnf: racer.dnf + 1 };
    }
    const finished = Boolean(row.finished && !row.dnf);
    return {
      ...racer,
      points: racer.points + pointsForPlace(row.place, finished),
      wins: racer.wins + (finished && row.place === 1 ? 1 : 0),
      finishTimeSum: racer.finishTimeSum + (finished && row.finishTime != null ? row.finishTime : 0),
      completed: racer.completed + (finished ? 1 : 0),
      dnf: racer.dnf + (finished ? 0 : 1),
    };
  });

  const result: ChampionshipResult = {
    eventId: event.id,
    runId,
    standings: standings.map((row) => ({
      id: row.id,
      name: row.name,
      place: row.place,
      finishTime: row.finishTime,
      finished: row.finished,
      dnf: row.dnf,
    })),
  };

  const nextIndex = cup.eventIndex + 1;
  const complete = nextIndex >= cup.events.length;
  const ranked = rankChampionship(nextStandings);
  const player = ranked.find((row) => row.id === 'player');
  const playerWon = Boolean(complete && player && player.rank === 1);
  let currency = save.currency;
  let trophies = [...save.trophies];
  let trophyAwarded = cup.trophyAwarded;
  if (complete && playerWon && !trophyAwarded) {
    if (!trophies.includes(CHAMPIONSHIP_TROPHY_ID)) {
      currency += CHAMPIONSHIP_TROPHY_REWARD;
      trophies = [...trophies, CHAMPIONSHIP_TROPHY_ID];
    }
    trophyAwarded = true;
  }

  return {
    ...save,
    currency,
    trophies,
    championship: {
      ...cup,
      status: complete ? 'complete' : 'active',
      eventIndex: complete ? cup.events.length : nextIndex,
      results: [...cup.results, result],
      standings: nextStandings,
      settledRunIds: [...cup.settledRunIds, runId],
      trophyAwarded,
    },
  };
}

export function abandonChampionship(save: SaveData): SaveData {
  if (save.championship.status !== 'active') return save;
  return { ...save, championship: idleChampionship() };
}

export function clearCompletedChampionship(save: SaveData): SaveData {
  if (save.championship.status !== 'complete') return save;
  return { ...save, championship: { ...idleChampionship(), trophyAwarded: save.championship.trophyAwarded } };
}

export function parseChampionship(raw: unknown, unlockedBiomes: BiomeId[], unlockedVehicles: VehicleId[]): ChampionshipState {
  const fallback = idleChampionship();
  if (!raw || typeof raw !== 'object') return fallback;
  const src = raw as Record<string, unknown>;
  const status = src.status === 'active' || src.status === 'complete' ? src.status : 'idle';
  if (status === 'idle') return fallback;
  const vehicleId = typeof src.vehicleId === 'string' && unlockedVehicles.includes(src.vehicleId as VehicleId)
    ? (src.vehicleId as VehicleId)
    : STARTER_VEHICLE;
  const difficulty = src.difficulty === 'easy' || src.difficulty === 'hard' ? src.difficulty : 'medium';
  const rawEvents = Array.isArray(src.events) ? src.events : [];
  const events = rawEvents.length === CHAMPIONSHIP_EVENT_COUNT
    ? buildChampionshipEvents(unlockedBiomes).map((event, index) => {
        const item = rawEvents[index];
        if (!item || typeof item !== 'object') return event;
        const row = item as Record<string, unknown>;
        return {
          ...event,
          biome: typeof row.biome === 'string' && unlockedBiomes.includes(row.biome as BiomeId) ? (row.biome as BiomeId) : event.biome,
        };
      })
    : buildChampionshipEvents(unlockedBiomes);
  const standings = championshipField().map((racer) => {
    const found = Array.isArray(src.standings)
      ? src.standings.find((item) => item && typeof item === 'object' && (item as { id?: string }).id === racer.id)
      : null;
    if (!found || typeof found !== 'object') return racer;
    const row = found as Record<string, unknown>;
    return {
      ...racer,
      points: Math.max(0, Math.floor(Number(row.points) || 0)),
      wins: Math.max(0, Math.floor(Number(row.wins) || 0)),
      finishTimeSum: Math.max(0, Number(row.finishTimeSum) || 0),
      completed: Math.max(0, Math.floor(Number(row.completed) || 0)),
      dnf: Math.max(0, Math.floor(Number(row.dnf) || 0)),
    };
  });
  const results: ChampionshipResult[] = [];
  if (Array.isArray(src.results)) {
    for (const item of src.results.slice(0, CHAMPIONSHIP_EVENT_COUNT)) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      if (typeof row.eventId !== 'string' || typeof row.runId !== 'string') continue;
      results.push({
        eventId: row.eventId,
        runId: row.runId,
        standings: Array.isArray(row.standings)
          ? row.standings
              .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
              .map((entry) => ({
                id: String(entry.id ?? ''),
                name: String(entry.name ?? ''),
                place: Math.max(1, Math.floor(Number(entry.place) || 1)),
                finishTime: typeof entry.finishTime === 'number' ? entry.finishTime : null,
                finished: Boolean(entry.finished),
                dnf: Boolean(entry.dnf),
              }))
          : [],
      });
    }
  }
  const settledRunIds = Array.isArray(src.settledRunIds)
    ? src.settledRunIds.filter((id): id is string => typeof id === 'string').slice(0, CHAMPIONSHIP_EVENT_COUNT)
    : results.map((item) => item.runId);
  const eventIndex = Math.min(events.length, Math.max(0, Math.floor(Number(src.eventIndex) || results.length)));
  return {
    status: status === 'complete' || eventIndex >= events.length ? 'complete' : 'active',
    seriesId: typeof src.seriesId === 'string' ? src.seriesId : 'cup-restored',
    eventIndex: status === 'complete' ? events.length : eventIndex,
    vehicleId,
    difficulty,
    events,
    results,
    standings,
    settledRunIds,
    trophyAwarded: Boolean(src.trophyAwarded),
  };
}
