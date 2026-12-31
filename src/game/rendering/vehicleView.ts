import * as THREE from 'three';
import { WHEEL_STYLES, paintColor } from '../../shared/config';
import type { PaintId, VehicleTuning, WheelStyleId } from '../../shared/types';
import type { VehicleHandles, VehiclePose } from '../physics/vehicle';
import { wheelVisual } from '../physics/vehicle';

export class VehicleView {
  readonly group = new THREE.Group();
  private readonly wheels: THREE.Mesh[] = [];
  private readonly body: THREE.Group;
  private readonly disposables: Array<THREE.BufferGeometry | THREE.Material> = [];

  constructor(tuning: VehicleTuning, paint: PaintId = 'stock', wheels: WheelStyleId = 'stock') {
    this.body = new THREE.Group();
    const paintMat = new THREE.MeshLambertMaterial({ color: paintColor(tuning, paint) });
    const dark = new THREE.MeshLambertMaterial({ color: tuning.accent });
    const glass = new THREE.MeshLambertMaterial({ color: 0x9fd4ea });
    const rubber = new THREE.MeshLambertMaterial({ color: 0x1b1b1b });
    const hub = new THREE.MeshLambertMaterial({ color: 0xd9d3c5 });
    this.disposables.push(paintMat, dark, glass, rubber, hub);

    const hx = tuning.halfExtents.x;
    const hy = tuning.halfExtents.y;
    const hz = tuning.halfExtents.z;
    const chassisGeo = new THREE.BoxGeometry(hx * 2, hy * 1.55, hz * 2);
    this.disposables.push(chassisGeo);
    const chassis = new THREE.Mesh(chassisGeo, paintMat);
    chassis.position.y = 0.04;
    this.body.add(chassis);

    if (tuning.archetype === 'jeep') {
      this.addBoxes(paintMat, dark, glass, [
        { geo: [0.95, 0.5, hz * 1.6], pos: [-0.18, 0.46, 0], mat: 'glass' },
        { geo: [0.72, 0.18, hz * 1.75], pos: [0.62, 0.28, 0], mat: 'paint' },
        { geo: [0.08, 0.42, hz * 1.7], pos: [-0.62, 0.48, 0], mat: 'dark' },
      ]);
    } else if (tuning.archetype === 'buggy') {
      this.addBoxes(paintMat, dark, glass, [
        { geo: [0.7, 0.08, hz * 1.7], pos: [-0.08, 0.52, 0], mat: 'dark' },
        { geo: [0.42, 0.28, hz * 1.2], pos: [-0.12, 0.28, 0], mat: 'dark' },
        { geo: [0.55, 0.12, hz * 1.5], pos: [0.7, 0.2, 0], mat: 'paint' },
      ]);
    } else if (tuning.archetype === 'rally') {
      this.addBoxes(paintMat, dark, glass, [
        { geo: [1.15, 0.28, hz * 1.7], pos: [-0.05, 0.38, 0], mat: 'glass' },
        { geo: [0.7, 0.12, hz * 1.85], pos: [0.62, 0.2, 0], mat: 'paint' },
        { geo: [0.22, 0.08, hz * 1.9], pos: [-0.95, 0.42, 0], mat: 'dark' },
        { geo: [0.18, 0.16, hz * 2.05], pos: [hx + 0.02, -0.02, 0], mat: 'dark' },
      ]);
    } else if (tuning.archetype === 'monster') {
      this.addBoxes(paintMat, dark, glass, [
        { geo: [1.05, 0.62, hz * 1.65], pos: [-0.08, 0.58, 0], mat: 'glass' },
        { geo: [1.35, 0.1, hz * 1.9], pos: [-0.02, 0.94, 0], mat: 'dark' },
        { geo: [0.24, 0.28, hz * 2.15], pos: [hx + 0.06, 0.02, 0], mat: 'dark' },
        { geo: [0.5, 0.18, hz * 1.4], pos: [0.7, 0.32, 0], mat: 'paint' },
      ]);
    } else {
      this.addBoxes(paintMat, dark, glass, [
        { geo: [1.15, 0.58, hz * 1.7], pos: [-0.05, 0.5, 0], mat: 'glass' },
        { geo: [1.3, 0.08, hz * 1.85], pos: [-0.02, 0.82, 0], mat: 'dark' },
        { geo: [0.2, 0.22, hz * 2.1], pos: [hx + 0.04, -0.02, 0], mat: 'dark' },
      ]);
    }

    this.group.add(this.body);

    const style = WHEEL_STYLES[wheels];
    const wheelGeo = new THREE.CylinderGeometry(tuning.wheelRadius, tuning.wheelRadius, style.width, 10);
    const hubGeo = new THREE.CylinderGeometry(tuning.wheelRadius * style.hub, tuning.wheelRadius * style.hub, style.width + 0.02, 8);
    this.disposables.push(wheelGeo, hubGeo);
    const axle = Math.min(0.86, hx * 0.74);
    const sideZ = Math.min(0.46, hz * 0.95);
    for (let i = 0; i < 4; i += 1) {
      const wheel = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, rubber);
      tire.rotation.x = Math.PI / 2;
      const cap = new THREE.Mesh(hubGeo, hub);
      cap.rotation.x = Math.PI / 2;
      wheel.add(tire, cap);
      const side = i % 2 === 0 ? 1 : -1;
      const x = i < 2 ? axle : -axle;
      wheel.position.set(x, -tuning.halfExtents.y - 0.12, side * sideZ);
      this.group.add(wheel);
      this.wheels.push(tire);
    }
  }

  sync(pose: VehiclePose, vehicle: VehicleHandles, alphaPose?: VehiclePose): void {
    const p = alphaPose ?? pose;
    this.group.position.set(p.x, p.y, p.z);
    this.group.quaternion.set(p.qx, p.qy, p.qz, p.qw);
    for (let i = 0; i < this.wheels.length; i += 1) {
      const visual = wheelVisual(vehicle, i);
      const wheel = this.wheels[i]?.parent;
      if (!wheel) continue;
      wheel.position.set(visual.x, visual.y, visual.z);
      this.wheels[i]!.rotation.z = visual.spin;
    }
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
    this.group.removeFromParent();
  }

  private addBoxes(
    paintMat: THREE.Material,
    dark: THREE.Material,
    glass: THREE.Material,
    parts: Array<{ geo: [number, number, number]; pos: [number, number, number]; mat: 'paint' | 'dark' | 'glass' }>,
  ): void {
    for (const part of parts) {
      const geo = new THREE.BoxGeometry(part.geo[0], part.geo[1], part.geo[2]);
      this.disposables.push(geo);
      const mesh = new THREE.Mesh(geo, part.mat === 'paint' ? paintMat : part.mat === 'dark' ? dark : glass);
      mesh.position.set(part.pos[0], part.pos[1], part.pos[2]);
      this.body.add(mesh);
    }
  }
}

export function interpolatePose(prev: VehiclePose, next: VehiclePose, alpha: number): VehiclePose {
  const t = alpha;
  let qx = prev.qx + (next.qx - prev.qx) * t;
  let qy = prev.qy + (next.qy - prev.qy) * t;
  let qz = prev.qz + (next.qz - prev.qz) * t;
  let qw = prev.qw + (next.qw - prev.qw) * t;
  const len = Math.hypot(qx, qy, qz, qw) || 1;
  qx /= len;
  qy /= len;
  qz /= len;
  qw /= len;
  return {
    x: prev.x + (next.x - prev.x) * t,
    y: prev.y + (next.y - prev.y) * t,
    z: prev.z + (next.z - prev.z) * t,
    qx,
    qy,
    qz,
    qw,
  };
}
