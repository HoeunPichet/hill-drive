import type { BiomeId, TimeOfDay } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { hash2 } from '../terrain/rng';

export const TIME_OF_DAY_OPTIONS: Array<TimeOfDay | 'seeded'> = ['seeded', 'dawn', 'day', 'dusk', 'night'];

export interface AtmosphereLook {
  timeOfDay: TimeOfDay;
  skyTop: number;
  skyBottom: number;
  fog: number;
  hemiSky: number;
  hemiGround: number;
  sunColor: number;
  sunIntensity: number;
  hemiIntensity: number;
  headlights: boolean;
}

const PALETTES: Record<TimeOfDay, Omit<AtmosphereLook, 'timeOfDay' | 'headlights'>> = {
  dawn: {
    skyTop: 0xf0b27a,
    skyBottom: 0xf6d7b0,
    fog: 0xd7b48a,
    hemiSky: 0xf3d2b0,
    hemiGround: 0x6a5340,
    sunColor: 0xffc48a,
    sunIntensity: 1.18,
    hemiIntensity: 1.02,
  },
  day: {
    skyTop: 0x7eb7dc,
    skyBottom: 0xd7efff,
    fog: 0xc5d8c8,
    hemiSky: 0xd7efff,
    hemiGround: 0x3d5240,
    sunColor: 0xfff1c9,
    sunIntensity: 1.42,
    hemiIntensity: 1.18,
  },
  dusk: {
    skyTop: 0xc45c4a,
    skyBottom: 0xe8a06a,
    fog: 0xb56a58,
    hemiSky: 0xe8a06a,
    hemiGround: 0x3a2a28,
    sunColor: 0xff8a4a,
    sunIntensity: 1.05,
    hemiIntensity: 0.92,
  },
  night: {
    skyTop: 0x0b1424,
    skyBottom: 0x1a2740,
    fog: 0x152033,
    hemiSky: 0x6d82a8,
    hemiGround: 0x1a221c,
    sunColor: 0x9bb0d4,
    sunIntensity: 0.42,
    hemiIntensity: 0.62,
  },
};

export function isTimeOfDay(value: unknown): value is TimeOfDay {
  return value === 'dawn' || value === 'day' || value === 'dusk' || value === 'night';
}

export function resolveTimeOfDay(setting: TimeOfDay | 'seeded', seed: number): TimeOfDay {
  if (setting !== 'seeded') return setting;
  const roll = hash2(seed, 0x71a7);
  if (roll < 0.22) return 'dawn';
  if (roll < 0.62) return 'day';
  if (roll < 0.84) return 'dusk';
  return 'night';
}

export function atmosphereFor(biome: BiomeId, timeOfDay: TimeOfDay, headlightsWanted: boolean): AtmosphereLook {
  const def = BIOMES[biome];
  const palette = PALETTES[timeOfDay];
  const biomeFog = def.fog;
  return {
    timeOfDay,
    skyTop: timeOfDay === 'day' ? def.skyTop : palette.skyTop,
    skyBottom: timeOfDay === 'day' ? def.skyBottom : palette.skyBottom,
    fog: timeOfDay === 'day' ? biomeFog : mixHex(biomeFog, palette.fog, 0.55),
    hemiSky: timeOfDay === 'day' ? def.skyBottom : palette.hemiSky,
    hemiGround: palette.hemiGround,
    sunColor: palette.sunColor,
    sunIntensity: palette.sunIntensity,
    hemiIntensity: palette.hemiIntensity,
    headlights: timeOfDay === 'night' || headlightsWanted,
  };
}

function mixHex(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}
