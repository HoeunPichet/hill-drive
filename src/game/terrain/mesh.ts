import {
  CHUNK_LENGTH,
  CHUNK_SEGMENTS_X,
  CHUNK_SEGMENTS_Z,
  TRACK_HALF_WIDTH,
} from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { BIOMES } from './biomes';
import { corridorAt, WIDE_HALF } from './corridor';
import { heightAt } from './height';
import { roadHeightAt, roadSlopeAt, type SideRoad } from './sideRoad';
import { SURFACES, surfaceAt } from './surfaces';

export interface TerrainMeshData {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  colliderVertices: Float32Array;
  colliderIndices: Uint32Array;
}

/** Rows across the wide road: 1 is its edge, 2 the end of the drivable ground. The short step at the edge draws it sharply. */
const WIDE_ROWS = [-2, -1.06, -1, -0.45, 0, 0.45, 1, 1.06, 2] as const;

function wideRowZ(row: number, center: number, half: number): number {
  if (Math.abs(row) === 2) return Math.sign(row) * WIDE_HALF;
  return Math.max(-WIDE_HALF, Math.min(WIDE_HALF, center + row * half));
}

export function buildChunkMesh(
  chunkIndex: number,
  seed: number,
  biome: BiomeId = 'countryside',
  mode: ModeId = 'adventure',
  road: SideRoad | null = null,
  /** The wide road of a steered run. Same heights, more ground, and the rows follow the bends. */
  wide = false,
): TerrainMeshData {
  const startX = chunkIndex * CHUNK_LENGTH;
  const vertsX = CHUNK_SEGMENTS_X + 1;
  const segmentsZ = wide ? WIDE_ROWS.length - 1 : CHUNK_SEGMENTS_Z;
  const vertsZ = segmentsZ + 1;
  const vertexCount = vertsX * vertsZ;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const colliderVertices = new Float32Array(vertexCount * 3);
  const palette = BIOMES[biome];
  const earth = [16, 8, 0].map((shift) => ((palette.dirt >> shift) & 255) / 255);

  for (let iz = 0; iz < vertsZ; iz += 1) {
    for (let ix = 0; ix < vertsX; ix += 1) {
      const x = startX + (ix / CHUNK_SEGMENTS_X) * CHUNK_LENGTH;
      const lane = wide ? corridorAt(x, seed, biome) : null;
      const row = lane ? WIDE_ROWS[iz]! : 0;
      const z = lane ? wideRowZ(row, lane.center, lane.half) : -TRACK_HALF_WIDTH + (iz / CHUNK_SEGMENTS_Z) * TRACK_HALF_WIDTH * 2;
      const y = roadHeightAt(x, seed, biome, mode, road);
      const i = iz * vertsX + ix;
      const p = i * 3;
      positions[p] = x;
      positions[p + 1] = y;
      positions[p + 2] = z;
      colliderVertices[p] = x;
      colliderVertices[p + 1] = y;
      colliderVertices[p + 2] = z;

      const slope = roadSlopeAt(x, seed, 0.4, biome, mode, road);
      const nx = -slope;
      const ny = 1;
      const nz = 0;
      const len = Math.hypot(nx, ny, nz) || 1;
      normals[p] = nx / len;
      normals[p + 1] = ny / len;
      normals[p + 2] = nz / len;

      const edge = lane ? Math.min(1, Math.abs(row)) : Math.abs(z) / TRACK_HALF_WIDTH;
      const surface = SURFACES[surfaceAt(x, seed, biome)];
      // Worn wheel lines keep the track readable where its surface matches the ground beside it.
      const worn = edge < 0.5 ? 0.84 : 1;
      const shade = 0.28 + (1 - Math.min(1, Math.abs(slope))) * 0.18;
      colors[p] = (surface.color[0] * 0.72 + palette.grass[0] * 0.28 + edge * 0.08) * worn;
      colors[p + 1] = (surface.color[1] * (0.78 + shade * 0.18) + palette.grass[1] * 0.16) * worn;
      colors[p + 2] = (surface.color[2] * 0.72 + palette.grass[2] * 0.22 + edge * 0.04) * worn;
      if (lane && Math.abs(row) > 1) {
        // The verge: the grass of the place with the road still showing through.
        const light = (0.8 + ((ix + iz) % 2) * 0.08) * (Math.abs(row) < 1.5 ? 0.82 : 1);
        for (let c = 0; c < 3; c += 1) colors[p + c] = (palette.grass[c]! * 0.9 + surface.color[c]! * 0.1) * light;
      } else if (lane) {
        // Packed earth shows through every surface, so the road reads as a road on grass and on snow as well.
        const wornLine = Math.abs(row) === 0.45 ? 0.9 : 1.06;
        for (let c = 0; c < 3; c += 1) colors[p + c] = (colors[p + c]! * 0.66 + earth[c]! * 0.34) * wornLine;
      }
    }
  }

  const quadCount = CHUNK_SEGMENTS_X * segmentsZ;
  const indices = new Uint32Array(quadCount * 6);
  let cursor = 0;
  for (let iz = 0; iz < segmentsZ; iz += 1) {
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
