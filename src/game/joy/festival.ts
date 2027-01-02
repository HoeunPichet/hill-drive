import type { BiomeId, Medal, ModeId, RaceDifficulty, SaveData, VehicleId } from '../../shared/types';
import { hash2 } from '../terrain/rng';
import { localDateKey, shiftDateKey } from '../progression/rotation';
import type { SpecialKind } from '../specials/types';
import { betterMedal, medalForTime, medalTimes } from '../modes/modes';
import { FESTIVAL_SCORE_LIMIT, withLegends, type FestivalScore } from '../legends/state';
import { FESTIVAL_CLEAR_LIMIT, type FestivalLength } from './state';
import { themeById, type ThemeId } from './themes';

export interface FestivalActivity {
  id: string;
  title: string;
  blurb: string;
  length: FestivalLength;
  /** Honest length for a first attempt. */
  time: string;
  mode: ModeId;
  biome: BiomeId;
  vehicleId: VehicleId;
  /** Starting point for the day's own course. The start flow moves on to the next seed that passes validation. */
  seed: number;
  raceDistance?: number;
  raceDifficulty?: RaceDifficulty;
  /** Encounter goals to clear in one Adventure run. */
  goals?: number;
  /** Theme of the ridge for a goal hunt. It belongs to the day and not to the seed. */
  theme?: ThemeId;
  coins: number;
}

/** Each day of the Festival is about one thing, and its board is drawn around it. */
export interface FestivalDay {
  name: string;
  blurb: string;
  theme: ThemeId;
  hunt: string;
  headliner: { kind: SpecialKind; name: string; blurb: string };
  long: boolean;
}

/** What a run must prove before it may clear an activity. */
export interface FestivalRun {
  mode: ModeId;
  biome: BiomeId;
  finished: boolean;
  goalsCleared: number;
  elapsed?: number;
  place?: number | null;
}

export const FESTIVAL_DAY_BONUS = 250;
/** Every day back to this one stays open. */
export const FESTIVAL_ARCHIVE_DAYS = 27;

export const FESTIVAL_DAYS: FestivalDay[] = [
  { name: 'Storm day', blurb: 'Dust on every slope and something behind you.', theme: 'storm', hunt: 'Storm hunt', headliner: { kind: 'elimination', name: 'Elimination', blurb: 'The last one goes out.' }, long: false },
  { name: 'Air day', blurb: 'Ramps, long flights, soft landings.', theme: 'airshow', hunt: 'Sky hunt', headliner: { kind: 'stunt', name: 'Stunt Arena', blurb: '75 seconds for a score.' }, long: false },
  { name: 'Courier day', blurb: 'Everything on board breaks.', theme: 'courier', hunt: 'Parcel hunt', headliner: { kind: 'cargo', name: 'Cargo Delivery', blurb: 'Fast is nothing if it arrives in pieces.' }, long: false },
  { name: 'Speed day', blurb: 'Traps, sprints, and short gaps.', theme: 'sprint', hunt: 'Sprint hunt', headliner: { kind: 'boss', name: 'Boss Rush', blurb: 'One rival with a rule of their own.' }, long: false },
  { name: 'Explorer day', blurb: 'No hurry. Look around.', theme: 'longhaul', hunt: 'Long hunt', headliner: { kind: 'treasure', name: 'Treasure Expedition', blurb: 'Five relics are buried out there.' }, long: true },
  { name: 'Rockfall day', blurb: 'The mountain is moving. So should you.', theme: 'rockfall', hunt: 'Rockfall hunt', headliner: { kind: 'arcade', name: 'Arcade Run', blurb: 'Power-ups all the way.' }, long: false },
  { name: 'Endurance day', blurb: 'A long race and a full tank.', theme: 'open', hunt: 'Goal hunt', headliner: { kind: 'cargo', name: 'Cargo Delivery', blurb: 'Steady hands for the last job of the week.' }, long: true },
];

/** Seven days in a row are seven different ones. */
export function festivalDay(dateKey: string): FestivalDay {
  const day = Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 86_400_000);
  return FESTIVAL_DAYS[(((Number.isFinite(day) ? day : 0) % 7) + 7) % 7]!;
}

export function festivalDateKey(save: SaveData, today = localDateKey()): string {
  return save.joy.festivalReplayDate && /^\d{4}-\d{2}-\d{2}$/.test(save.joy.festivalReplayDate) ? save.joy.festivalReplayDate : today;
}

