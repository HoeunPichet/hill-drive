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
      const cabinGeo = new THREE.BoxGeometry(0.95, 0.5, hz * 1.6);
      const hoodGeo = new THREE.BoxGeometry(0.72, 0.18, hz * 1.75);
      const barGeo = new THREE.BoxGeometry(0.08, 0.42, hz * 1.7);
      this.disposables.push(cabinGeo, hoodGeo, barGeo);
      const cabin = new THREE.Mesh(cabinGeo, glass);
      cabin.position.set(-0.18, 0.46, 0);
      const hood = new THREE.Mesh(hoodGeo, paintMat);
      hood.position.set(0.62, 0.28, 0);
      const bar = new THREE.Mesh(barGeo, dark);
      bar.position.set(-0.62, 0.48, 0);
      this.body.add(cabin, hood, bar);
    } else if (tuning.archetype === 'buggy') {
      const cageGeo = new THREE.BoxGeometry(0.7, 0.08, hz * 1.7);
      const seatGeo = new THREE.BoxGeometry(0.42, 0.28, hz * 1.2);
      const noseGeo = new THREE.BoxGeometry(0.55, 0.12, hz * 1.5);
      this.disposables.push(cageGeo, seatGeo, noseGeo);
      const cage = new THREE.Mesh(cageGeo, dark);
      cage.position.set(-0.08, 0.52, 0);
      const seat = new THREE.Mesh(seatGeo, dark);
      seat.position.set(-0.12, 0.28, 0);
      const nose = new THREE.Mesh(noseGeo, paintMat);
      nose.position.set(0.7, 0.2, 0);
      this.body.add(cage, seat, nose);
    } else {
      const cabinGeo = new THREE.BoxGeometry(1.15, 0.58, hz * 1.7);
      const rackGeo = new THREE.BoxGeometry(1.3, 0.08, hz * 1.85);
      const bumperGeo = new THREE.BoxGeometry(0.2, 0.22, hz * 2.1);
      this.disposables.push(cabinGeo, rackGeo, bumperGeo);
      const cabin = new THREE.Mesh(cabinGeo, glass);
      cabin.position.set(-0.05, 0.5, 0);
      const rack = new THREE.Mesh(rackGeo, dark);
      rack.position.set(-0.02, 0.82, 0);
      const bumper = new THREE.Mesh(bumperGeo, dark);
      bumper.position.set(hx + 0.04, -0.02, 0);
      this.body.add(cabin, rack, bumper);
    }

    this.group.add(this.body);

    const style = WHEEL_STYLES[wheels];
    const wheelGeo = new THREE.CylinderGeometry(tuning.wheelRadius, tuning.wheelRadius, style.width, 10);
    const hubGeo = new THREE.CylinderGeometry(tuning.wheelRadius * style.hub, tuning.wheelRadius * style.hub, style.width + 0.02, 8);
    this.disposables.push(wheelGeo, hubGeo);
    for (let i = 0; i < 4; i += 1) {
      const wheel = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, rubber);
      tire.rotation.x = Math.PI / 2;
      const cap = new THREE.Mesh(hubGeo, hub);
      cap.rotation.x = Math.PI / 2;
      wheel.add(tire, cap);
      const side = i % 2 === 0 ? 1 : -1;
      const axle = i < 2 ? 0.78 : -0.78;
      wheel.position.set(axle, -tuning.halfExtents.y - 0.12, side * 0.4);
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
