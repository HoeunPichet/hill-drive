import type { BiomeId, HelmetId, ModeId, PaintId, SaveData, VehicleId, WheelStyleId } from '../../shared/types';
import { STARTER_BIOME, STARTER_MODE, STARTER_VEHICLE } from '../../shared/config';

export type EncounterKind = 'scenic' | 'technical' | 'stunt' | 'shortcut' | 'rival' | 'hazard' | 'chase' | 'courier' | 'glide';
export type MomentKind = 'clean-landing' | 'recovery' | 'overtake' | 'close-finish' | 'stunt-combo' | 'big-air' | 'goal-streak' | 'near-miss' | 'perfect-landing' | 'spectacular-jump';
export type FestivalLength = 'short' | 'medium' | 'long';
export type ExpeditionRouteId = 'safe' | 'bold' | 'explore';

export interface LegendaryMoment {
  kind: MomentKind;
  label: string;
  distance: number;
}

export interface RivalStory {
  races: number;
  wins: number;
  losses: number;
  close: number;
  rematches: number;
  /** Wins in a row over this rival. */
  streak: number;
  lastLine: string;
}

/** Clears of four weeks with four activities a day. */
export const FESTIVAL_CLEAR_LIMIT = 120;

export interface FestivalClear {
  activityId: string;
  dateKey: string;
}

export interface ExpeditionProgress {
  active: boolean;
  stageIndex: number;
  routeId: ExpeditionRouteId | null;
  vehicleId: VehicleId;
  completed: boolean;
  claimed: boolean;
  /** Bold routes finished in the current Expedition. */
  bolds: number;
  /** Expeditions finished so far. */
  runs: number;
}

export interface JoyState {
  onboardingDismissed: boolean;
  lastAdventureSeed: number | null;
  lastEncounterKinds: EncounterKind[];
  festivalClears: FestivalClear[];
  festivalReplayDate: string | null;
  rivals: Record<string, RivalStory>;
  expedition: ExpeditionProgress;
  lastMoments: LegendaryMoment[];
  grantedRewards: string[];
}

export function defaultRivalStory(): RivalStory {
  return { races: 0, wins: 0, losses: 0, close: 0, rematches: 0, streak: 0, lastLine: '' };
}

export function defaultExpedition(): ExpeditionProgress {
  return {
    active: false,
    stageIndex: 0,
    routeId: null,
    vehicleId: STARTER_VEHICLE,
    completed: false,
    claimed: false,
    bolds: 0,
    runs: 0,
  };
}

export function defaultJoy(): JoyState {
  return {
    onboardingDismissed: false,
    lastAdventureSeed: null,
    lastEncounterKinds: [],
    festivalClears: [],
    festivalReplayDate: null,
    rivals: {
      'bot-1': defaultRivalStory(),
      'bot-2': defaultRivalStory(),
      'bot-3': defaultRivalStory(),
    },
    expedition: defaultExpedition(),
    lastMoments: [],
    grantedRewards: [],
  };
}

export function recommendedFirstRide(): { mode: ModeId; biome: BiomeId; vehicleId: VehicleId } {
  return { mode: 'challenge', biome: STARTER_BIOME, vehicleId: STARTER_VEHICLE };
}

export function rideAgainTarget(save: SaveData): { mode: ModeId; biome: BiomeId; vehicleId: VehicleId } {
  // The vehicle picked in the Garage since then wins over the one of that run.
  if (save.lastPlay) return { ...save.lastPlay, vehicleId: save.unlockedVehicles.includes(save.selectedVehicle) ? save.selectedVehicle : save.lastPlay.vehicleId };
  if (save.stats.totalRuns > 0 || save.raceStats.races > 0) {
    return { mode: save.selectedMode === 'practice' ? STARTER_MODE : save.selectedMode, biome: save.selectedBiome, vehicleId: save.selectedVehicle };
  }
  return recommendedFirstRide();
}

