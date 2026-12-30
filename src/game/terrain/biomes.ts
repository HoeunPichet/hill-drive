import type { BiomeDefinition, BiomeId } from '../../shared/types';

export const GENERATOR_VERSION = 2;

export const BIOMES: Record<BiomeId, BiomeDefinition> = {
  countryside: {
    id: 'countryside',
    name: 'Countryside',
    blurb: 'Balanced hills, readable jumps, steady grip.',
    seedSalt: 0,
    maxSlope: 0.92,
    hillAmp: 1,
    roughness: 1,
    grip: 1,
    unlockDistance: 0,
    skyTop: 0x7eb7dc,
    skyBottom: 0xd7ecf7,
    fog: 0x8ec8e6,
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
    skyTop: 0xe2a15a,
    skyBottom: 0xf3d7a1,
    fog: 0xe6c089,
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
    skyTop: 0x9bb4c9,
    skyBottom: 0xe8f1f6,
    fog: 0xc5d5e2,
    grass: [0.82, 0.88, 0.92],
    dirt: 0x8ea0ad,
    decorTrunk: 0x4d5a48,
    decorLeaf: 0xdde7ea,
  },
};

export function biomeSeed(seed: number, biome: BiomeId): number {
  return (seed + BIOMES[biome].seedSalt) >>> 0;
}

export function recordKey(biome: BiomeId, mode: string): string {
  return `${biome}:${mode}`;
}
