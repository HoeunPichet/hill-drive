import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WheelStyleId } from '../../shared/types';

export interface WheelMaterials {
  rubber: THREE.Material;
  rim: THREE.Material;
  disc: THREE.Material;
}

export interface SharedWheelGeometries {
  tire: THREE.BufferGeometry;
  rim: THREE.BufferGeometry;
  disc: THREE.BufferGeometry;
}

export interface WheelAssembly {
  mount: THREE.Group;
  spin: THREE.Group;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  const prepared = parts.map((part) => {
    const next = part.index ? part.toNonIndexed() : part;
    if (!next.getAttribute('normal')) next.computeVertexNormals();
    if (!next.getAttribute('uv')) {
      const count = next.getAttribute('position').count;
      next.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return next;
  });
  const merged = mergeGeometries(prepared, false);
  for (const part of parts) part.dispose();
  for (const part of prepared) {
    if (!parts.includes(part)) part.dispose();
  }
  return merged;
}

function tireGeometry(radius: number, width: number, radial: number): THREE.BufferGeometry {
  const half = width * 0.5;
  const inner = radius * 0.58;
  const points = [
    new THREE.Vector2(inner, -half),
    new THREE.Vector2(radius * 0.86, -half),
    new THREE.Vector2(radius * 0.98, -half * 0.62),
    new THREE.Vector2(radius, -half * 0.18),
    new THREE.Vector2(radius, half * 0.18),
    new THREE.Vector2(radius * 0.98, half * 0.62),
    new THREE.Vector2(radius * 0.86, half),
    new THREE.Vector2(inner, half),
  ];
  const lathe = new THREE.LatheGeometry(points, radial);
  lathe.rotateX(Math.PI / 2);
  return lathe;
}

function treadGeometry(radius: number, width: number, count: number, knobby: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const depth = knobby ? 0.042 : 0.022;
  const length = knobby ? 0.085 : 0.062;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const block = new THREE.BoxGeometry(length, depth, width * (knobby ? 0.76 : 0.58));
    block.translate(Math.cos(angle) * (radius + depth * 0.28), Math.sin(angle) * (radius + depth * 0.28), 0);
    block.rotateZ(angle);
    parts.push(block);
  }
  return mergeParts(parts) ?? new THREE.BoxGeometry(0.08, 0.03, width * 0.6);
}

function rimGeometry(radius: number, width: number, spokes: number): THREE.BufferGeometry {
  const rimR = radius * 0.56;
  const barrel = new THREE.CylinderGeometry(rimR, rimR, width * 0.7, spokes, 1, true);
  barrel.rotateX(Math.PI / 2);
  const lip = new THREE.TorusGeometry(rimR, 0.016, 5, spokes);
  const hub = new THREE.CylinderGeometry(radius * 0.15, radius * 0.15, width * 0.76, 8);
  hub.rotateX(Math.PI / 2);
  const parts: THREE.BufferGeometry[] = [barrel, lip, hub];
  for (let i = 0; i < spokes; i += 1) {
    const angle = (i / spokes) * Math.PI * 2;
    const spoke = new THREE.BoxGeometry(rimR * 0.9, 0.032, 0.026);
    spoke.translate(Math.cos(angle) * rimR * 0.4, Math.sin(angle) * rimR * 0.4, 0);
    spoke.rotateZ(angle);
    parts.push(spoke);
  }
  return mergeParts(parts) ?? barrel;
}

export function createSharedWheelGeometries(
  radius: number,
  width: number,
  style: WheelStyleId,
  detail: 'low' | 'high',
): SharedWheelGeometries {
  const radial = detail === 'low' ? 14 : 22;
  const treadCount = detail === 'low' ? 10 : style === 'knobby' || style === 'heavy' ? 16 : 14;
  const spokes = style === 'rally' ? 6 : 5;
  const tireGeo = tireGeometry(radius, width, radial);
  const treadGeo = treadGeometry(radius, width, treadCount, style === 'knobby' || style === 'heavy');
  const tire = mergeParts([tireGeo, treadGeo]) ?? tireGeo;
  const disc = new THREE.CylinderGeometry(radius * 0.32, radius * 0.32, 0.028, 10);
  disc.rotateX(Math.PI / 2);
  return { tire, rim: rimGeometry(radius, width, spokes), disc };
}

export function createWheelAssembly(
  geometries: SharedWheelGeometries,
  materials: WheelMaterials,
  showDisc: boolean,
  showRim = true,
): WheelAssembly {
  const mount = new THREE.Group();
  const spin = new THREE.Group();
  spin.add(new THREE.Mesh(geometries.tire, materials.rubber));
  if (showRim) spin.add(new THREE.Mesh(geometries.rim, materials.rim));
  if (showDisc) spin.add(new THREE.Mesh(geometries.disc, materials.disc));
  mount.add(spin);
  return { mount, spin };
}

export function restWheelPosition(
  tuning: { suspensionRest: number },
  layout: { wheelX: number; wheelZ: number; connectionY: number },
  index: number,
): { x: number; y: number; z: number } {
  if (layout.wheelZ === 0) {
    return {
      x: index === 0 ? layout.wheelX : -layout.wheelX,
      y: layout.connectionY - tuning.suspensionRest,
      z: 0,
    };
  }
  const side = index % 2 === 0 ? 1 : -1;
  const x = index < 2 ? layout.wheelX : -layout.wheelX;
  return { x, y: layout.connectionY - tuning.suspensionRest, z: side * layout.wheelZ };
}