const ENCOUNTER_KINDS: EncounterKind[] = ['scenic', 'technical', 'stunt', 'shortcut', 'rival', 'hazard', 'chase', 'courier', 'glide'];
const MOMENT_KINDS: MomentKind[] = ['clean-landing', 'recovery', 'overtake', 'close-finish', 'stunt-combo', 'big-air', 'goal-streak', 'near-miss', 'perfect-landing', 'spectacular-jump'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export function parseJoy(raw: unknown): JoyState {
  const fallback = defaultJoy();
  if (!isRecord(raw)) return fallback;
  const rivals = { ...fallback.rivals };
  if (isRecord(raw.rivals)) {
    for (const id of Object.keys(rivals)) {
      const src = raw.rivals[id];
      if (!isRecord(src)) continue;
      rivals[id] = {
        races: asCount(src.races),
        wins: asCount(src.wins),
        losses: asCount(src.losses),
        close: asCount(src.close),
        rematches: asCount(src.rematches),
        streak: asCount(src.streak),
        lastLine: typeof src.lastLine === 'string' ? src.lastLine.slice(0, 160) : '',
      };
    }
  }
  const expeditionRaw = isRecord(raw.expedition) ? raw.expedition : {};
  const lastMoments = Array.isArray(raw.lastMoments)
    ? raw.lastMoments
        .filter(isRecord)
        .map((item) => ({
          kind: MOMENT_KINDS.includes(item.kind as MomentKind) ? (item.kind as MomentKind) : 'clean-landing',
          label: typeof item.label === 'string' ? item.label.slice(0, 48) : 'Moment',
          distance: typeof item.distance === 'number' && Number.isFinite(item.distance) ? Math.max(0, item.distance) : 0,
        }))
        .slice(0, 6)
    : [];
  return {
    onboardingDismissed: Boolean(raw.onboardingDismissed),
    lastAdventureSeed: typeof raw.lastAdventureSeed === 'number' && Number.isFinite(raw.lastAdventureSeed) ? raw.lastAdventureSeed >>> 0 : null,
    lastEncounterKinds: Array.isArray(raw.lastEncounterKinds)
      ? raw.lastEncounterKinds.filter((kind): kind is EncounterKind => ENCOUNTER_KINDS.includes(kind as EncounterKind)).slice(0, 8)
      : [],
    festivalClears: Array.isArray(raw.festivalClears)
      ? raw.festivalClears
          .filter(isRecord)
          .map((item) => ({
            activityId: typeof item.activityId === 'string' ? item.activityId.slice(0, 48) : '',
            dateKey: typeof item.dateKey === 'string' ? item.dateKey : '',
          }))
          .filter((item) => item.activityId && /^\d{4}-\d{2}-\d{2}$/.test(item.dateKey))
          .slice(-FESTIVAL_CLEAR_LIMIT)
      : [],
    festivalReplayDate: typeof raw.festivalReplayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.festivalReplayDate) ? raw.festivalReplayDate : null,
    rivals,
    expedition: {
      active: Boolean(expeditionRaw.active),
      stageIndex: Math.min(3, asCount(expeditionRaw.stageIndex)),
      routeId: expeditionRaw.routeId === 'safe' || expeditionRaw.routeId === 'bold' || expeditionRaw.routeId === 'explore' ? expeditionRaw.routeId : null,
      vehicleId: typeof expeditionRaw.vehicleId === 'string' ? (expeditionRaw.vehicleId as JoyState['expedition']['vehicleId']) : fallback.expedition.vehicleId,
      completed: Boolean(expeditionRaw.completed),
      claimed: Boolean(expeditionRaw.claimed),
      bolds: Math.min(3, asCount(expeditionRaw.bolds)),
      // Saves from before the counter existed still know that one trip was finished.
      runs: Math.max(asCount(expeditionRaw.runs), expeditionRaw.completed ? 1 : 0),
    },
    lastMoments,
    grantedRewards: Array.isArray(raw.grantedRewards)
      ? raw.grantedRewards.filter((id): id is string => typeof id === 'string').slice(0, 16)
      : [],
  };
}

export const JOY_REWARD_IDS = ['festival-moss', 'expedition-night-lid', 'rival-ember-lid', 'legend-banner'] as const;
export type JoyRewardId = (typeof JOY_REWARD_IDS)[number];

export interface JoyCosmeticGrant {
  id: JoyRewardId;
  paint?: PaintId;
  helmet?: HelmetId;
  wheels?: WheelStyleId;
  accessory?: 'banner';
}
