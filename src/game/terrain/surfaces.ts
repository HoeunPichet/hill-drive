import type { BiomeId, SurfaceId, SurfaceProfile } from '../../shared/types';
import { clamp } from '../../shared/math';
import { biomeSeed } from './biomes';
import { hash2 } from './rng';

export const SURFACES: Record<SurfaceId, SurfaceProfile> = {
  grass: { id: 'grass', name: 'Grass', grip: 1, rolling: 1, color: [0.33, 0.52, 0.22], particle: 0x6b8a3a },
  sand: { id: 'sand', name: 'Sand', grip: 0.78, rolling: 1.12, color: [0.76, 0.58, 0.32], particle: 0xd8b06a },
  ice: { id: 'ice', name: 'Ice', grip: 0.62, rolling: 0.92, color: [0.82, 0.9, 0.95], particle: 0xe8f1f6 },
  mud: { id: 'mud', name: 'Mud', grip: 0.7, rolling: 1.18, color: [0.32, 0.28, 0.16], particle: 0x5a4a28 },
  rock: { id: 'rock', name: 'Rock', grip: 1.08, rolling: 0.96, color: [0.42, 0.38, 0.36], particle: 0x6a625c },
};

const BIOME_SURFACES: Record<BiomeId, SurfaceId[]> = {
  countryside: ['grass', 'grass', 'rock', 'mud'],
  desert: ['sand', 'sand', 'rock', 'sand'],
  snow: ['ice', 'rock', 'ice', 'grass'],
  jungle: ['mud', 'grass', 'mud', 'rock'],
  volcanic: ['rock', 'rock', 'sand', 'rock'],
};

export function surfaceAt(x: number, seed: number, biome: BiomeId): SurfaceId {
  if (x < 28) return BIOME_SURFACES[biome][0]!;
  const mixed = biomeSeed(seed, biome);
  const band = Math.floor(x / 9);
  const pick = BIOME_SURFACES[biome][Math.floor(hash2(band, mixed + 88) * BIOME_SURFACES[biome].length)]!;
  return pick;
}

export function surfaceProfile(x: number, seed: number, biome: BiomeId): SurfaceProfile {
  return SURFACES[surfaceAt(x, seed, biome)];
}

export function boundedGrip(value: number): number {
  return clamp(value, 0.55, 1.15);
}

export function isIcyPatch(x: number, seed: number, biome: BiomeId): boolean {
  return surfaceAt(x, seed, biome) === 'ice';
}
