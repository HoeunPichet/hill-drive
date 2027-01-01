import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VehicleTuning } from '../../shared/types';
import { wheelLayout } from '../physics/vehicle';

export interface VehicleMaterials {
  paint: THREE.Material;
  dark: THREE.Material;
  glass: THREE.Material;
  light: THREE.Material;
  metal: THREE.Material;
}

function finish(geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  geo.computeVertexNormals();
  return geo;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  return finish(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
}

function chamferBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  chamfer = 0.045,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const c = Math.min(chamfer, hw * 0.35, hh * 0.35);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.lineTo(hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.lineTo(hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.lineTo(-hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -d * 0.5);
  return finish(geo, x, y, z, rx, ry, rz);
}

function cyl(
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  y: number,
  z: number,
  axis: 'x' | 'y' | 'z' = 'y',
  segs = 10,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  if (axis === 'z') geo.rotateX(Math.PI / 2);
  return finish(geo, x, y, z);
}

function sphere(r: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return finish(new THREE.SphereGeometry(r, 8, 6), x, y, z);
}

function arch(radius: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(radius, 0.028, 5, 10, Math.PI);
  return finish(geo, x, y, z);
}

function prepare(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const next = geo.index ? geo.toNonIndexed() : geo;
  if (next !== geo) geo.dispose();
  if (!next.getAttribute('normal')) next.computeVertexNormals();
  if (!next.getAttribute('uv')) {
    const count = next.getAttribute('position').count;
    next.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return next;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared = parts.map(prepare);
  const merged = mergeGeometries(prepared, false);
  for (const part of prepared) part.dispose();
  if (!merged) {
    console.warn('Vehicle geometry merge failed');
    return new THREE.BoxGeometry(0.2, 0.2, 0.2);
  }
  return merged;
}

function addMerged(group: THREE.Group, parts: THREE.BufferGeometry[], material: THREE.Material, shadows: boolean): THREE.BufferGeometry {
  const geo = merge(parts);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  group.add(mesh);
  return geo;
}

function addArches(tuning: VehicleTuning, paint: THREE.BufferGeometry[], dark: THREE.BufferGeometry[]): void {
  const layout = wheelLayout(tuning);
  const r = tuning.wheelRadius * 1.02;
  const y = layout.connectionY - tuning.suspensionRest;
  const sides = tuning.wheelCount === 2 ? [0] : [layout.wheelZ + 0.12, -(layout.wheelZ + 0.12)];
  for (const x of [layout.wheelX, -layout.wheelX]) {
    for (const z of sides) {
      paint.push(arch(r, x, y, z));
      dark.push(box(r * 1.15, 0.035, 0.04, x, y - r * 0.15, z));
    }
  }
}

function addLamps(hx: number, hz: number, y: number, lights: THREE.BufferGeometry[], dark: THREE.BufferGeometry[], round: boolean): void {
  if (round) {
    lights.push(sphere(0.07, hx + 0.02, y, hz * 0.62));
    lights.push(sphere(0.07, hx + 0.02, y, -hz * 0.62));
  } else {
    lights.push(chamferBox(0.07, 0.08, 0.14, hx + 0.02, y, hz * 0.62, 0.02));
    lights.push(chamferBox(0.07, 0.08, 0.14, hx + 0.02, y, -hz * 0.62, 0.02));
  }
  dark.push(box(0.05, 0.07, 0.1, -hx - 0.01, y, hz * 0.58));
  dark.push(box(0.05, 0.07, 0.1, -hx - 0.01, y, -hz * 0.58));
}

function addGrille(hx: number, y: number, dark: THREE.BufferGeometry[], slots = 5): void {
  dark.push(chamferBox(0.05, 0.16, 0.42, hx + 0.01, y, 0, 0.015));
  for (let i = 0; i < slots; i += 1) {
    const z = -0.16 + (i / Math.max(1, slots - 1)) * 0.32;
    dark.push(box(0.02, 0.12, 0.025, hx + 0.035, y, z));
  }
}

function colorize(geo: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const prepared = prepare(geo);
  const count = prepared.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  prepared.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return prepared;
}

export function buildVehicleBody(
  tuning: VehicleTuning,
  materials: VehicleMaterials,
  shadows: boolean,
  compact = false,
): { group: THREE.Group; geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const hx = tuning.halfExtents.x;
  const hy = tuning.halfExtents.y;
  const hz = tuning.halfExtents.z;
  const paint: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const lamp: THREE.BufferGeometry[] = [];
  const metal: THREE.BufferGeometry[] = [];

  dark.push(chamferBox(hx * 1.82, 0.1, hz * 1.5, 0, -hy + 0.02, 0, 0.03));
  metal.push(box(hx * 1.65, 0.045, 0.07, 0, -hy + 0.08, 0));

  if (tuning.archetype === 'jeep') {
    paint.push(chamferBox(hx * 1.68, 0.26, hz * 1.82, 0.02, 0.05, 0, 0.05));
    paint.push(chamferBox(0.82, 0.14, hz * 1.68, 0.56, 0.22, 0, 0.04, 0, 0, -0.14));
    paint.push(chamferBox(0.9, 0.5, hz * 1.58, -0.24, 0.46, 0, 0.05));
    paint.push(chamferBox(0.74, 0.07, hz * 1.66, -0.22, 0.74, 0, 0.03));
    glass.push(chamferBox(0.05, 0.3, hz * 1.28, 0.2, 0.48, 0, 0.015, 0, 0, -0.28));
    glass.push(box(0.62, 0.24, 0.035, -0.24, 0.5, hz * 0.76));
    glass.push(box(0.62, 0.24, 0.035, -0.24, 0.5, -hz * 0.76));
    dark.push(chamferBox(0.14, 0.1, hz * 1.88, hx + 0.02, -0.02, 0, 0.03));
    dark.push(chamferBox(0.12, 0.1, hz * 1.82, -hx - 0.01, -0.02, 0, 0.03));
    metal.push(cyl(0.15, 0.15, 0.08, -hx + 0.06, 0.28, hz + 0.03, 'z', 12));
    metal.push(cyl(0.05, 0.05, 0.05, -hx + 0.06, 0.28, hz + 0.08, 'z', 8));
    addGrille(hx, 0.14, dark, 7);
    addArches(tuning, paint, dark);
    addLamps(hx, hz, 0.18, lamp, dark, true);
  } else if (tuning.archetype === 'buggy') {
    paint.push(chamferBox(hx * 1.5, 0.14, hz * 1.28, 0.02, 0.0, 0, 0.04));
    paint.push(chamferBox(0.52, 0.1, hz * 1.12, 0.6, 0.1, 0, 0.03, 0, 0, -0.18));
    dark.push(cyl(0.028, 0.028, 0.58, 0.26, 0.36, hz * 0.68, 'y', 6));
    dark.push(cyl(0.028, 0.028, 0.58, 0.26, 0.36, -hz * 0.68, 'y', 6));
    dark.push(cyl(0.028, 0.028, 0.58, -0.4, 0.36, hz * 0.68, 'y', 6));
    dark.push(cyl(0.028, 0.028, 0.58, -0.4, 0.36, -hz * 0.68, 'y', 6));
    dark.push(cyl(0.026, 0.026, 0.7, -0.06, 0.64, hz * 0.68, 'x', 6));
    dark.push(cyl(0.026, 0.026, 0.7, -0.06, 0.64, -hz * 0.68, 'x', 6));
    dark.push(cyl(0.026, 0.026, hz * 1.4, 0.26, 0.64, 0, 'z', 6));
    dark.push(cyl(0.026, 0.026, hz * 1.4, -0.4, 0.64, 0, 'z', 6));
    dark.push(chamferBox(0.34, 0.2, hz * 0.82, -0.12, 0.2, 0, 0.03));
    glass.push(chamferBox(0.04, 0.2, hz * 1.0, 0.24, 0.32, 0, 0.012, 0, 0, -0.2));
    metal.push(box(0.72, 0.035, 0.035, 0.08, -0.08, hz * 0.82));
    metal.push(box(0.72, 0.035, 0.035, 0.08, -0.08, -hz * 0.82));
    addArches(tuning, paint, dark);
    addLamps(hx, hz, 0.12, lamp, dark, true);
  } else if (tuning.archetype === 'crawler') {
    paint.push(chamferBox(hx * 1.82, 0.28, hz * 1.86, 0, 0.05, 0, 0.05));
    paint.push(chamferBox(0.72, 0.16, hz * 1.72, 0.66, 0.24, 0, 0.04, 0, 0, -0.08));
    paint.push(chamferBox(0.76, 0.48, hz * 1.66, 0.16, 0.46, 0, 0.05));
    paint.push(chamferBox(0.92, 0.08, hz * 1.76, -0.64, 0.18, 0, 0.03));
    dark.push(box(0.88, 0.22, 0.05, -0.64, 0.32, hz * 0.86));
    dark.push(box(0.88, 0.22, 0.05, -0.64, 0.32, -hz * 0.86));
    dark.push(box(0.05, 0.22, hz * 1.68, -1.08, 0.32, 0));
    glass.push(chamferBox(0.05, 0.28, hz * 1.34, 0.52, 0.48, 0, 0.015, 0, 0, -0.18));
    glass.push(box(0.5, 0.24, 0.035, 0.14, 0.48, hz * 0.8));
    glass.push(box(0.5, 0.24, 0.035, 0.14, 0.48, -hz * 0.8));
    dark.push(chamferBox(0.16, 0.12, hz * 1.98, hx + 0.02, -0.02, 0, 0.03));
    addGrille(hx, 0.16, dark, 6);
    addArches(tuning, paint, dark);
    addLamps(hx, hz, 0.18, lamp, dark, false);
  } else if (tuning.archetype === 'rally') {
    paint.push(chamferBox(hx * 1.88, 0.2, hz * 1.92, 0, 0.03, 0, 0.05));
    paint.push(chamferBox(0.9, 0.1, hz * 1.82, 0.56, 0.14, 0, 0.035, 0, 0, -0.2));
    paint.push(chamferBox(1.02, 0.26, hz * 1.66, -0.1, 0.28, 0, 0.045));
    paint.push(chamferBox(0.68, 0.07, hz * 1.5, -0.14, 0.44, 0, 0.03));
    glass.push(chamferBox(0.05, 0.2, hz * 1.34, 0.36, 0.3, 0, 0.012, 0, 0, -0.42));
    glass.push(box(0.64, 0.16, 0.035, -0.1, 0.32, hz * 0.8));
    glass.push(box(0.64, 0.16, 0.035, -0.1, 0.32, -hz * 0.8));
    dark.push(chamferBox(0.24, 0.05, hz * 1.66, -hx + 0.06, 0.4, 0, 0.02));
    dark.push(box(0.04, 0.1, 0.04, -hx + 0.16, 0.34, hz * 0.55));
    dark.push(box(0.04, 0.1, 0.04, -hx + 0.16, 0.34, -hz * 0.55));
    dark.push(chamferBox(0.14, 0.08, hz * 2.02, hx + 0.01, -0.02, 0, 0.025));
    dark.push(chamferBox(0.1, 0.07, hz * 1.96, -hx, 0.0, 0, 0.02));
    addArches(tuning, paint, dark);
    addLamps(hx, hz, 0.12, lamp, dark, false);
  } else if (tuning.archetype === 'bike' || tuning.archetype === 'adventure-bike') {
    const adventure = tuning.archetype === 'adventure-bike';
    paint.push(chamferBox(hx * 1.22, adventure ? 0.2 : 0.16, hz * 1.7, 0.02, 0.1, 0, 0.04));
    paint.push(chamferBox(0.42, 0.22, hz * 1.42, 0.32, 0.24, 0, 0.035, 0, 0, -0.32));
    paint.push(chamferBox(adventure ? 0.62 : 0.48, adventure ? 0.16 : 0.12, hz * 1.28, -0.32, 0.22, 0, 0.03));
    paint.push(chamferBox(0.28, 0.06, 0.16, 0.58, 0.18, 0, 0.02, 0, 0, -0.18));
    paint.push(chamferBox(0.22, 0.05, 0.14, -0.62, 0.28, 0, 0.02));
    dark.push(cyl(0.024, 0.024, 0.62, 0.52, 0.36, 0.05, 'y', 10));
    dark.push(cyl(0.024, 0.024, 0.62, 0.52, 0.36, -0.05, 'y', 10));
    dark.push(box(0.54, 0.028, 0.06, 0.52, 0.68, 0));
    dark.push(cyl(0.018, 0.018, 0.1, 0.52, 0.68, 0.18, 'z', 8));
    dark.push(cyl(0.018, 0.018, 0.1, 0.52, 0.68, -0.18, 'z', 8));
    metal.push(cyl(0.02, 0.02, 0.82, 0.14, 0.2, 0, 'x', 8));
    metal.push(cyl(0.022, 0.022, 0.74, -0.28, 0.16, 0, 'x', 8));
    metal.push(cyl(0.042, 0.042, 0.28, 0.04, 0.02, 0.11, 'z', 12));
    metal.push(box(0.22, 0.08, 0.12, -0.12, 0.0, 0));
    metal.push(cyl(0.03, 0.036, 0.36, -0.44, 0.1, 0.09, 'x', 10));
    metal.push(box(0.18, 0.02, 0.04, -0.22, 0.08, 0.08));
    dark.push(box(0.08, 0.03, 0.12, 0.18, -0.02, 0.12));
    dark.push(box(0.08, 0.03, 0.12, 0.18, -0.02, -0.12));
    glass.push(chamferBox(0.04, adventure ? 0.22 : 0.16, hz * 1.12, 0.3, 0.38, 0, 0.012, 0, 0, -0.46));
    dark.push(chamferBox(0.22, 0.28, 0.22, -0.12, 0.46, 0, 0.04));
    dark.push(sphere(0.105, -0.05, 0.7, 0));
    paint.push(chamferBox(0.16, 0.22, 0.18, -0.12, 0.5, 0, 0.03));
    dark.push(box(0.07, 0.2, 0.07, 0.1, 0.5, 0.12));
    dark.push(box(0.07, 0.2, 0.07, 0.1, 0.5, -0.12));
    dark.push(box(0.06, 0.18, 0.07, -0.02, 0.28, 0.1));
    dark.push(box(0.06, 0.18, 0.07, -0.02, 0.28, -0.1));
    lamp.push(sphere(0.06, hx - 0.02, 0.26, 0));
    dark.push(box(0.05, 0.05, 0.08, -hx + 0.05, 0.24, 0));
    paint.push(chamferBox(0.14, 0.09, 0.12, hx - 0.06, 0.32, 0, 0.02));
    if (adventure) {
      metal.push(box(0.34, 0.06, 0.22, -0.58, 0.34, 0));
      dark.push(chamferBox(0.26, 0.2, 0.09, -0.58, 0.24, 0.18, 0.02));
      dark.push(chamferBox(0.26, 0.2, 0.09, -0.58, 0.24, -0.18, 0.02));
      glass.push(chamferBox(0.035, 0.18, hz * 0.96, 0.34, 0.5, 0, 0.012, 0, 0, -0.22));
      metal.push(cyl(0.012, 0.012, 0.28, 0.18, 0.42, 0.16, 'y', 6));
      metal.push(cyl(0.012, 0.012, 0.28, 0.18, 0.42, -0.16, 'y', 6));
    }
  } else if (tuning.archetype === 'modern') {
    paint.push(chamferBox(hx * 1.92, 0.16, hz * 1.98, 0.02, 0.02, 0, 0.05));
    paint.push(chamferBox(0.92, 0.09, hz * 1.86, 0.62, 0.12, 0, 0.03, 0, 0, -0.28));
    paint.push(chamferBox(0.96, 0.26, hz * 1.68, -0.16, 0.28, 0, 0.045));
    paint.push(chamferBox(0.58, 0.05, hz * 1.42, -0.28, 0.44, 0, 0.025));
    glass.push(chamferBox(0.045, 0.24, hz * 1.36, 0.34, 0.3, 0, 0.012, 0, 0, -0.5));
    glass.push(chamferBox(0.04, 0.18, hz * 1.22, -0.42, 0.32, 0, 0.012, 0, 0, 0.38));
    glass.push(box(0.62, 0.16, 0.028, -0.12, 0.32, hz * 0.84));
    glass.push(box(0.62, 0.16, 0.028, -0.12, 0.32, -hz * 0.84));
    dark.push(chamferBox(0.22, 0.035, hz * 1.62, -hx + 0.1, 0.4, 0, 0.02));
    dark.push(chamferBox(0.1, 0.07, hz * 2.06, hx + 0.02, -0.02, 0, 0.02));
    dark.push(box(hx * 1.5, 0.04, 0.05, 0, -0.02, hz * 0.92));
    dark.push(box(hx * 1.5, 0.04, 0.05, 0, -0.02, -hz * 0.92));
    dark.push(chamferBox(0.08, 0.06, 0.12, 0.18, 0.34, hz * 0.92, 0.015));
    dark.push(chamferBox(0.08, 0.06, 0.12, 0.18, 0.34, -hz * 0.92, 0.015));
    metal.push(cyl(0.03, 0.03, 0.08, -hx + 0.08, 0.06, 0.16, 'x', 8));
    metal.push(cyl(0.026, 0.026, 0.07, -hx + 0.08, 0.06, -0.16, 'x', 8));
    addGrille(hx, 0.1, dark, 5);
    addArches(tuning, paint, dark);
    addLamps(hx, hz, 0.11, lamp, dark, false);
  } else if (tuning.archetype === 'suv') {
    paint.push(chamferBox(hx * 1.78, 0.3, hz * 1.9, 0, 0.08, 0, 0.05));
    paint.push(chamferBox(0.7, 0.14, hz * 1.74, 0.64, 0.26, 0, 0.04, 0, 0, -0.1));
    paint.push(chamferBox(1.12, 0.52, hz * 1.7, -0.12, 0.5, 0, 0.05));
    paint.push(chamferBox(0.96, 0.07, hz * 1.76, -0.1, 0.78, 0, 0.03));
    glass.push(chamferBox(0.05, 0.3, hz * 1.36, 0.42, 0.52, 0, 0.015, 0, 0, -0.2));
    glass.push(box(0.72, 0.26, 0.035, -0.12, 0.54, hz * 0.82));
    glass.push(box(0.72, 0.26, 0.035, -0.12, 0.54, -hz * 0.82));
    dark.push(chamferBox(0.16, 0.12, hz * 2.02, hx + 0.02, 0.0, 0, 0.03));
    dark.push(box(hx * 1.4, 0.08, 0.06, 0, 0.02, hz * 0.96));
    dark.push(box(hx * 1.4, 0.08, 0.06, 0, 0.02, -hz * 0.96));
    metal.push(box(0.86, 0.035, 0.06, -0.08, 0.84, 0.28));
    metal.push(box(0.86, 0.035, 0.06, -0.08, 0.84, -0.28));
    metal.push(cyl(0.14, 0.14, 0.08, -hx + 0.04, 0.32, hz + 0.02, 'z', 12));
    addGrille(hx, 0.18, dark, 6);
    addArches(tuning, paint, dark);
    addLamps(hx, hz, 0.2, lamp, dark, false);
  } else if (tuning.archetype === 'pickup') {
    paint.push(chamferBox(hx * 1.7, 0.28, hz * 1.88, 0.08, 0.06, 0, 0.05));
    paint.push(chamferBox(0.68, 0.14, hz * 1.7, 0.72, 0.24, 0, 0.04, 0, 0, -0.08));
    paint.push(chamferBox(0.78, 0.46, hz * 1.64, 0.18, 0.44, 0, 0.05));
    dark.push(box(0.92, 0.22, 0.05, -0.7, 0.3, hz * 0.86));
    dark.push(box(0.92, 0.22, 0.05, -0.7, 0.3, -hz * 0.86));
    dark.push(box(0.05, 0.22, hz * 1.7, -1.16, 0.3, 0));
    glass.push(chamferBox(0.05, 0.26, hz * 1.3, 0.54, 0.46, 0, 0.015, 0, 0, -0.16));
    glass.push(box(0.48, 0.22, 0.035, 0.16, 0.46, hz * 0.8));
    glass.push(box(0.48, 0.22, 0.035, 0.16, 0.46, -hz * 0.8));
    metal.push(cyl(0.03, 0.03, 0.42, 0.58, -0.04, hz * 0.7, 'y', 6));
    metal.push(cyl(0.03, 0.03, 0.42, -0.58, -0.04, hz * 0.7, 'y', 6));
    metal.push(cyl(0.018, 0.018, 0.52, -0.18, 0.62, hz * 0.62, 'y', 6));
    metal.push(cyl(0.018, 0.018, 0.52, -0.18, 0.62, -hz * 0.62, 'y', 6));
    metal.push(cyl(0.016, 0.016, hz * 1.28, -0.18, 0.88, 0, 'z', 6));
    dark.push(box(0.7, 0.04, hz * 1.5, -0.68, 0.2, 0));
    addGrille(hx, 0.16, dark, 5);
    addArches(tuning, paint, dark);
    addLamps(hx, hz, 0.18, lamp, dark, true);
  } else if (tuning.archetype === 'electric') {
    paint.push(chamferBox(hx * 1.84, 0.26, hz * 1.92, 0, 0.06, 0, 0.05));
    paint.push(chamferBox(0.78, 0.12, hz * 1.78, 0.6, 0.2, 0, 0.035, 0, 0, -0.16));
    paint.push(chamferBox(1.04, 0.4, hz * 1.68, -0.1, 0.42, 0, 0.045));
    paint.push(chamferBox(0.86, 0.06, hz * 1.58, -0.1, 0.64, 0, 0.025));
    glass.push(chamferBox(0.05, 0.26, hz * 1.34, 0.4, 0.44, 0, 0.012, 0, 0, -0.28));
    glass.push(box(0.66, 0.22, 0.03, -0.1, 0.46, hz * 0.8));
    glass.push(box(0.66, 0.22, 0.03, -0.1, 0.46, -hz * 0.8));
    dark.push(chamferBox(0.1, 0.1, hz * 1.9, hx + 0.01, 0.02, 0, 0.02));
    dark.push(box(hx * 1.55, 0.05, 0.05, 0, -0.04, hz * 0.9));
    dark.push(box(hx * 1.55, 0.05, 0.05, 0, -0.04, -hz * 0.9));
    lamp.push(chamferBox(0.06, 0.04, hz * 1.2, hx + 0.03, 0.16, 0, 0.01));
    lamp.push(chamferBox(0.05, 0.03, hz * 1.1, -hx + 0.02, 0.18, 0, 0.01));
    metal.push(box(0.28, 0.05, 0.22, -0.08, -0.08, 0));
    metal.push(box(0.22, 0.04, 0.18, -hx + 0.12, 0.08, 0));
    addArches(tuning, paint, dark);
    addLamps(hx, hz, 0.16, lamp, dark, false);
  } else {
    paint.push(chamferBox(hx * 1.72, 0.32, hz * 1.86, 0, 0.18, 0, 0.055));
    paint.push(chamferBox(0.72, 0.14, hz * 1.66, 0.68, 0.34, 0, 0.04, 0, 0, -0.1));
    paint.push(chamferBox(0.98, 0.56, hz * 1.64, -0.1, 0.6, 0, 0.055));
    paint.push(chamferBox(0.82, 0.07, hz * 1.72, -0.08, 0.9, 0, 0.03));
    glass.push(chamferBox(0.05, 0.32, hz * 1.34, 0.38, 0.62, 0, 0.015, 0, 0, -0.16));
    glass.push(box(0.66, 0.28, 0.035, -0.1, 0.62, hz * 0.8));
    glass.push(box(0.66, 0.28, 0.035, -0.1, 0.62, -hz * 0.8));
    dark.push(chamferBox(0.2, 0.14, hz * 2.12, hx + 0.04, 0.06, 0, 0.03));
    dark.push(chamferBox(0.14, 0.12, hz * 2.02, -hx, 0.08, 0, 0.03));
    metal.push(cyl(0.03, 0.03, 0.46, 0.52, -0.06, hz * 0.68, 'y', 6));
    metal.push(cyl(0.03, 0.03, 0.46, 0.52, -0.06, -hz * 0.68, 'y', 6));
    metal.push(cyl(0.03, 0.03, 0.46, -0.52, -0.06, hz * 0.68, 'y', 6));
    metal.push(cyl(0.03, 0.03, 0.46, -0.52, -0.06, -hz * 0.68, 'y', 6));
    addGrille(hx, 0.26, dark, 6);
    addArches(tuning, paint, dark);
    addLamps(hx, hz, 0.28, lamp, dark, true);
  }

  if (compact) {
    const paintColor = (materials.paint as THREE.MeshStandardMaterial).color;
    const darkColor = (materials.dark as THREE.MeshStandardMaterial).color;
    const glassColor = (materials.glass as THREE.MeshStandardMaterial).color;
    const lampColor = (materials.light as THREE.MeshStandardMaterial).color;
    const metalColor = (materials.metal as THREE.MeshStandardMaterial).color;
    const parts = [
      ...paint.map((part) => colorize(part, paintColor)),
      ...dark.map((part) => colorize(part, darkColor)),
      ...glass.map((part) => colorize(part, glassColor)),
      ...lamp.map((part) => colorize(part, lampColor)),
      ...metal.map((part) => colorize(part, metalColor)),
    ];
    const geo = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(geo ?? new THREE.BoxGeometry(0.2, 0.2, 0.2), material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
    geometries.push(mesh.geometry);
    return { group, geometries, materials: [material] };
  }

  geometries.push(addMerged(group, paint, materials.paint, shadows));
  geometries.push(addMerged(group, dark, materials.dark, shadows));
  geometries.push(addMerged(group, glass, materials.glass, false));
  geometries.push(addMerged(group, lamp, materials.light, false));
  geometries.push(addMerged(group, metal, materials.metal, shadows));
  return { group, geometries, materials: [] };
}
