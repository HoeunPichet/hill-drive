import type { BiomeId, SaveData } from '../../shared/types';
import { relicsFound } from '../specials/treasure';
import { withLegends, type ToolId } from './state';

export interface ExplorerTool {
  id: ToolId;
  name: string;
  biome: BiomeId;
  /** Relics of its environment it takes to build. They stay in the collection. */
  relics: number;
  blurb: string;
  effect: string;
}

/** One tool rides along at a time, and only where there is something to find. No race and no clock ever depends on one. */
export const EXPLORER_TOOLS: ExplorerTool[] = [
  { id: 'detector', name: 'Long-wave detector', biome: 'countryside', relics: 3, blurb: 'The brass compass, rewired.', effect: 'Treasure Hunt: the detector picks up finds from 80 m instead of 55 m.' },
  { id: 'falcon', name: 'Falcon hook', biome: 'desert', relics: 3, blurb: 'Snatches a lid open on the way past.', effect: 'Old road: caches open at up to 34 km/h instead of 20 km/h.' },
  { id: 'hutkey', name: 'Hut key', biome: 'snow', relics: 3, blurb: 'Opens every shelter on the mountain.', effect: 'Expeditions: refuelling at a camp fills the tank completely.' },
  { id: 'rivermap', name: 'River stone map', biome: 'jungle', relics: 3, blurb: 'Shows what the newer maps left out.', effect: 'Forks: marks a side road that hides a place you have not found.' },
  { id: 'hammer', name: "Smith's hammer", biome: 'volcanic', relics: 3, blurb: 'Good for one more bent wheel.', effect: 'Expeditions: start with two repair kits instead of one.' },
];

export const DETECTOR_BOOST = 80 / 55;
export const FALCON_SPEED = 9.45;

export function toolById(id: ToolId | null): ExplorerTool | null {
  return EXPLORER_TOOLS.find((item) => item.id === id) ?? null;
}

export function toolReady(save: SaveData, tool: ExplorerTool): boolean {
  return relicsFound(save, tool.biome) >= tool.relics;
}

/** Building one takes relics that have been found, not coins, and uses nothing up. */
export function buildTool(save: SaveData, id: ToolId): SaveData {
  const tool = toolById(id);
  if (!tool || save.legends.tools.includes(id) || !toolReady(save, tool)) return save;
  return withLegends(save, { tools: [...save.legends.tools, id], tool: id });
}

export function carryTool(save: SaveData, id: ToolId | null): SaveData {
  if (id != null && !save.legends.tools.includes(id)) return save;
  return withLegends(save, { tool: id });
}

export function carries(save: SaveData, id: ToolId): boolean {
  return save.legends.tool === id;
}
