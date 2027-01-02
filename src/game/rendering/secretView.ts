import * as THREE from 'three';
import type { BiomeId } from '../../shared/types';
import type { SecretShape } from '../legends/secrets';
import { SIDE_HALF_WIDTH, type SideRoad } from '../terrain/sideRoad';

type Box = (w: number, h: number, d: number, x: number, y: number, z: number, color: THREE.Color) => THREE.BufferGeometry;

const STONE: Record<BiomeId, number> = { countryside: 0xa8a08c, desert: 0xd9b07c, snow: 0xc3d3de, jungle: 0x8a8a6c, volcanic: 0x6a5a5c };

/** A landmark built from boxes, one mesh and one draw call. It stands behind its road, so it never hides the vehicle. */
export function secretParts(shape: SecretShape, road: SideRoad, biome: BiomeId, box: Box): THREE.BufferGeometry[] {
  const stone = new THREE.Color(STONE[biome]);
  const shade = stone.clone().multiplyScalar(0.72);
  const wood = new THREE.Color(0x7a5a38);
  const rust = new THREE.Color(0xa4553a);
  const glow = new THREE.Color(0xffd36b);
  const z = -SIDE_HALF_WIDTH - (road.kind === 'ridge' ? 1.9 : 1.2);
  const parts: THREE.BufferGeometry[] = [];
  if (shape === 'tower') {
    parts.push(box(1.7, 1.2, 1.5, 0, 0.5, z, shade), box(1.35, 2.6, 1.2, 0, 2.3, z, stone), box(1.9, 0.25, 1.6, 0, 3.7, z, wood), box(1.1, 0.8, 1, 0, 4.2, z, stone), box(0.5, 0.45, 0.1, 0, 4.25, z + 0.52, glow), box(1.6, 0.3, 1.5, 0, 4.75, z, rust));
    parts.push(box(0.4, 0.75, 0.1, 0, 1.3, z + 0.62, wood));
  } else if (shape === 'arch') {
    for (const side of [-1, 1]) for (let i = 0; i < 5; i += 1) parts.push(box(0.8, 0.9, 0.9, side * (2.2 - i * i * 0.07), 0.4 + i * 0.85, z, i % 2 ? stone : shade));
    parts.push(box(1.3, 0.7, 0.9, -1.1, 4.4, z, shade), box(1.3, 0.75, 0.95, 0, 4.7, z, stone), box(1.3, 0.7, 0.9, 1.1, 4.4, z, shade), box(0.35, 0.35, 0.1, 0, 4.7, z + 0.5, glow));
  } else if (shape === 'wreck') {
    parts.push(box(3.6, 0.8, 1.5, 0, 0.75, z, rust), box(1.7, 0.75, 1.35, -0.3, 1.5, z, rust.clone().multiplyScalar(0.82)), box(1.4, 0.5, 0.06, -0.3, 1.5, z + 0.69, shade), box(0.7, 0.7, 0.3, -1.2, 0.35, z + 0.75, shade), box(0.7, 0.7, 0.3, 1.25, 0.3, z + 0.75, shade), box(0.3, 0.25, 0.08, 1.75, 0.95, z + 0.6, glow), box(0.5, 1.6, 0.4, -2.4, 0.7, z, wood));
  } else if (shape === 'stones') {
    for (let i = 0; i < 7; i += 1) parts.push(box(0.5 + (i % 3) * 0.14, 1.1 + ((i * 5) % 4) * 0.42, 0.5, -3 + i, 0.5 + ((i * 5) % 4) * 0.2, z - Math.abs(3 - i) * 0.12, i % 2 ? stone : shade));
    parts.push(box(0.6, 0.18, 0.6, 0, 0.1, z + 0.8, glow));
  } else {
    parts.push(box(1.9, 0.9, 1.5, 0, 0.4, z, shade), box(1.05, 1.9, 0.9, 0, 1.75, z, stone), box(0.7, 0.75, 0.7, 0, 3.05, z, stone), box(0.28, 1.2, 0.35, 0.7, 2.9, z, stone), box(0.28, 1.1, 0.35, -0.65, 1.7, z, shade), box(0.42, 0.1, 0.06, 0.05, 3.1, z + 0.36, glow));
  }
  return parts;
}
