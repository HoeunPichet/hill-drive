import type { BiomeId } from '../../shared/types';
import { biomeSeed } from './biomes';
import { hash2 } from './rng';

export type WeatherId = 'clear' | 'gust' | 'haze';

export interface WeatherProfile {
  id: WeatherId;
  label: string;
  effect: string;
  gripMul: number;
  rollingMul: number;
}

const WEATHER: Record<WeatherId, WeatherProfile> = {
  clear: { id: 'clear', label: 'Clear', effect: '', gripMul: 1, rollingMul: 1 },
  gust: { id: 'gust', label: 'Gusts', effect: 'slightly lower grip', gripMul: 0.96, rollingMul: 1.04 },
  haze: { id: 'haze', label: 'Haze', effect: 'slightly heavier rolling', gripMul: 0.98, rollingMul: 1.02 },
};

export function weatherProfile(id: WeatherId): WeatherProfile {
  return WEATHER[id];
}

export function weatherAt(x: number, seed: number, biome: BiomeId, force?: WeatherId | null): WeatherProfile {
  if (force) return WEATHER[force];
  if (x < 48) return WEATHER.clear;
  const mixed = biomeSeed(seed, biome);
  const band = Math.floor(x / 86);
  const roll = hash2(band, mixed + 140);
  if (biome === 'desert' && roll > 0.72) return WEATHER.gust;
  if (biome === 'snow' && roll > 0.68) return WEATHER.haze;
  if (biome === 'jungle' && roll > 0.78) return WEATHER.haze;
  if (roll > 0.86) return WEATHER.gust;
  return WEATHER.clear;
}
