import type { BiomeId } from '../../shared/types';
import { hash2 } from '../terrain/rng';
import type { EncounterKind } from './state';

/** Every free ridge has a theme. It decides which goals come often there, so two ridges differ in what happens on them. */
export type ThemeId = 'open' | 'storm' | 'courier' | 'airshow' | 'sprint' | 'rockfall' | 'longhaul';

export interface RidgeTheme {
  id: ThemeId;
  name: string;
  blurb: string;
  /** How much more often a goal is picked than on an open ridge. Everything not listed counts as 1. */
  weights: Partial<Record<EncounterKind, number>>;
  /** Share of the places that suit a jump and get one. */
  jumps: number;
}

export const RIDGE_THEMES: RidgeTheme[] = [
  { id: 'open', name: 'Open ridge', blurb: 'A bit of everything.', weights: {}, jumps: 0.6 },
  { id: 'storm', name: 'Storm front', blurb: 'Dust rolls in behind you. Outrun it.', weights: { chase: 5, hazard: 2, scenic: 0.3 }, jumps: 0.35 },
  { id: 'courier', name: 'Courier run', blurb: 'Parcels that break. Drive fast, land softly.', weights: { courier: 5, rival: 0.5, hazard: 1.5 }, jumps: 0.45 },
  { id: 'airshow', name: 'Air show', blurb: 'Jumps wherever the ground allows one.', weights: { glide: 4, stunt: 3 }, jumps: 1 },
  { id: 'sprint', name: 'Sprint day', blurb: 'Speed traps, climbs, and a rival at every other gate.', weights: { shortcut: 3, rival: 4, technical: 2, scenic: 0.2, courier: 0.3 }, jumps: 0.3 },
  { id: 'rockfall', name: 'Falling rocks', blurb: 'The slope is loose. Keep ahead and keep grip.', weights: { chase: 3, hazard: 4, technical: 2 }, jumps: 0.4 },
  { id: 'longhaul', name: 'Long haul', blurb: 'Coast, save fuel, and see how far it goes.', weights: { scenic: 5, courier: 2, chase: 0.4 }, jumps: 0.4 },
];

export function themeById(id: string | null | undefined): RidgeTheme {
  return RIDGE_THEMES.find((item) => item.id === id) ?? RIDGE_THEMES[0]!;
}

export function themeFor(seed: number, biome: BiomeId): RidgeTheme {
  return RIDGE_THEMES[Math.floor(hash2(biome.length * 31 + biome.charCodeAt(0), (seed >>> 0) + 1607) * RIDGE_THEMES.length) % RIDGE_THEMES.length]!;
}
