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

/** Not every body uses every material. An empty list has nothing to merge. */
function addMerged(group: THREE.Group, parts: THREE.BufferGeometry[], material: THREE.Material, shadows: boolean): THREE.BufferGeometry {
  if (parts.length === 0) return new THREE.BufferGeometry();
  const geo = merge(parts);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  group.add(mesh);
  return geo;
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

type Point3 = readonly [number, number, number];

/** A round bar between two points. */
function rod(from: Point3, to: Point3, radius: number, endRadius = radius): THREE.BufferGeometry {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const direction = b.clone().sub(a);
  const geo = new THREE.CylinderGeometry(endRadius, radius, direction.length(), 7);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
  const middle = a.add(b).multiplyScalar(0.5);
  geo.translate(middle.x, middle.y, middle.z);
  return geo;
}

function extrude(shape: THREE.Shape, width: number, bevel: number): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, width - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    curveSegments: 9,
    steps: 1,
  });
  geo.translate(0, 0, -Math.max(0.01, width - bevel * 2) * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** A body cut from its side profile, with a round opening over each axle it reaches. */
function hull(width: number, bottom: number, points: Array<[number, number]>, axleX: number, axleY: number, radius: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const front = points[0]!;
  const tail = points[points.length - 1]!;
  const drop = bottom - axleY;
  const reach = radius > Math.abs(drop) ? Math.sqrt(radius * radius - drop * drop) : 0;
  shape.moveTo(tail[0], bottom);
  for (const x of [-axleX, axleX]) {
    if (!reach || x - reach <= tail[0] + 0.02 || x + reach >= front[0] - 0.02) continue;
    shape.lineTo(x - reach, bottom);
    shape.absarc(x, axleY, radius, Math.atan2(drop, -reach), Math.atan2(drop, reach), true);
  }
  shape.lineTo(front[0], bottom);
  for (const [x, y] of points) shape.lineTo(x, y);
  shape.closePath();
  return extrude(shape, width, 0.025);
}

/** Side glass. It is a little wider than the cab, so one piece shows on both sides. */
function windows(width: number, points: Array<[number, number]>): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  points.forEach(([x, y], index) => (index ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  return extrude(shape, width, 0);
}

/** Front or rear glass that follows one edge of the side profile. */
function pane(width: number, a: [number, number], b: [number, number]): THREE.BufferGeometry {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return box(0.03, length * 0.78, width, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, 0, 0, Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2);
}

/** Four posts, two roof rails, and two cross bars. */
function cage(front: number, back: number, low: number, high: number, z: number, radius: number): THREE.BufferGeometry[] {
  const bars: THREE.BufferGeometry[] = [];
  for (const s of [z, -z]) {
    bars.push(rod([front, low, s], [front, high, s], radius), rod([back, low, s], [back, high, s], radius), rod([front, high, s], [back, high, s], radius));
  }
  bars.push(rod([front, high, z], [front, high, -z], radius), rod([back, high, z], [back, high, -z], radius));
  return bars;
}

/** Wheel arch covers: flat and square for trucks, round for cars. */
function flares(layout: { wheelX: number; wheelZ: number }, axleY: number, radius: number, width: number, square: boolean): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const shape = new THREE.Shape();
  if (square) {
    const half = radius * 0.82;
    const top = radius * 0.94;
    for (const [index, [x, y]] of [[half + 0.1, top - 0.14], [half, top], [-half, top], [-half - 0.1, top - 0.14], [-half - 0.07, top - 0.16], [-half + 0.01, top - 0.04], [half - 0.01, top - 0.04], [half + 0.07, top - 0.16]].entries()) {
      if (index) shape.lineTo(x!, y!);
      else shape.moveTo(x!, y!);
    }
    shape.closePath();
  } else {
    shape.absarc(0, 0, radius + 0.035, 0.28, Math.PI - 0.28, false);
    shape.absarc(0, 0, radius, Math.PI - 0.28, 0.28, true);
    shape.closePath();
  }
  for (const x of [layout.wheelX, -layout.wheelX]) {
    for (const s of [1, -1]) {
      const geo = extrude(shape, width, 0);
      geo.translate(x, axleY, s * (layout.wheelZ + 0.03));
      parts.push(geo);
    }
  }
  return parts;
}

/** Helmet, shoulders, and arms of a driver in an open cab. */
function driver(x: number, y: number, z: number, paint: THREE.BufferGeometry[], dark: THREE.BufferGeometry[], glass: THREE.BufferGeometry[]): void {
  dark.push(rod([x - 0.12, y - 0.06, z], [x - 0.08, y + 0.18, z], 0.12, 0.1));
  dark.push(rod([x - 0.08, y + 0.14, z + 0.12], [x + 0.18, y + 0.04, z + 0.08], 0.032), rod([x - 0.08, y + 0.14, z - 0.12], [x + 0.18, y + 0.04, z - 0.08], 0.032));
  paint.push(sphere(0.105, x - 0.05, y + 0.29, z));
  glass.push(chamferBox(0.06, 0.06, 0.14, x + 0.035, y + 0.3, z, 0.015));
}

interface PartLists {
  paint: THREE.BufferGeometry[];
  dark: THREE.BufferGeometry[];
  glass: THREE.BufferGeometry[];
  lamp: THREE.BufferGeometry[];
  metal: THREE.BufferGeometry[];
}

/**
 * Motorcycle and rider. Fork and swingarm end on the axles, so the frame matches the wheels the physics uses.
 * The trail bike rider stands in an attack crouch; the tourer sits upright behind a screen with boxes at the back.
 */
function motorcycle(adventure: boolean, axleX: number, axleY: number, wheelR: number, parts: PartLists): void {
  const { paint, dark, glass, lamp, metal } = parts;
  const barX = adventure ? 0.36 : 0.38;
  const barY = adventure ? 0.52 : 0.48;
  const headX = barX + 0.06;
  // Front end
  for (const z of [0.07, -0.07]) {
    metal.push(rod([axleX, axleY, z], [headX, 0.36, z], 0.026, 0.03));
    dark.push(rod([axleX - 0.06, axleY + 0.12, z], [headX, 0.38, z], 0.034));
  }
  dark.push(rod([barX, barY, 0.3], [barX, barY, -0.3], 0.018));
  dark.push(rod([barX, barY, 0.3], [barX, barY, 0.19], 0.028), rod([barX, barY, -0.3], [barX, barY, -0.19], 0.028));
  // Frame, engine, swingarm, and exhaust
  metal.push(rod([headX, 0.3, 0], [0.06, -0.24, 0], 0.034), rod([headX, 0.32, 0], [-0.24, 0.18, 0], 0.034), rod([-0.24, 0.18, 0], [-0.2, -0.22, 0], 0.03));
  dark.push(chamferBox(0.34, 0.24, 0.2, 0.0, -0.12, 0, 0.05), chamferBox(0.16, 0.22, 0.16, 0.08, 0.05, 0, 0.03, 0, 0, -0.25));
  metal.push(cyl(0.08, 0.08, 0.23, -0.04, -0.16, 0, 'z', 12));
  for (const z of [0.09, -0.09]) metal.push(rod([-0.18, -0.18, z], [-axleX, axleY, z], 0.03, 0.024));
  metal.push(rod([0.14, -0.06, 0.1], [0.04, -0.28, 0.12], 0.022), rod([0.04, -0.28, 0.12], [-0.34, -0.06, 0.13], 0.022));
  metal.push(rod([-0.3, -0.06, 0.14], [-0.74, 0.14, 0.15], 0.045, 0.055));
  // Bodywork
  const tank = adventure ? 0.3 : 0.22;
  paint.push(hull(tank, 0.14, [[0.38, 0.22], [0.28, adventure ? 0.42 : 0.37], [0.02, adventure ? 0.38 : 0.32], [-0.1, 0.24]], 9, 0, 0));
  paint.push(windows(tank + 0.05, [[0.5, 0.2], [0.26, 0.34], [0.12, 0.08], [0.2, -0.02]]));
  dark.push(hull(0.17, 0.2, [[0.02, 0.27], [-0.3, 0.3], [-0.7, 0.36], [-0.72, 0.31]], 9, 0, 0));
  paint.push(windows(0.16, [[-0.3, 0.22], [-0.44, 0.3], [-0.96, 0.44], [-0.62, 0.24]]));
  if (adventure) {
    paint.push(windows(0.16, [[axleX + 0.34, axleY + wheelR * 0.86], [axleX + 0.1, axleY + wheelR * 1.14], [axleX - 0.26, axleY + wheelR * 1.06], [axleX + 0.08, axleY + wheelR * 1.06]]));
    paint.push(hull(0.24, 0.3, [[0.62, 0.3], [0.56, 0.42], [0.4, 0.46]], 9, 0, 0));
    glass.push(chamferBox(0.03, 0.32, 0.26, 0.47, 0.58, 0, 0.01, 0, 0, 0.42));
    lamp.push(cyl(0.055, 0.055, 0.05, 0.62, 0.35, 0.065, 'x', 10), cyl(0.055, 0.055, 0.05, 0.62, 0.35, -0.065, 'x', 10));
    metal.push(chamferBox(0.36, 0.26, 0.14, -0.66, 0.16, 0.21, 0.03), chamferBox(0.36, 0.26, 0.14, -0.66, 0.16, -0.21, 0.03));
    dark.push(chamferBox(0.28, 0.2, 0.34, -0.74, 0.48, 0, 0.04));
  } else {
    // High beak and a tall number plate, the outline of a motocross bike.
    paint.push(windows(0.13, [[axleX + 0.3, 0.14], [axleX - 0.08, 0.26], [0.44, 0.28], [axleX - 0.04, 0.2]]));
    lamp.push(chamferBox(0.03, 0.2, 0.18, 0.53, 0.4, 0, 0.02, 0, 0, 0.3));
  }

  // Rider: hip, knee, peg, shoulder, elbow, and grip are joints, and the limbs run between them.
  const hip: Point3 = adventure ? [-0.22, 0.38, 0] : [-0.32, 0.5, 0];
  const chest: Point3 = adventure ? [-0.1, 0.82, 0] : [0.04, 0.84, 0];
  const pegX = adventure ? -0.02 : -0.12;
  dark.push(rod(hip, [(hip[0] + chest[0]) / 2, (hip[1] + chest[1]) / 2, 0], 0.11, 0.12));
  paint.push(rod([(hip[0] + chest[0]) / 2, (hip[1] + chest[1]) / 2, 0], chest, 0.125, 0.145));
  for (const s of [1, -1]) {
    const knee: Point3 = [adventure ? 0.16 : 0.12, adventure ? 0.2 : 0.22, s * 0.18];
    const foot: Point3 = [pegX, -0.2, s * 0.17];
    const shoulder: Point3 = [chest[0] + 0.01, chest[1] - 0.03, s * 0.17];
    const elbow: Point3 = [chest[0] + (adventure ? 0.16 : 0.1), chest[1] - 0.22, s * (adventure ? 0.27 : 0.34)];
    dark.push(rod([hip[0], hip[1], s * 0.08], knee, 0.085, 0.062), rod(knee, foot, 0.06, 0.05));
    dark.push(chamferBox(0.24, 0.08, 0.09, pegX + 0.05, -0.23, s * 0.17, 0.02));
    paint.push(rod(shoulder, elbow, 0.055, 0.045));
    dark.push(rod(elbow, [barX, barY, s * 0.24], 0.045, 0.036));
  }
  const headAt: Point3 = [chest[0] + (adventure ? 0.05 : 0.11), chest[1] + 0.22, 0];
  paint.push(sphere(0.125, headAt[0], headAt[1], 0));
  glass.push(chamferBox(0.07, 0.08, 0.17, headAt[0] + 0.095, headAt[1] + 0.005, 0, 0.02));
  paint.push(windows(0.14, [[headAt[0] + 0.24, headAt[1] + 0.11], [headAt[0] + 0.04, headAt[1] + 0.13], [headAt[0] + 0.05, headAt[1] + 0.08]]));
  dark.push(chamferBox(0.09, 0.07, 0.13, headAt[0] + 0.1, headAt[1] - 0.075, 0, 0.02));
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

  if (tuning.wheelCount !== 2) dark.push(chamferBox(hx * 1.5, 0.1, hz * 1.2, 0, -hy + 0.02, 0, 0.03));

  const layout = wheelLayout(tuning);
  // Halfway between a hanging and a loaded wheel, so the arches fit both in the workshop and on the road.
  const axleY = layout.connectionY - tuning.suspensionRest + (tuning.wheelCount === 2 ? 0 : 0.06);
  const wheelR = tuning.wheelRadius;
  /** Side profile with wheel cut-outs. Points run from the front bumper over the roof to the tail. */
  const side = (width: number, sill: number, points: Array<[number, number]>) =>
    hull(width, axleY + sill, points, layout.wheelX, axleY, wheelR * 1.1);

  if (tuning.archetype === 'jeep') {
    // Upright tub, folding windscreen, open cage, and a spare on the tail.
    paint.push(side(hz * 1.72, 0.16, [[1.06, -0.06], [1.04, 0.2], [0.34, 0.27], [0.3, 0.18], [-1.02, 0.18]]));
    paint.push(...flares(layout, axleY, wheelR * 1.16, 0.2, true));
    glass.push(chamferBox(0.035, 0.34, hz * 1.5, 0.27, 0.42, 0, 0.01, 0, 0, 0.16));
    dark.push(rod([0.3, 0.26, hz * 0.8], [0.22, 0.64, hz * 0.8], 0.024), rod([0.3, 0.26, -hz * 0.8], [0.22, 0.64, -hz * 0.8], 0.024));
    dark.push(...cage(0.22, -0.9, 0.18, 0.66, hz * 0.8, 0.026));
    dark.push(chamferBox(0.66, 0.035, hz * 1.62, -0.12, 0.69, 0, 0.012));
    dark.push(chamferBox(0.24, 0.34, 0.26, -0.3, 0.3, 0.17, 0.04), chamferBox(0.24, 0.34, 0.26, -0.3, 0.3, -0.17, 0.04));
    dark.push(cyl(0.3, 0.3, 0.17, -1.12, 0.2, 0, 'x', 16));
    metal.push(cyl(0.15, 0.15, 0.19, -1.13, 0.2, 0, 'x', 10));
    dark.push(chamferBox(0.12, 0.11, hz * 2.0, hx + 0.03, -0.1, 0, 0.03));
    addGrille(1.05, 0.08, metal, 7);
    addLamps(1.05, hz * 0.95, 0.1, lamp, dark, true);
  } else if (tuning.archetype === 'buggy') {
    // No panels to speak of: a low nose, a full cage, and the engine out in the open behind the seats.
    paint.push(hull(hz * 1.0, -0.17, [[1.12, -0.1], [0.72, 0.1], [0.2, 0.12], [-0.5, 0.04]], 9, 0, 0));
    dark.push(...cage(0.16, -0.46, 0.06, 0.62, hz * 0.72, 0.03));
    dark.push(rod([0.16, 0.62, hz * 0.72], [0.82, 0.06, hz * 0.42], 0.028), rod([0.16, 0.62, -hz * 0.72], [0.82, 0.06, -hz * 0.42], 0.028));
    dark.push(rod([-0.46, 0.62, hz * 0.72], [-1.06, 0.02, hz * 0.5], 0.028), rod([-0.46, 0.62, -hz * 0.72], [-1.06, 0.02, -hz * 0.5], 0.028));
    dark.push(chamferBox(0.2, 0.36, 0.5, -0.3, 0.18, 0, 0.04));
    paint.push(chamferBox(0.58, 0.035, hz * 1.5, -0.14, 0.67, 0, 0.012));
    metal.push(chamferBox(0.34, 0.26, 0.36, -0.76, 0.06, 0, 0.04));
    metal.push(cyl(0.04, 0.05, 0.42, -1.0, 0.22, 0.12, 'y', 8), cyl(0.04, 0.05, 0.42, -1.0, 0.22, -0.12, 'y', 8));
    for (const x of [layout.wheelX, -layout.wheelX]) {
      for (const z of [1, -1]) metal.push(rod([x * 0.62, -0.08, z * 0.16], [x, axleY + 0.06, z * layout.wheelZ], 0.026));
    }
    dark.push(rod([-1.0, 0.1, -hz * 0.6], [-1.2, 1.15, -hz * 0.6], 0.01));
    paint.push(box(0.22, 0.14, 0.012, -1.3, 1.08, -hz * 0.6));
    driver(0.0, 0.2, 0, paint, dark, glass);
    addLamps(0.98, hz * 0.8, 0.04, lamp, dark, true);
    lamp.push(box(0.05, 0.06, hz * 1.1, 0.2, 0.72, 0));
  } else if (tuning.archetype === 'crawler') {
    // Short cab pushed forward, flat tray, snorkel, winch, and rock sliders.
    paint.push(side(hz * 1.7, 0.24, [[1.12, -0.02], [1.1, 0.24], [0.66, 0.3], [0.44, 0.72], [-0.2, 0.74], [-0.24, 0.16], [-0.34, 0.1]]));
    glass.push(windows(hz * 1.73, [[0.6, 0.34], [0.43, 0.66], [-0.12, 0.67], [-0.14, 0.34]]));
    glass.push(pane(hz * 1.4, [0.68, 0.31], [0.46, 0.73]), pane(hz * 1.2, [-0.225, 0.7], [-0.265, 0.24]));
    paint.push(...flares(layout, axleY, wheelR * 1.14, 0.22, true));
    dark.push(box(0.84, 0.06, hz * 1.8, -0.72, 0.12, 0));
    dark.push(...cage(-0.3, -1.1, 0.14, 0.46, hz * 0.84, 0.024));
    dark.push(cyl(0.26, 0.26, 0.16, -0.72, 0.24, 0, 'y', 14));
    metal.push(box(1.0, 0.07, 0.07, 0, -0.24, hz * 0.98), box(1.0, 0.07, 0.07, 0, -0.24, -hz * 0.98));
    dark.push(rod([0.74, 0.28, hz * 0.84], [0.5, 0.84, hz * 0.84], 0.03), chamferBox(0.13, 0.1, 0.1, 0.52, 0.86, hz * 0.84, 0.02));
    dark.push(chamferBox(0.2, 0.14, hz * 1.9, hx + 0.04, -0.06, 0, 0.03));
    metal.push(cyl(0.07, 0.07, 0.34, hx + 0.12, 0.02, 0, 'z', 10));
    lamp.push(box(0.05, 0.07, hz * 1.3, 0.36, 0.8, 0));
    addGrille(1.11, 0.12, dark, 6);
    addLamps(1.11, hz, 0.14, lamp, dark, false);
  } else if (tuning.archetype === 'rally') {
    // Low three-box coupe with a tall rear wing and four lamps on the nose.
    paint.push(side(hz * 1.84, 0.04, [[1.16, -0.1], [1.12, 0.04], [0.42, 0.13], [0.1, 0.38], [-0.42, 0.39], [-0.74, 0.16], [-1.12, 0.14]]));
    glass.push(windows(hz * 1.87, [[0.33, 0.15], [0.09, 0.34], [-0.4, 0.35], [-0.6, 0.15]]));
    glass.push(pane(hz * 1.5, [0.44, 0.155], [0.12, 0.405]), pane(hz * 1.5, [-0.44, 0.415], [-0.76, 0.185]));
    paint.push(...flares(layout, axleY, wheelR * 1.12, 0.16, false));
    dark.push(chamferBox(0.26, 0.03, hz * 1.9, -1.04, 0.45, 0, 0.01), box(0.05, 0.3, 0.03, -1.0, 0.3, hz * 0.6), box(0.05, 0.3, 0.03, -1.0, 0.3, -hz * 0.6));
    paint.push(box(0.3, 0.14, 0.02, -1.04, 0.45, hz * 0.95), box(0.3, 0.14, 0.02, -1.04, 0.45, -hz * 0.95));
    dark.push(chamferBox(0.24, 0.045, hz * 0.8, -0.16, 0.42, 0, 0.015));
    dark.push(chamferBox(0.1, 0.08, hz * 1.9, hx + 0.04, -0.14, 0, 0.02));
    for (const z of [-0.27, -0.09, 0.09, 0.27]) lamp.push(cyl(0.07, 0.07, 0.06, 1.16, 0.1, z * (hz / 0.4), 'x', 12));
    dark.push(box(0.02, 0.18, 0.12, -layout.wheelX - 0.34, axleY + 0.14, hz * 0.84), box(0.02, 0.18, 0.12, -layout.wheelX - 0.34, axleY + 0.14, -hz * 0.84));
  } else if (tuning.archetype === 'bike' || tuning.archetype === 'adventure-bike') {
    motorcycle(tuning.archetype === 'adventure-bike', layout.wheelX, axleY, wheelR, { paint, dark, glass, lamp, metal });
  } else if (tuning.archetype === 'modern') {
    // Round-nosed hatchback: short tail, roof spoiler, wide arches, big intake.
    paint.push(side(hz * 1.86, 0.05, [[1.12, -0.12], [1.1, 0.06], [0.94, 0.14], [0.52, 0.2], [0.16, 0.46], [-0.1, 0.5], [-0.62, 0.48], [-0.94, 0.24], [-1.04, 0.16]]));
    glass.push(windows(hz * 1.89, [[0.42, 0.21], [0.14, 0.41], [-0.1, 0.45], [-0.58, 0.43], [-0.8, 0.23]]));
    glass.push(pane(hz * 1.5, [0.54, 0.225], [0.18, 0.485]), pane(hz * 1.5, [-0.64, 0.5], [-0.96, 0.26]));
    paint.push(...flares(layout, axleY, wheelR * 1.16, 0.22, false));
    paint.push(chamferBox(0.34, 0.035, hz * 1.5, -0.76, 0.52, 0, 0.012, 0, 0, -0.08));
    dark.push(chamferBox(0.05, 0.14, hz * 1.3, 1.1, -0.06, 0, 0.02));
    dark.push(box(hx * 1.3, 0.05, 0.05, 0, -0.18, hz * 0.95), box(hx * 1.3, 0.05, 0.05, 0, -0.18, -hz * 0.95));
    paint.push(chamferBox(0.09, 0.07, 0.1, 0.34, 0.26, hz * 0.98, 0.015), chamferBox(0.09, 0.07, 0.1, 0.34, 0.26, -hz * 0.98, 0.015));
    metal.push(cyl(0.04, 0.04, 0.08, -1.06, -0.1, 0.18, 'x', 10), cyl(0.04, 0.04, 0.08, -1.06, -0.1, -0.18, 'x', 10));
    lamp.push(chamferBox(0.12, 0.05, 0.16, 1.04, 0.09, hz * 0.66, 0.015), chamferBox(0.12, 0.05, 0.16, 1.04, 0.09, -hz * 0.66, 0.015));
  } else if (tuning.archetype === 'suv') {
    // Long two-box wagon with three side windows, a loaded rack, and a ladder.
    paint.push(side(hz * 1.78, 0.1, [[1.16, -0.02], [1.12, 0.24], [0.56, 0.31], [0.3, 0.7], [-1.02, 0.7], [-1.14, 0.3]]));
    for (const [from, to] of [[0.44, 0.02], [-0.04, -0.46], [-0.52, -0.96]] as const) {
      const lean = from > 0.2 ? 0.18 : 0;
      glass.push(windows(hz * 1.81, [[from, 0.34], [from - lean, 0.63], [to, 0.63], [to, 0.34]]));
    }
    glass.push(pane(hz * 1.5, [0.58, 0.32], [0.32, 0.71]), pane(hz * 1.4, [-1.045, 0.7], [-1.165, 0.3]));
    paint.push(...flares(layout, axleY, wheelR * 1.14, 0.18, false));
    dark.push(chamferBox(1.24, 0.03, hz * 1.5, -0.38, 0.77, 0, 0.01));
    metal.push(box(1.28, 0.03, 0.03, -0.38, 0.84, hz * 0.76), box(1.28, 0.03, 0.03, -0.38, 0.84, -hz * 0.76));
    dark.push(chamferBox(0.48, 0.18, 0.5, -0.66, 0.88, 0, 0.04));
    paint.push(chamferBox(0.3, 0.13, 0.38, -0.12, 0.855, 0, 0.03));
    dark.push(chamferBox(0.14, 0.14, hz * 1.96, hx + 0.04, -0.08, 0, 0.03));
    dark.push(box(hx * 1.2, 0.05, 0.1, 0, -0.22, hz * 0.96), box(hx * 1.2, 0.05, 0.1, 0, -0.22, -hz * 0.96));
    addGrille(1.13, 0.12, dark, 6);
    addLamps(1.13, hz, 0.16, lamp, dark, false);
  } else if (tuning.archetype === 'pickup') {
    // Long bonnet, set-back cab, open bed with a sports bar.
    paint.push(side(hz * 1.78, 0.14, [[1.28, -0.02], [1.24, 0.22], [0.5, 0.29], [0.26, 0.62], [-0.3, 0.64], [-0.38, 0.28], [-1.24, 0.28]]));
    glass.push(windows(hz * 1.81, [[0.4, 0.31], [0.24, 0.57], [-0.24, 0.585], [-0.28, 0.31]]));
    glass.push(pane(hz * 1.45, [0.52, 0.3], [0.28, 0.63]), pane(hz * 1.3, [-0.325, 0.63], [-0.405, 0.3]));
    dark.push(box(0.82, 0.02, hz * 1.5, -0.8, 0.291, 0));
    paint.push(...flares(layout, axleY, wheelR * 1.14, 0.2, true));
    dark.push(rod([-0.5, 0.28, hz * 0.76], [-0.5, 0.74, hz * 0.7], 0.034), rod([-0.5, 0.28, -hz * 0.76], [-0.5, 0.74, -hz * 0.7], 0.034), rod([-0.5, 0.74, hz * 0.7], [-0.5, 0.74, -hz * 0.7], 0.034));
    dark.push(rod([-0.5, 0.72, hz * 0.7], [-1.0, 0.3, hz * 0.76], 0.028), rod([-0.5, 0.72, -hz * 0.7], [-1.0, 0.3, -hz * 0.76], 0.028));
    for (const z of [-0.2, 0, 0.2]) lamp.push(cyl(0.06, 0.06, 0.05, -0.46, 0.82, z, 'x', 10));
    dark.push(chamferBox(0.3, 0.05, hz * 0.7, 0.86, 0.28, 0, 0.02));
    dark.push(chamferBox(0.14, 0.15, hz * 1.94, hx + 0.03, -0.1, 0, 0.03));
    addGrille(1.25, 0.08, dark, 5);
    addLamps(1.25, hz, 0.14, lamp, dark, false);
  } else if (tuning.archetype === 'electric') {
    // One smooth arc from nose to tail. No grille, a full-width light bar at both ends.
    paint.push(side(hz * 1.84, 0.05, [[1.16, -0.06], [1.12, 0.14], [0.86, 0.26], [0.34, 0.56], [-0.14, 0.64], [-0.66, 0.56], [-1.06, 0.3], [-1.14, 0.1]]));
    glass.push(windows(hz * 1.87, [[0.74, 0.27], [0.32, 0.51], [-0.14, 0.585], [-0.62, 0.51], [-0.9, 0.3]]));
    dark.push(box(hx * 1.24, 0.1, 0.06, 0, -0.18, hz * 0.94), box(hx * 1.24, 0.1, 0.06, 0, -0.18, -hz * 0.94));
    glass.push(pane(hz * 1.5, [0.88, 0.28], [0.36, 0.585]), pane(hz * 1.5, [-0.68, 0.585], [-1.08, 0.32]));
    paint.push(...flares(layout, axleY, wheelR * 1.1, 0.14, false));
    lamp.push(chamferBox(0.05, 0.035, hz * 1.7, 1.12, 0.16, 0, 0.01), chamferBox(0.05, 0.035, hz * 1.7, -1.13, 0.16, 0, 0.01));
    lamp.push(box(0.6, 0.014, 0.012, 0, -0.1, hz * 0.975), box(0.6, 0.014, 0.012, 0, -0.1, -hz * 0.975));
  } else {
    // Small classic truck body carried high over the axles by visible links and shocks.
    paint.push(hull(hz * 1.6, 0.16, [[1.16, 0.26], [1.12, 0.5], [0.52, 0.56], [0.32, 0.92], [-0.28, 0.94], [-0.34, 0.54], [-1.14, 0.52]], 9, 0, 0));
    glass.push(windows(hz * 1.63, [[0.45, 0.58], [0.3, 0.86], [-0.22, 0.88], [-0.24, 0.58]]));
    metal.push(chamferBox(1.7, 0.08, hz * 0.9, 0, 0.08, 0, 0.02));
    for (const x of [layout.wheelX, -layout.wheelX]) {
      metal.push(cyl(0.06, 0.06, layout.wheelZ * 2, x, axleY, 0, 'z', 8));
      for (const z of [1, -1]) {
        metal.push(rod([x * 0.2, 0.06, z * 0.24], [x, axleY, z * 0.3], 0.035));
        lamp.push(rod([x * 0.8, 0.14, z * 0.34], [x * 0.96, axleY + 0.06, z * 0.34], 0.04));
      }
    }
    metal.push(cyl(0.045, 0.045, 0.56, -0.42, 0.86, hz * 0.62, 'y', 10), cyl(0.045, 0.045, 0.56, -0.42, 0.86, -hz * 0.62, 'y', 10));
    dark.push(box(0.74, 0.02, hz * 1.34, -0.74, 0.56, 0));
    metal.push(chamferBox(0.28, 0.16, 0.26, 0.82, 0.62, 0, 0.03));
    dark.push(chamferBox(0.1, 0.14, hz * 1.8, hx + 0.0, 0.24, 0, 0.03));
    for (const z of [-0.26, -0.09, 0.09, 0.26]) lamp.push(cyl(0.06, 0.06, 0.05, 0.2, 0.99, z, 'x', 10));
    addGrille(1.14, 0.38, metal, 6);
    addLamps(1.13, hz * 0.9, 0.4, lamp, dark, true);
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