export function festivalBoard(save: SaveData, dateKey = festivalDateKey(save)): FestivalActivity[] {
  const day = hashDate(dateKey);
  const biomes = save.unlockedBiomes.length ? save.unlockedBiomes : (['countryside'] as BiomeId[]);
  const vehicleId = save.unlockedVehicles.includes(save.selectedVehicle) ? save.selectedVehicle : save.unlockedVehicles[0]!;
  // Walking the list from a daily start spreads the four activities over as many environments as are open.
  const first = Math.floor(hash2(day, 11) * biomes.length);
  const biome = (slot: number) => biomes[(first + slot) % biomes.length]!;
  const seed = (slot: number) => (1 + Math.floor(hash2(day, 101 + slot) * 0x3fffffff)) >>> 0;
  const about = festivalDay(dateKey);
  const long = about.long;
  const difficulty: RaceDifficulty = save.raceStats.wins === 0 ? 'easy' : hash2(day, 43) > 0.55 ? 'hard' : 'medium';
  const goals = 3 + Math.floor(hash2(day, 53) * 3);
  return [
    {
      id: `${dateKey}-short`,
      title: 'Gate dash',
      blurb: 'One short climb. Reach the finish gate.',
      length: 'short',
      time: 'About 30 seconds',
      mode: 'challenge',
      biome: biome(0),
      vehicleId,
      seed: seed(0),
      coins: 80,
    },
    {
      id: `${dateKey}-medium`,
      title: 'Clocked ridge',
      blurb: 'A 480 m Time Trial on a course nobody has driven before today.',
      length: 'medium',
      time: 'Under a minute',
      mode: 'time-trial',
      biome: biome(1),
      vehicleId,
      seed: seed(1),
      coins: 110,
    },
    {
      id: `${dateKey}-long`,
      title: 'Rival heat',
      blurb: `Race Blaze, Atlas, and Maverick over ${long ? '2,000' : '1,000'} m. Finish to clear it.`,
      length: 'long',
      time: long ? 'About two minutes' : 'About a minute',
      mode: 'race',
      biome: biome(2),
      vehicleId,
      seed: seed(2),
      raceDistance: long ? 2000 : 1000,
      raceDifficulty: difficulty,
      coins: long ? 260 : 180,
    },
    {
      id: `${dateKey}-adventure`,
      title: about.hunt,
      blurb: `Clear ${goals} trail goals in one Adventure run on a ${themeById(about.theme).name.toLowerCase()} ridge.`,
      theme: about.theme,
      length: 'medium',
      time: 'One to two minutes',
      mode: 'adventure',
      biome: biome(3),
      vehicleId,
      seed: seed(3),
      goals,
      coins: 100 + goals * 25,
    },
  ];
}

export function previousFestivalDates(today = localDateKey(), days = FESTIVAL_ARCHIVE_DAYS): string[] {
  return Array.from({ length: days }, (_, index) => shiftDateKey(today, -(index + 1)));
}

export function festivalCleared(save: SaveData, activityId: string): boolean {
  return save.joy.festivalClears.some((item) => item.activityId === activityId);
}

export function festivalRunClears(activity: FestivalActivity, run: FestivalRun): boolean {
  if (run.mode !== activity.mode || run.biome !== activity.biome) return false;
  return activity.goals ? run.goalsCleared >= activity.goals : run.finished;
}

/** Records the clear and pays it once. The fourth clear of a day also pays the day bonus. */
export function markFestivalClear(save: SaveData, activityId: string, dateKey: string): SaveData {
  if (festivalCleared(save, activityId)) return save;
  const activity = festivalBoard(save, dateKey).find((item) => item.id === activityId);
  if (!activity) return save;
  const next = {
    ...save,
    joy: {
      ...save.joy,
      festivalClears: [...save.joy.festivalClears, { activityId, dateKey }].slice(-FESTIVAL_CLEAR_LIMIT),
    },
  };
  const bonus = festivalComplete(next, dateKey) ? FESTIVAL_DAY_BONUS : 0;
  return { ...next, currency: next.currency + activity.coins + bonus };
}

export function festivalProgress(save: SaveData, dateKey: string): number {
  return new Set(save.joy.festivalClears.filter((item) => item.dateKey === dateKey).map((item) => item.activityId)).size;
}

export function festivalComplete(save: SaveData, dateKey: string): boolean {
  return festivalBoard(save, dateKey).every((activity) => festivalCleared(save, activity.id));
}

function hashDate(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Medal of one try. A clear is worth bronze, so the medal is about how well it went and never decides the clear. */
export function festivalMedal(activity: FestivalActivity, run: FestivalRun): { medal: Medal; value: number } {
  if (!festivalRunClears(activity, run)) return { medal: 'none', value: 0 };
  if (activity.goals) {
    const over = run.goalsCleared - activity.goals;
    return { medal: over >= 4 ? 'gold' : over >= 2 ? 'silver' : 'bronze', value: run.goalsCleared };
  }
  if (activity.mode === 'race') return { medal: run.place === 1 ? 'gold' : run.place === 2 ? 'silver' : 'bronze', value: run.place ?? 0 };
  const medal = medalForTime(activity.mode, run.elapsed ?? Infinity, medalTimes(activity.mode, activity.biome, activity.vehicleId));
  return { medal: betterMedal(medal, 'bronze'), value: run.elapsed ?? 0 };
}

export function festivalScore(save: SaveData, activityId: string): FestivalScore | null {
  return save.legends.festival.find((item) => item.id === activityId) ?? null;
}

/** Keeps the best try of each activity. Improving a medal pays nothing: the board is there to be beaten, not farmed. */
export function recordFestivalScore(save: SaveData, activity: FestivalActivity, run: FestivalRun): { save: SaveData; medal: Medal; better: boolean } {
  const next = festivalMedal(activity, run);
  if (next.medal === 'none') return { save, medal: 'none', better: false };
  const old = festivalScore(save, activity.id);
  const lowWins = !activity.goals;
  const better = !old || (betterMedal(old.medal, next.medal) !== old.medal) || (old.medal === next.medal && (lowWins ? next.value < old.value : next.value > old.value));
  if (!better) return { save, medal: next.medal, better: false };
  const rest = save.legends.festival.filter((item) => item.id !== activity.id);
  return { save: withLegends(save, { festival: [...rest, { id: activity.id, ...next }].slice(-FESTIVAL_SCORE_LIMIT) }), medal: next.medal, better: old != null };
}
