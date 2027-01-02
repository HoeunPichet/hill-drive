import * as THREE from 'three';
import { WHEEL_STYLES, paintColor } from '../../shared/config';
import type { AccessoryId, PaintId, QualityPreset, VehicleTuning, WheelStyleId } from '../../shared/types';
import {
  readWheelVisuals,
  restWheelVisuals,
  wheelLayout,
  type VehicleHandles,
  type VehiclePose,
  type WheelVisual,
} from '../physics/vehicle';
import { buildVehicleBody } from './vehicleModels';
import { createSharedWheelGeometries, createWheelAssembly, restWheelPosition, wheelLook, type WheelAssembly } from './wheelMesh';

const UP = new THREE.Vector3(0, 1, 0);

export class VehicleView {
  readonly group = new THREE.Group();
  private readonly wheels: WheelAssembly[] = [];
  private readonly struts: THREE.Mesh[] = [];
  private readonly markers: THREE.Mesh[] = [];
  private readonly disposables: Array<THREE.BufferGeometry | THREE.Material> = [];
  private readonly debugGroup = new THREE.Group();
  private readonly tuning: VehicleTuning;
  private readonly connectionY: number;
  private readonly contactMat: THREE.MeshBasicMaterial;
  private readonly airMat: THREE.MeshBasicMaterial;
  private readonly wheelDummy = new THREE.Object3D();
  private wheelInstances: THREE.InstancedMesh | null = null;
  private rimInstances: THREE.InstancedMesh | null = null;
  private debug = false;
  private cargo: THREE.Mesh[] = [];
  private cargoCount: number | null = null;
  private cargoParts: Array<THREE.BufferGeometry | THREE.Material> = [];

