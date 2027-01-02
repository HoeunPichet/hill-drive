import * as THREE from 'three';
import { SHOULDER_OUTER, TRACK_HALF_WIDTH } from '../../shared/config';
import type { BiomeId } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { hash2 } from '../terrain/rng';
import { SIDE_HALF_WIDTH, SIDE_STEP, sideRoadShare, sideRoadZ, type SideRoad } from '../terrain/sideRoad';

/** Colour of the bare rock a ridge stands on and of the surface of each road. */
const ROCK: Record<BiomeId, number> = { countryside: 0x8b7a5c, desert: 0xc98a4e, snow: 0x8ea0b0, jungle: 0x6d5c40, volcanic: 0x4a3236 };
const OLD_ROAD: Record<BiomeId, number> = { countryside: 0x8d8674, desert: 0xa98a66, snow: 0x9fb0bd, jungle: 0x77715a, volcanic: 0x5d5558 };

/**
 * The rows of ground beside the trail make room for a side road. Row names are the plain z of the shoulder: 6.4 is the
 * near slope, SHOULDER_OUTER the shelf the road stands on, and everything further out fades back to plain ground.
 */
export function besideZ(row: number, share: number): number {
  if (row === -SHOULDER_OUTER) return row + (SHOULDER_OUTER - 7.7) * share;
  if (row === -6.4) return row + 0.9 * share;
  if (row === 6.4) return row - 0.3 * share;
  if (row === SHOULDER_OUTER) return row + 1.9 * share;
  return row;
}

export function besideSoil(row: number): number {
  return Math.abs(row) <= SHOULDER_OUTER ? 0.75 : 0;
}

export function besideY(row: number, plain: number, road: number, share: number): number {
  // The ground makes room before the road is fully there, so it never cuts through the edge of it.
  const ready = Math.min(1, share * 2.5);
  const mix = (target: number, weight: number) => plain + (target - plain) * weight * ready;
  switch (row) {
    case 6.4:
    case SHOULDER_OUTER:
      return mix(road - 0.35, 1);
    case 26:
      return mix(road - 3.5, 1);
    case -SHOULDER_OUTER:
      return mix(road - 0.3, 1);
    case -20:
      return mix(road - 0.7, 1);
    case -36:
      return mix(road - 3, 0.55);
    default:
      return plain;
  }
}

/** The road surface itself with its edges, markers, and, on the old road, the remains of a fence. */
export function sideRoadGeometry(road: SideRoad, biome: BiomeId, seed: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const ridge = road.kind === 'ridge';
  const sign = ridge ? -1 : 1;
  const rock = new THREE.Color(ROCK[biome]);
  const dirt = new THREE.Color(BIOMES[biome].dirt);
  const surface = ridge ? dirt.clone().lerp(rock, 0.45) : new THREE.Color(OLD_ROAD[biome]);
  const edge = rock.clone().multiplyScalar(0.7);
  // Across the road from the trail outwards: a cut edge, the surface with two worn lines, a cut edge.
  const rows = [[-1, 0.9, 0], [-1, 0, 0.5], [-0.55, 0, 1], [-0.3, 0, 0.55], [0.3, 0, 0.9], [0.55, 0, 0.55], [1, 0, 1], [1, 0.9, 0]] as const;
  const stride = 2;
  const steps: number[] = [];
  for (let i = 0; i < road.heights.length; i += stride) steps.push(i);
  const inner = TRACK_HALF_WIDTH + road.out + 0.05;
  for (const i of steps) {
    const x = road.startX + i * SIDE_STEP;
    const centre = Math.abs(sideRoadZ(road, x));
    const y = road.heights[i]!;
    for (const [at, drop, light] of rows) {
      // Nothing is drawn over the trail where the two roads still share it.
      const z = Math.max(inner, centre + at * SIDE_HALF_WIDTH);
      positions.push(x, y - drop + (z > inner ? 0.03 : -0.02), z * sign);
      const shade = 0.86 + hash2(Math.round(x), Math.round(at * 10) + seed) * 0.2;
      const base = drop > 0 ? edge : surface;
      const tone = (drop > 0 ? 1 : 0.72 + light * 0.28) * shade;
      colors.push(base.r * tone, base.g * tone, base.b * tone);
    }
  }
  const across = rows.length;
  for (let s = 0; s < steps.length - 1; s += 1) {
    for (let r = 0; r < across - 1; r += 1) {
      const a = s * across + r;
      const b = a + across;
      if (ridge) indices.push(a, b, a + 1, a + 1, b, b + 1);
      else indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number, color: THREE.Color, lean = 0) => {
    const base = positions.length / 3;
    for (const dy of [-1, 1]) {
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        positions.push(x + dx * hx + (dy > 0 ? lean : 0), y + dy * hy, z + dz * hz);
        const tone = dy > 0 ? 1.08 : 0.82;
        colors.push(color.r * tone, color.g * tone, color.b * tone);
      }
    }
    for (const [a, b, c, d] of [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]] as const) indices.push(base + a, base + b, base + c, base + a, base + c, base + d);
  };
  const paint = new THREE.Color(ridge ? 0xff7a2e : 0x4fb4e6);
  const white = new THREE.Color(0xf3ead4);
  const wood = new THREE.Color(0x6d5236);
  for (let x = road.startX + 14, n = 0; x < road.endX - 10; x += 7, n += 1) {
    if (sideRoadShare(road, x) < 0.72) continue;
    const y = road.heights[Math.round((x - road.startX) / SIDE_STEP)]!;
    const centre = sideRoadZ(road, x);
    const far = centre + sign * (SIDE_HALF_WIDTH + 0.25);
    const near = centre - sign * (SIDE_HALF_WIDTH - 0.1);
    if (ridge) {
      box(x, y + 0.26, far, 0.08, 0.3, 0.08, n % 2 ? white : paint);
      box(x, y + 0.26, near, 0.08, 0.3, 0.08, n % 2 ? white : paint);
      continue;
    }
    // Half of the old fence is gone, and what stands leans.
    if (hash2(n, seed + 917) < 0.35) continue;
    const back = centre - SIDE_HALF_WIDTH - 0.2;
    box(x, y + 0.45, back, 0.09, 0.5, 0.09, wood, (hash2(n, seed + 919) - 0.5) * 0.35);
    if (hash2(n, seed + 921) > 0.4) box(x + 1.7, y + 0.62, back, 1.7, 0.06, 0.05, wood);
    if (n % 3 === 0) box(x, y + 0.2, far, 0.07, 0.22, 0.07, paint);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
