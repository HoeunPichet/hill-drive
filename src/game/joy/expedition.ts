import type { BiomeId, ModeId, RaceDifficulty, SaveData, VehicleId } from '../../shared/types';
import type { ExpeditionRouteId } from './state';

export interface ExpeditionRoute {
  id: ExpeditionRouteId;
  title: string;
  blurb: string;
  difficulty: string;
  mode: ModeId;
  biome: BiomeId;
  raceDistance?: number;
  raceDifficulty?: RaceDifficulty;
  rewardHint: string;
}

export interface ExpeditionStage {
  id: string;
  title: string;
  routes: [ExpeditionRoute, ExpeditionRoute];
}

export const EXPEDITION_STAGES: ExpeditionStage[] = [
  {
    id: 'pine-choice',
    title: 'Pine approach',
    routes: [
      {
        id: 'safe',
        title: 'Marked gate',
        blurb: 'A short Hill Challenge with a readable finish.',
        difficulty: 'Introductory',
        mode: 'challenge',
        biome: 'countryside',
        rewardHint: 'Safe route. Clear objective.',
      },
      {
        id: 'bold',
        title: 'Clocked climb',
        blurb: 'A Time Trial on the same ridge. Faster, less forgiving.',
        difficulty: 'Intermediate',
        mode: 'time-trial',
        biome: 'countryside',
        rewardHint: 'Bold route. Same ridge, tighter clock.',
      },
    ],
  },
  {
    id: 'dust-choice',
    title: 'Dust crossing',
    routes: [
      {
        id: 'safe',
        title: 'Dune gate',
        blurb: 'Desert Hill Challenge. Keep momentum without rushing the drops.',
        difficulty: 'Intermediate',
        mode: 'challenge',
        biome: 'desert',
        rewardHint: 'Safe route if Desert is open.',
      },
      {
        id: 'bold',
        title: 'Sand heat',
        blurb: 'A 1,000 m Desert Bot Race. Revival stays on.',
        difficulty: 'Advanced',
        mode: 'race',
        biome: 'desert',
        raceDistance: 1000,
        raceDifficulty: 'medium',
        rewardHint: 'Bold route. Rivals share the same course.',
      },
    ],
  },
  {
    id: 'summit-choice',
    title: 'Summit finish',
    routes: [
      {
        id: 'safe',
        title: 'Highland gate',
        blurb: 'Snow Hill Challenge. Brake early on ice.',
        difficulty: 'Intermediate',
        mode: 'challenge',
        biome: 'snow',
        rewardHint: 'Safe route if Snow Highlands is open.',
      },
      {
        id: 'bold',
        title: 'Cup pace',
        blurb: 'A 1,000 m Snow Bot Race against the named rivals.',
        difficulty: 'Advanced',
        mode: 'race',
        biome: 'snow',
        raceDistance: 1000,
        raceDifficulty: 'medium',
        rewardHint: 'Bold route. Same revival rules as Bot Race.',
      },
    ],
  },
];

export function currentExpeditionStage(save: SaveData): ExpeditionStage | null {
  if (!save.joy.expedition.active) return EXPEDITION_STAGES[0] ?? null;
  return EXPEDITION_STAGES[save.joy.expedition.stageIndex] ?? null;
}

export function routeBiome(save: SaveData, route: ExpeditionRoute): BiomeId {
  if (save.unlockedBiomes.includes(route.biome)) return route.biome;
  if (save.unlockedBiomes.includes('countryside')) return 'countryside';
  return save.unlockedBiomes[0] ?? 'countryside';
}

export function routeAvailable(save: SaveData, route: ExpeditionRoute): boolean {
  const vehicleId = save.joy.expedition.vehicleId || save.selectedVehicle;
  return save.unlockedVehicles.includes(vehicleId) && save.unlockedBiomes.includes(routeBiome(save, route));
}

export function startExpedition(save: SaveData, vehicleId: VehicleId): SaveData {
  return {
    ...save,
    joy: {
      ...save.joy,
      expedition: {
        active: true,
        stageIndex: 0,
        routeId: null,
        vehicleId,
        completed: false,
        claimed: save.joy.expedition.claimed,
      },
    },
  };
}

export function chooseExpeditionRoute(save: SaveData, routeId: ExpeditionRouteId): SaveData {
  if (!save.joy.expedition.active) return save;
  return { ...save, joy: { ...save.joy, expedition: { ...save.joy.expedition, routeId } } };
}

export function completeExpeditionStage(save: SaveData): SaveData {
  if (!save.joy.expedition.active || !save.joy.expedition.routeId) return save;
  const nextIndex = save.joy.expedition.stageIndex + 1;
  if (nextIndex >= EXPEDITION_STAGES.length) {
    return {
      ...save,
      joy: {
        ...save.joy,
        expedition: { ...save.joy.expedition, active: false, completed: true, routeId: null, stageIndex: EXPEDITION_STAGES.length },
      },
    };
  }
  return {
    ...save,
    joy: { ...save.joy, expedition: { ...save.joy.expedition, stageIndex: nextIndex, routeId: null } },
  };
}

export function pauseExpedition(save: SaveData): SaveData {
  return {
    ...save,
    joy: {
      ...save.joy,
      expedition: { ...save.joy.expedition, routeId: null },
    },
  };
}

export function abandonExpedition(save: SaveData): SaveData {
  return {
    ...save,
    joy: {
      ...save.joy,
      expedition: { ...save.joy.expedition, active: false, routeId: null },
    },
  };
}
