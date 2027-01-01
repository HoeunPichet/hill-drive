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
  /** Paid when the stage is finished. */
  coins: number;
}

export interface ExpeditionStage {
  id: string;
  title: string;
  routes: ExpeditionRoute[];
}

/** What a run must prove before it may finish a stage. */
export interface ExpeditionRun {
  stageIndex: number;
  routeId: ExpeditionRouteId;
  mode: ModeId;
  biome: BiomeId;
}

export const EXPEDITION_FINISH_COINS = 150;
export const EXPEDITION_BOLD_BONUS = 60;
/** Adventure explore routes have no finish gate, so two trail goals clear the stage. */
export const EXPEDITION_EXPLORE_GOALS = 2;

export const EXPEDITION_STAGES: ExpeditionStage[] = [
  {
    id: 'pine-choice',
    title: 'The approach',
    routes: [
      {
        id: 'safe',
        title: 'Marked trail',
        blurb: 'A short Hill Challenge. Reach the gate at your own pace.',
        difficulty: 'Gentle',
        mode: 'challenge',
        biome: 'countryside',
        coins: 50,
      },
      {
        id: 'bold',
        title: 'Blaze on your tail',
        blurb: 'A 1,000 m race against an easy field.',
        difficulty: 'Lively',
        mode: 'race',
        biome: 'countryside',
        raceDistance: 1000,
        raceDifficulty: 'easy',
        coins: 110,
      },
      {
        id: 'explore',
        title: 'Creek overlook',
        blurb: 'An Endless Adventure. Leave the marked trail and hunt trail goals.',
        difficulty: 'Curious',
        mode: 'adventure',
        biome: 'countryside',
        coins: 80,
      },
    ],
  },
  {
    id: 'dust-choice',
    title: 'The crossing',
    routes: [
      {
        id: 'safe',
        title: 'Long way round',
        blurb: 'A 480 m Time Trial. Only the finish counts here.',
        difficulty: 'Steady',
        mode: 'time-trial',
        biome: 'desert',
        coins: 80,
      },
      {
        id: 'bold',
        title: 'Straight through',
        blurb: 'A 1,000 m race against a medium field.',
        difficulty: 'Demanding',
        mode: 'race',
        biome: 'desert',
        raceDistance: 1000,
        raceDifficulty: 'medium',
        coins: 170,
      },
      {
        id: 'explore',
        title: 'Dune shelf',
        blurb: 'A Hill Challenge with room to look around. Discovery pays if you finish.',
        difficulty: 'Curious',
        mode: 'challenge',
        biome: 'desert',
        coins: 120,
      },
    ],
  },
  {
    id: 'summit-choice',
    title: 'The summit',
    routes: [
      {
        id: 'safe',
        title: 'Switchback gate',
        blurb: 'One last Hill Challenge on low grip.',
        difficulty: 'Steady',
        mode: 'challenge',
        biome: 'snow',
        coins: 110,
      },
      {
        id: 'bold',
        title: 'Summit heat',
        blurb: 'A 2,000 m race against the rivals at full pace.',
        difficulty: 'Hard',
        mode: 'race',
        biome: 'snow',
        raceDistance: 2000,
        raceDifficulty: 'hard',
        coins: 260,
      },
      {
        id: 'explore',
        title: 'Cornice walk',
        blurb: 'A Time Trial on the high shelf. Finish it, then take the view home.',
        difficulty: 'Curious',
        mode: 'time-trial',
        biome: 'snow',
        coins: 160,
      },
    ],
  },
];

export function currentExpeditionStage(save: SaveData): ExpeditionStage | null {
  if (!save.joy.expedition.active) return EXPEDITION_STAGES[0] ?? null;
  return EXPEDITION_STAGES[save.joy.expedition.stageIndex] ?? null;
}

/** A locked environment is replaced by one the player owns, a different one for each stage when possible. */
export function routeBiome(save: SaveData, route: ExpeditionRoute): BiomeId {
  if (save.unlockedBiomes.includes(route.biome)) return route.biome;
  if (save.unlockedBiomes.length === 0) return 'countryside';
  const stage = EXPEDITION_STAGES.findIndex((item) => item.routes.includes(route));
  return save.unlockedBiomes[Math.max(0, stage) % save.unlockedBiomes.length]!;
}

export function routeAvailable(save: SaveData, route: ExpeditionRoute): boolean {
  const vehicleId = save.joy.expedition.vehicleId || save.selectedVehicle;
  return save.unlockedVehicles.includes(vehicleId) && save.unlockedBiomes.includes(routeBiome(save, route));
}

/** Each stage has its own ground, and a new Expedition does not repeat the last one. */
export function expeditionSeed(save: SaveData, routeId: ExpeditionRouteId): number {
  const { runs, stageIndex } = save.joy.expedition;
  const salt = routeId === 'bold' ? 613 : routeId === 'explore' ? 907 : 0;
  return (40_009 + runs * 7_919 + stageIndex * 1_301 + salt) >>> 0;
}

export function startExpedition(save: SaveData, vehicleId: VehicleId): SaveData {
  return {
    ...save,
    joy: {
      ...save.joy,
      expedition: { ...save.joy.expedition, active: true, stageIndex: 0, routeId: null, vehicleId, completed: false, bolds: 0 },
    },
  };
}

export function chooseExpeditionRoute(save: SaveData, routeId: ExpeditionRouteId): SaveData {
  if (!save.joy.expedition.active) return save;
  return { ...save, joy: { ...save.joy, expedition: { ...save.joy.expedition, routeId } } };
}

export function expeditionFinishCoins(bolds: number): number {
  return EXPEDITION_FINISH_COINS + bolds * EXPEDITION_BOLD_BONUS;
}

/** Finishes the chosen stage and pays its route. The last stage also pays for the whole trip. */
export function completeExpeditionStage(save: SaveData): SaveData {
  const { expedition } = save.joy;
  if (!expedition.active || !expedition.routeId) return save;
  const route = EXPEDITION_STAGES[expedition.stageIndex]?.routes.find((item) => item.id === expedition.routeId);
  if (!route) return save;
  const bolds = expedition.bolds + (route.id === 'bold' ? 1 : 0);
  const stageIndex = expedition.stageIndex + 1;
  const done = stageIndex >= EXPEDITION_STAGES.length;
  return {
    ...save,
    currency: save.currency + route.coins + (done ? expeditionFinishCoins(bolds) : 0),
    joy: {
      ...save.joy,
      expedition: {
        ...expedition,
        active: !done,
        completed: done,
        routeId: null,
        stageIndex,
        bolds,
        runs: expedition.runs + (done ? 1 : 0),
      },
    },
  };
}

/** Only the run that was started for this stage may finish it. */
export function expeditionRunCounts(
  save: SaveData,
  started: ExpeditionRun,
  run: { mode: ModeId; biome: BiomeId; finished: boolean; goalsCleared?: number },
): boolean {
  const { expedition } = save.joy;
  const matched =
    expedition.active &&
    expedition.stageIndex === started.stageIndex &&
    expedition.routeId === started.routeId &&
    run.mode === started.mode &&
    run.biome === started.biome;
  if (!matched) return false;
  if (started.mode === 'adventure') return (run.goalsCleared ?? 0) >= EXPEDITION_EXPLORE_GOALS;
  return run.finished;
}

export function pauseExpedition(save: SaveData): SaveData {
  return { ...save, joy: { ...save.joy, expedition: { ...save.joy.expedition, routeId: null } } };
}

export function abandonExpedition(save: SaveData): SaveData {
  return { ...save, joy: { ...save.joy, expedition: { ...save.joy.expedition, active: false, routeId: null } } };
}
