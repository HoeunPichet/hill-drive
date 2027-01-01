import type { BiomeDefinition, BiomeId } from '../../shared/types';

export const GENERATOR_VERSION = 8;

export const BIOMES: Record<BiomeId, BiomeDefinition> = {
  countryside: {
    id: 'countryside',
    name: 'Countryside',
    blurb: 'Balanced hills, readable jumps, mixed grass and packed dirt.',
    seedSalt: 0,
    maxSlope: 0.92,
    hillAmp: 1,
    roughness: 1,
    grip: 1,
    unlockDistance: 0,
    skyTop: 0x3584c6,
    skyBottom: 0xd7ecf7,
    fog: 0xb9dcec,
    grass: [0.33, 0.52, 0.22],
    dirt: 0x7a4e2c,
    decorTrunk: 0x6b4423,
    decorLeaf: 0x2f7a3c,
  },
  desert: {
    id: 'desert',
    name: 'Desert',
    blurb: 'Long dunes and loose sand. Carry speed carefully.',
    seedSalt: 1701,
    maxSlope: 0.78,
    hillAmp: 1.18,
    roughness: 0.72,
    grip: 0.78,
    unlockDistance: 120,
    skyTop: 0x4f93b4,
    skyBottom: 0xf3d7a1,
    fog: 0xf0cf9a,
    grass: [0.76, 0.58, 0.32],
    dirt: 0xb07a3c,
    decorTrunk: 0x8a6232,
    decorLeaf: 0xc4a15a,
  },
  snow: {
    id: 'snow',
    name: 'Snow Highlands',
    blurb: 'Icy patches and careful braking on pale ridges.',
    seedSalt: 2903,
    maxSlope: 0.84,
    hillAmp: 0.92,
    roughness: 1.15,
    grip: 0.7,
    unlockDistance: 220,
    skyTop: 0x5688b4,
    skyBottom: 0xe8f1f6,
    fog: 0xcfdfeb,
    grass: [0.82, 0.88, 0.92],
    dirt: 0x8ea0ad,
    decorTrunk: 0x4d5a48,
    decorLeaf: 0xdde7ea,
  },
  jungle: {
    id: 'jungle',
    name: 'Jungle Trail',
    blurb: 'Muddy ruts, roots, and humid climbs. Keep momentum without spinning out.',
    seedSalt: 4111,
    maxSlope: 0.86,
    hillAmp: 1.05,
    roughness: 1.22,
    grip: 0.74,
    unlockDistance: 280,
    skyTop: 0x2b7a80,
    skyBottom: 0xc5e0c8,
    fog: 0xa6ccae,
    grass: [0.22, 0.42, 0.2],
    dirt: 0x4a3a22,
    decorTrunk: 0x3d2a18,
    decorLeaf: 0x1f6a38,
  },
  volcanic: {
    id: 'volcanic',
    name: 'Volcanic Ridge',
    blurb: 'Rocky slopes and marked hazards. Grip is high, landings are harsh.',
    seedSalt: 5227,
    maxSlope: 0.9,
    hillAmp: 1.12,
    roughness: 1.28,
    grip: 1.04,
    unlockDistance: 360,
    skyTop: 0x35242e,
    skyBottom: 0xe0b090,
    fog: 0xbe7c5a,
    grass: [0.68, 0.48, 0.38],
    dirt: 0x6a4a3c,
    decorTrunk: 0x2a2220,
    decorLeaf: 0x5a4038,
  },
};

export function biomeSeed(seed: number, biome: BiomeId): number {
  return (seed + BIOMES[biome].seedSalt) >>> 0;
}

/** `courseSeed` scopes the record to one career, daily, weekly, or local course. Free play leaves it out. */
export function recordKey(biome: BiomeId, mode: string, vehicle?: string, courseSeed?: number | null): string {
  const base = `${biome}:${mode}:g${GENERATOR_VERSION}`;
  if (!vehicle) return base;
  return courseSeed == null ? `${base}:${vehicle}` : `${base}:${vehicle}:s${courseSeed}`;
}
