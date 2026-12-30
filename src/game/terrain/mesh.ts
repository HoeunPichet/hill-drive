import {
  CHUNK_LENGTH,
  CHUNK_SEGMENTS_X,
  CHUNK_SEGMENTS_Z,
  TRACK_HALF_WIDTH,
} from '../../shared/config';
import type { BiomeId } from '../../shared/types';
import { BIOMES } from './biomes';
import { heightAt, isIcyPatch, slopeAt } from './height';

export interface TerrainMeshData {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  colliderVertices: Float32Array;
  colliderIndices: Uint32Array;
}

export function buildChunkMesh(chunkIndex: number, seed: number, biome: BiomeId = 'countryside'): TerrainMeshData {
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
      const y = heightAt(x, seed, biome);
      const i = iz * vertsX + ix;
      const p = i * 3;
      positions[p] = x;
      positions[p + 1] = y;
      positions[p + 2] = z;
      colliderVertices[p] = x;
      colliderVertices[p + 1] = y;
      colliderVertices[p + 2] = z;

      const slope = slopeAt(x, seed, 0.4, biome);
      const nx = -slope;
      const ny = 1;
      const nz = 0;
      const len = Math.hypot(nx, ny, nz) || 1;
      normals[p] = nx / len;
      normals[p + 1] = ny / len;
      normals[p + 2] = nz / len;

      const edge = Math.abs(z) / TRACK_HALF_WIDTH;
      const icy = isIcyPatch(x, seed, biome);
      const shade = 0.28 + (1 - Math.min(1, Math.abs(slope))) * 0.18;
      colors[p] = palette.grass[0] + edge * 0.1 + (icy ? 0.08 : 0);
      colors[p + 1] = palette.grass[1] * (0.85 + shade * 0.2) + (1 - edge) * 0.08 + (icy ? 0.06 : 0);
      colors[p + 2] = palette.grass[2] + edge * 0.05 + (icy ? 0.1 : 0);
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
): { left: number; right: number } {
  const startX = chunkIndex * CHUNK_LENGTH;
  return {
    left: heightAt(startX, seed, biome),
    right: heightAt(startX + CHUNK_LENGTH, seed, biome),
  };
}
