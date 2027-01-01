import {
  CHUNK_LENGTH,
  CHUNK_SEGMENTS_X,
  CHUNK_SEGMENTS_Z,
  TRACK_HALF_WIDTH,
} from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { BIOMES } from './biomes';
import { heightAt, slopeAt } from './height';
import { SURFACES, surfaceAt } from './surfaces';

export interface TerrainMeshData {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  colliderVertices: Float32Array;
  colliderIndices: Uint32Array;
}

export function buildChunkMesh(
  chunkIndex: number,
  seed: number,
  biome: BiomeId = 'countryside',
  mode: ModeId = 'adventure',
): TerrainMeshData {
  const startX = chunkIndex * CHUNK_LENGTH;
  const vertsX = CHUNK_SEGMENTS_X + 1;
  const vertsZ = CHUNK_SEGMENTS_Z + 1;
  const vertexCount = vertsX * vertsZ;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const colliderVertices = new Float32Array(vertexCount * 3);
  const palette = BIOMES[biome];

  for (let iz = 0; iz < vertsZ; iz += 1) {
    const z = -TRACK_HALF_WIDTH + (iz / CHUNK_SEGMENTS_Z) * TRACK_HALF_WIDTH * 2;
    for (let ix = 0; ix < vertsX; ix += 1) {
      const x = startX + (ix / CHUNK_SEGMENTS_X) * CHUNK_LENGTH;
      const y = heightAt(x, seed, biome, mode);
      const i = iz * vertsX + ix;
      const p = i * 3;
      positions[p] = x;
      positions[p + 1] = y;
      positions[p + 2] = z;
      colliderVertices[p] = x;
      colliderVertices[p + 1] = y;
      colliderVertices[p + 2] = z;

      const slope = slopeAt(x, seed, 0.4, biome, mode);
      const nx = -slope;
      const ny = 1;
      const nz = 0;
      const len = Math.hypot(nx, ny, nz) || 1;
      normals[p] = nx / len;
      normals[p + 1] = ny / len;
      normals[p + 2] = nz / len;

      const edge = Math.abs(z) / TRACK_HALF_WIDTH;
      const surface = SURFACES[surfaceAt(x, seed, biome)];
      // Worn wheel lines keep the track readable where its surface matches the ground beside it.
      const worn = edge < 0.5 ? 0.84 : 1;
      const shade = 0.28 + (1 - Math.min(1, Math.abs(slope))) * 0.18;
      colors[p] = (surface.color[0] * 0.72 + palette.grass[0] * 0.28 + edge * 0.08) * worn;
      colors[p + 1] = (surface.color[1] * (0.78 + shade * 0.18) + palette.grass[1] * 0.16) * worn;
      colors[p + 2] = (surface.color[2] * 0.72 + palette.grass[2] * 0.22 + edge * 0.04) * worn;
    }
  }

  const quadCount = CHUNK_SEGMENTS_X * CHUNK_SEGMENTS_Z;
  const indices = new Uint32Array(quadCount * 6);
  let cursor = 0;
  for (let iz = 0; iz < CHUNK_SEGMENTS_Z; iz += 1) {
    for (let ix = 0; ix < CHUNK_SEGMENTS_X; ix += 1) {
      const a = iz * vertsX + ix;
      const b = a + 1;
      const c = a + vertsX;
      const d = c + 1;
      indices[cursor++] = a;
      indices[cursor++] = c;
      indices[cursor++] = b;
      indices[cursor++] = b;
      indices[cursor++] = c;
      indices[cursor++] = d;
    }
  }

  return {
    positions,
    normals,
    colors,
    indices,
    colliderVertices,
    colliderIndices: indices.slice(),
  };
}

export function chunkSeamHeights(
  chunkIndex: number,
  seed: number,
  biome: BiomeId = 'countryside',
  mode: ModeId = 'adventure',
): { left: number; right: number } {
  const startX = chunkIndex * CHUNK_LENGTH;
  return {
    left: heightAt(startX, seed, biome, mode),
    right: heightAt(startX + CHUNK_LENGTH, seed, biome, mode),
  };
}
