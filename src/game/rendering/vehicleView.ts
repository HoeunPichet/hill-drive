import * as THREE from 'three';
import type { VehicleTuning } from '../../shared/types';
import type { VehicleHandles, VehiclePose } from '../physics/vehicle';
import { wheelVisual } from '../physics/vehicle';

export class VehicleView {
  readonly group = new THREE.Group();
  private readonly wheels: THREE.Mesh[] = [];
  private readonly body: THREE.Group;
  private readonly disposables: Array<THREE.BufferGeometry | THREE.Material> = [];

  constructor(tuning: VehicleTuning) {
    this.body = new THREE.Group();
    const paint = new THREE.MeshLambertMaterial({ color: tuning.color });
    const dark = new THREE.MeshLambertMaterial({ color: tuning.accent });
    const glass = new THREE.MeshLambertMaterial({ color: 0x9fd4ea });
    const rubber = new THREE.MeshLambertMaterial({ color: 0x1b1b1b });
    const hub = new THREE.MeshLambertMaterial({ color: 0xd9d3c5 });
    this.disposables.push(paint, dark, glass, rubber, hub);

    const chassisGeo = new THREE.BoxGeometry(
      tuning.halfExtents.x * 2,
      tuning.halfExtents.y * 1.7,
      tuning.halfExtents.z * 2,
    );
    const cabinGeo = new THREE.BoxGeometry(0.92, 0.46, tuning.halfExtents.z * 1.55);
    const hoodGeo = new THREE.BoxGeometry(0.7, 0.16, tuning.halfExtents.z * 1.7);
    const bumperGeo = new THREE.BoxGeometry(0.16, 0.18, tuning.halfExtents.z * 2.05);
    this.disposables.push(chassisGeo, cabinGeo, hoodGeo, bumperGeo);

    const chassis = new THREE.Mesh(chassisGeo, paint);
    chassis.position.y = 0.06;
    const cabin = new THREE.Mesh(cabinGeo, glass);
    cabin.position.set(-0.12, 0.42, 0);
    const hood = new THREE.Mesh(hoodGeo, paint);
    hood.position.set(0.62, 0.28, 0);
    const bumper = new THREE.Mesh(bumperGeo, dark);
    bumper.position.set(tuning.halfExtents.x + 0.02, -0.02, 0);
    this.body.add(chassis, cabin, hood, bumper);
    this.group.add(this.body);

    const wheelGeo = new THREE.CylinderGeometry(tuning.wheelRadius, tuning.wheelRadius, 0.28, 10);
    const hubGeo = new THREE.CylinderGeometry(tuning.wheelRadius * 0.42, tuning.wheelRadius * 0.42, 0.3, 8);
    this.disposables.push(wheelGeo, hubGeo);
    for (let i = 0; i < 4; i += 1) {
      const wheel = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, rubber);
      tire.rotation.x = Math.PI / 2;
      const cap = new THREE.Mesh(hubGeo, hub);
      cap.rotation.x = Math.PI / 2;
      wheel.add(tire, cap);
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