  constructor(
    tuning: VehicleTuning,
    paint: PaintId = 'stock',
    wheels: WheelStyleId = 'stock',
    quality: QualityPreset = 'medium',
    extras: { accessory?: AccessoryId; headlights?: boolean; lamps?: boolean } = {},
  ) {
    this.tuning = tuning;
    const shadows = quality !== 'low';
    const paintMat = new THREE.MeshStandardMaterial({ color: paintColor(tuning, paint), roughness: 0.5, metalness: 0.1 });
    const dark = new THREE.MeshStandardMaterial({ color: tuning.accent, roughness: 0.72, metalness: 0.1 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x8ec8de, roughness: 0.16, metalness: 0.18 });
    const light = new THREE.MeshStandardMaterial({
      color: 0xfff1b0,
      roughness: 0.32,
      metalness: 0.04,
      emissive: 0x665522,
      emissiveIntensity: 0.4,
    });
    const metal = new THREE.MeshStandardMaterial({ color: 0x8d9096, roughness: 0.36, metalness: 0.64 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.94, metalness: 0.02 });
    const rimColor = wheels === 'rally' ? 0xd9dde3 : wheels === 'heavy' ? 0x6d7178 : 0xcfc6b4;
    const rim = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.3, metalness: 0.72 });
    const disc = new THREE.MeshStandardMaterial({ color: 0x4a4e55, roughness: 0.42, metalness: 0.55 });
    const strutMat = new THREE.MeshStandardMaterial({ color: 0x6a6e74, roughness: 0.4, metalness: 0.55 });
    this.disposables.push(paintMat, dark, glass, light, metal, rubber, rim, disc, strutMat);

    const built = buildVehicleBody(tuning, { paint: paintMat, dark, glass, light, metal }, shadows, quality === 'low');
    this.disposables.push(...built.geometries, ...built.materials);
    this.group.add(built.group);
    this.addAccessory(extras.accessory ?? 'none', paintMat, metal, dark);
    // Rivals only glow. Two real lights per racer would make every surface pay for eight of them at night.
    if (extras.headlights || extras.lamps) light.emissiveIntensity = 2.6;
    if (extras.headlights) this.addHeadlights();

    const style = WHEEL_STYLES[wheels];
    const layout = wheelLayout(tuning);
    this.connectionY = layout.connectionY;
    const wheelCount = tuning.wheelCount;
    const geometries = createSharedWheelGeometries(tuning.wheelRadius, style.width, wheels, quality === 'low' ? 'low' : 'high', wheelLook(tuning.archetype));
    this.disposables.push(geometries.tire, geometries.rim, geometries.disc);
    const strutGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 5);
    this.disposables.push(strutGeo);

    if (quality === 'low') {
      this.wheelInstances = new THREE.InstancedMesh(geometries.tire, rubber, wheelCount);
      this.wheelInstances.castShadow = false;
      this.wheelInstances.receiveShadow = false;
      this.group.add(this.wheelInstances);
      // Without rims the wheels are black rings, and every vehicle on low quality looked the same.
      this.rimInstances = new THREE.InstancedMesh(geometries.rim, rim, wheelCount);
      this.group.add(this.rimInstances);
    } else {
      for (let i = 0; i < wheelCount; i += 1) {
        const assembly = createWheelAssembly(geometries, { rubber, rim, disc }, true, true);
        const rest = restWheelPosition(tuning, layout, i);
        assembly.mount.position.set(rest.x, rest.y, rest.z);
        assembly.mount.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            node.castShadow = shadows;
            node.receiveShadow = shadows;
          }
        });
        this.group.add(assembly.mount);
        this.wheels.push(assembly);

        const strut = new THREE.Mesh(strutGeo, strutMat);
        strut.castShadow = shadows;
        this.group.add(strut);
        this.struts.push(strut);
      }
    }

    const markerGeo = new THREE.SphereGeometry(0.055, 6, 6);
    this.contactMat = new THREE.MeshBasicMaterial({ color: 0x66ff88 });
    this.airMat = new THREE.MeshBasicMaterial({ color: 0xff8866 });
    this.disposables.push(markerGeo, this.contactMat, this.airMat);
    for (let i = 0; i < wheelCount; i += 1) {
      const marker = new THREE.Mesh(markerGeo, this.contactMat);
      this.debugGroup.add(marker);
      this.markers.push(marker);
    }
    this.debugGroup.visible = false;
    this.group.add(this.debugGroup);
    this.syncRest();
  }

  private addAccessory(
    accessory: AccessoryId,
    paint: THREE.Material,
    metal: THREE.Material,
    dark: THREE.Material,
  ): void {
    if (accessory === 'none') return;
    if (accessory === 'rack') {
      const geo = new THREE.BoxGeometry(0.72, 0.06, 0.62);
      const mesh = new THREE.Mesh(geo, metal);
      mesh.position.set(-0.08, 0.62, 0);
      this.disposables.push(geo);
      this.group.add(mesh);
      return;
    }
    if (accessory === 'spare') {
      const geo = new THREE.TorusGeometry(0.16, 0.045, 6, 10);
      const mesh = new THREE.Mesh(geo, dark);
      mesh.rotation.y = Math.PI / 2;
      mesh.position.set(-0.92, 0.28, 0);
      this.disposables.push(geo);
      this.group.add(mesh);
      return;
    }
    if (accessory === 'totem') {
      const geo = new THREE.OctahedronGeometry(0.13, 0);
      const base = new THREE.CylinderGeometry(0.05, 0.09, 0.2, 6);
      const gold = new THREE.MeshStandardMaterial({ color: 0xf0c43a, roughness: 0.3, metalness: 0.5, emissive: 0x5a4208 });
      const gem = new THREE.Mesh(geo, gold);
      const foot = new THREE.Mesh(base, metal);
      gem.position.set(0.62, 0.56, 0);
      foot.position.set(0.62, 0.38, 0);
      this.disposables.push(geo, base, gold);
      this.group.add(gem, foot);
      return;
    }
    const geo = new THREE.BoxGeometry(0.04, 0.28, 0.42);
    const mesh = new THREE.Mesh(geo, paint);
    mesh.position.set(-0.78, 0.46, 0);
    this.disposables.push(geo);
    this.group.add(mesh);
  }

  private addHeadlights(): void {
    const left = new THREE.PointLight(0xfff1c0, 1.15, 16, 1.6);
    const right = left.clone();
    left.position.set(0.92, 0.22, 0.22);
    right.position.set(0.92, 0.22, -0.22);
    this.group.add(left, right);
  }

  /** Crates on the back, one for each that is still whole. Null for a run without a load. */
  setCargo(count: number | null): void {
    if (count === this.cargoCount) return;
    this.cargoCount = count;
    for (const mesh of this.cargo) this.group.remove(mesh);
    this.cargo = [];
    if (!count) return;
    if (this.cargoParts.length === 0) {
      this.cargoParts = [new THREE.BoxGeometry(0.34, 0.3, 0.36), new THREE.MeshLambertMaterial({ color: 0xc89a55 }), new THREE.BoxGeometry(0.36, 0.06, 0.38), new THREE.MeshLambertMaterial({ color: 0x5b3c1e })];
      this.disposables.push(...this.cargoParts);
    }
    const [box, wood, band, strap] = this.cargoParts as [THREE.BufferGeometry, THREE.Material, THREE.BufferGeometry, THREE.Material];
    const narrow = this.tuning.wheelCount === 2;
    const top = this.tuning.archetype === 'monster' ? 0.78 : narrow ? 0.66 : 0.6;
    for (let i = 0; i < count; i += 1) {
      const crate = new THREE.Mesh(box, wood);
      crate.add(new THREE.Mesh(band, strap));
      const column = narrow ? 0 : i % 2;
      const layer = narrow ? i : Math.floor(i / 2);
      crate.position.set(-0.72 + column * 0.37, top + layer * 0.31, 0);
      this.group.add(crate);
      this.cargo.push(crate);
    }
  }

  setDebug(enabled: boolean): void {
    this.debug = enabled;
    this.debugGroup.visible = enabled;
  }

  sync(pose: VehiclePose, vehicle: VehicleHandles | null, wheels?: WheelVisual[], lean = 0, turn = 0, roll = 0): void {
    this.group.position.set(pose.x, pose.y, pose.z);
    this.group.quaternion.set(pose.qx, pose.qy, pose.qz, pose.qw);
    if (turn !== 0) this.group.rotateOnWorldAxis(UP, turn);
    if (this.tuning.wheelCount === 2) this.group.rotateX(lean);
    if (roll !== 0) this.group.rotateX(roll);
    const visuals = wheels ?? (vehicle ? readWheelVisuals(vehicle) : restWheelVisuals(this.tuning));
    this.applyWheels(visuals);
  }

  dispose(): void {
    this.wheelInstances?.dispose();
    this.rimInstances?.dispose();
    for (const item of this.disposables) item.dispose();
    this.group.removeFromParent();
  }

  private syncRest(): void {
    this.applyWheels(restWheelVisuals(this.tuning));
  }

  private applyWheels(visuals: WheelVisual[]): void {
    if (this.wheelInstances) {
      for (let i = 0; i < this.tuning.wheelCount; i += 1) {
        const visual = visuals[i];
        if (!visual) continue;
        this.wheelDummy.position.set(visual.x, visual.y, visual.z);
        this.wheelDummy.rotation.set(0, 0, visual.spin);
        this.wheelDummy.updateMatrix();
        this.wheelInstances.setMatrixAt(i, this.wheelDummy.matrix);
        this.rimInstances?.setMatrixAt(i, this.wheelDummy.matrix);
        const marker = this.markers[i];
        if (marker) {
          marker.position.set(visual.x, visual.y - this.tuning.wheelRadius, visual.z);
          marker.material = visual.contact ? this.contactMat : this.airMat;
          marker.visible = this.debug;
        }
      }
      this.wheelInstances.instanceMatrix.needsUpdate = true;
      if (this.rimInstances) this.rimInstances.instanceMatrix.needsUpdate = true;
      return;
    }
    for (let i = 0; i < this.wheels.length; i += 1) {
      const visual = visuals[i];
      const wheel = this.wheels[i];
      if (!visual || !wheel) continue;
      wheel.mount.position.set(visual.x, visual.y, visual.z);
      wheel.spin.rotation.z = visual.spin;
      const strut = this.struts[i];
      if (strut) {
        const length = Math.max(0.08, this.connectionY - visual.y);
        strut.position.set(visual.x, visual.y + length * 0.5, visual.z);
        strut.scale.set(1, length, 1);
      }
      const marker = this.markers[i];
      if (marker) {
        marker.position.set(visual.x, visual.y - this.tuning.wheelRadius, visual.z);
        marker.material = visual.contact ? this.contactMat : this.airMat;
        marker.visible = this.debug;
      }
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
