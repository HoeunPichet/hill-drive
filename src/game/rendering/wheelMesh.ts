import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VehicleTuning, WheelStyleId } from '../../shared/types';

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

/** Tyre shape of a class of vehicle. Looks only: the physics wheel keeps its radius. */
export interface WheelLook {
  /** Share of the chosen wheel style's width. */
  width: number;
  /** Rim radius as a share of the tyre. Low sidewalls on cars, tall ones off-road. */
  rim: number;
  spokes: number;
  knobby: boolean;
}

const WHEEL_LOOKS: Record<VehicleTuning['archetype'], WheelLook> = {
  jeep: { width: 0.95, rim: 0.52, spokes: 5, knobby: true },
  buggy: { width: 1.1, rim: 0.46, spokes: 6, knobby: true },
  crawler: { width: 1.1, rim: 0.44, spokes: 8, knobby: true },
  rally: { width: 0.78, rim: 0.68, spokes: 8, knobby: false },
  monster: { width: 1.5, rim: 0.42, spokes: 6, knobby: true },
  bike: { width: 0.36, rim: 0.8, spokes: 18, knobby: true },
  'adventure-bike': { width: 0.44, rim: 0.76, spokes: 16, knobby: false },
  modern: { width: 0.86, rim: 0.74, spokes: 10, knobby: false },
  suv: { width: 0.92, rim: 0.62, spokes: 6, knobby: false },
  pickup: { width: 1.05, rim: 0.54, spokes: 6, knobby: true },
  electric: { width: 0.86, rim: 0.72, spokes: 4, knobby: false },
};

export function wheelLook(archetype: VehicleTuning['archetype']): WheelLook {
  return WHEEL_LOOKS[archetype];
}

function tireGeometry(radius: number, width: number, radial: number, rim: number): THREE.BufferGeometry {
  const half = width * 0.5;
  const inner = radius * (rim + 0.02);
  const points = [
    new THREE.Vector2(inner, -half),
    new THREE.Vector2(radius * Math.max(0.86, rim + 0.06), -half),
    new THREE.Vector2(radius * 0.98, -half * 0.62),
    new THREE.Vector2(radius, -half * 0.18),
    new THREE.Vector2(radius, half * 0.18),
    new THREE.Vector2(radius * 0.98, half * 0.62),
    new THREE.Vector2(radius * Math.max(0.86, rim + 0.06), half),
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
    const block = new THREE.BoxGeometry(depth, length, width * (knobby ? 0.76 : 0.58));
    block.translate(radius + depth * 0.28, 0, 0);
    block.rotateZ(angle);
    parts.push(block);
  }
  return mergeParts(parts) ?? new THREE.BoxGeometry(0.08, 0.03, width * 0.6);
}

function rimGeometry(radius: number, width: number, spokes: number, rim: number): THREE.BufferGeometry {
  const rimR = radius * rim;
  const wire = spokes > 12;
  const barrel = new THREE.CylinderGeometry(rimR, rimR, width * 0.7, 18, 1, true);
  barrel.rotateX(Math.PI / 2);
  const lip = new THREE.TorusGeometry(rimR, 0.016, 5, 18);
  const hub = new THREE.CylinderGeometry(radius * 0.15, radius * 0.15, Math.max(0.08, width * 0.76), 8);
  hub.rotateX(Math.PI / 2);
  const parts: THREE.BufferGeometry[] = [barrel, lip, hub];
  for (let i = 0; i < spokes; i += 1) {
    const angle = (i / spokes) * Math.PI * 2;
    const spoke = new THREE.BoxGeometry(rimR * 0.9, wire ? 0.008 : 0.3 * (rimR / spokes) * 2, wire ? 0.008 : width * 0.5);
    spoke.translate(rimR * 0.5, 0, 0);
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
  look: WheelLook,
): SharedWheelGeometries {
  const wide = width * look.width;
  const knobby = style === 'knobby' || style === 'heavy' || look.knobby;
  const radial = detail === 'low' ? 16 : 26;
  const treadCount = detail === 'low' ? 10 : style === 'knobby' || style === 'heavy' ? 16 : 14;
  const tireGeo = tireGeometry(radius, wide, radial, look.rim);
  const treadGeo = treadGeometry(radius, wide, treadCount + (knobby ? 4 : 0), knobby);
  const tire = mergeParts([tireGeo, treadGeo]) ?? tireGeo;
  const disc = new THREE.CylinderGeometry(radius * 0.32, radius * 0.32, 0.028, 10);
  disc.rotateX(Math.PI / 2);
  return { tire, rim: rimGeometry(radius, wide, look.spokes, look.rim), disc };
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
