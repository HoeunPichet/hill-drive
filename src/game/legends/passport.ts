import { VEHICLES } from '../../shared/config';
import type { BiomeId, SaveData } from '../../shared/types';
import { RIDGE_THEMES } from '../joy/themes';
import { ACHIEVEMENTS } from '../progression/achievements';
import { CAREER_CHALLENGES } from '../progression/career';
import { relicsFound } from '../specials/treasure';
import { BIOMES } from '../terrain/biomes';
import { WORLD_SECRETS, type WorldSecret } from './secrets';
import { rivalLevel } from './rivalry';

export const RELICS_PER_BIOME = 5;

export interface PlacePage {
  id: BiomeId;
  name: string;
  open: boolean;
  best: number;
  relics: number;
  secrets: { secret: WorldSecret; found: boolean }[];
}

export interface PassportPage {
  places: PlacePage[];
  stamps: { id: string; name: string; have: number; of: number }[];
  /** Share of everything the passport counts. */
  share: number;
}

/** Reads the passport out of the save. Nothing here is stored twice. */
export function passportPage(save: SaveData): PassportPage {
  const places = (Object.keys(BIOMES) as BiomeId[]).map((id) => ({
    id,
    name: BIOMES[id].name,
    open: save.unlockedBiomes.includes(id),
    best: Math.max(0, ...Object.entries(save.records).filter(([key]) => key.startsWith(`${id}:`)).map(([, row]) => row.bestDistance)),
    relics: relicsFound(save, id),
    secrets: WORLD_SECRETS.filter((item) => item.biome === id).map((secret) => ({ secret, found: save.legends.secrets.includes(secret.id) })),
  }));
  const stamps = [
    { id: 'places', name: 'Ridges open', have: save.unlockedBiomes.length, of: places.length },
    { id: 'career', name: 'Career', have: save.career.completed.length, of: CAREER_CHALLENGES.length },
    { id: 'themes', name: 'Ridge themes driven', have: Object.keys(save.legends.themeBests).length, of: RIDGE_THEMES.length },
    { id: 'relics', name: 'Relics', have: places.reduce((sum, item) => sum + item.relics, 0), of: places.length * RELICS_PER_BIOME },
    { id: 'secrets', name: 'Hidden places', have: save.legends.secrets.length, of: WORLD_SECRETS.length },
    { id: 'vehicles', name: 'Vehicles', have: save.unlockedVehicles.length, of: Object.keys(VEHICLES).length },
    { id: 'rivals', name: 'Rivalry levels', have: Object.values(save.legends.rivals).reduce((sum, item) => sum + rivalLevel(item.points).index, 0), of: 12 },
    { id: 'achievements', name: 'Achievements', have: save.achievements.length, of: ACHIEVEMENTS.length },
  ];
  return { places, stamps, share: stamps.reduce((sum, item) => sum + Math.min(1, item.have / item.of), 0) / stamps.length };
}
