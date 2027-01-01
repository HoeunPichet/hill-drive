import * as THREE from 'three';
import { VEHICLES, paintColor } from '../../shared/config';
import type { AccessoryId, PaintId, VehicleId, WheelStyleId } from '../../shared/types';
import { VehicleView } from './vehicleView';

export class GaragePreview {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  private view: VehicleView | null = null;
  private raf = 0;
  private running = false;
  private last = 0;
  private canvas: HTMLCanvasElement | null = null;
  private floor: THREE.Mesh | null = null;
  private workshop: THREE.Group | null = null;
  private dragging = false;
  private lastX = 0;
  private yaw = 0.55;
  private reducedMotion = false;
  private workshopEnabled = false;
  private resizeObserver: ResizeObserver | null = null;

  mount(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(0x101814);
    const hemi = new THREE.HemisphereLight(0xd7efff, 0x3d5240, 1.05);
    const sun = new THREE.DirectionalLight(0xfff1c9, 1.55);
    sun.position.set(-4.2, 8.4, 5.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    const fill = new THREE.DirectionalLight(0xe8b423, 0.28);
    fill.position.set(5.2, 2.6, -3.6);
    const rim = new THREE.DirectionalLight(0x9dcea8, 0.32);
    rim.position.set(0.4, 3.2, -5.4);
    this.floor = new THREE.Mesh(
      new THREE.CircleGeometry(3.8, 28),
      new THREE.MeshStandardMaterial({ color: 0x1a2820, roughness: 0.82, metalness: 0.08 }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -1.48;
    this.floor.receiveShadow = true;
    this.scene.add(hemi, sun, fill, rim, this.floor);
    this.camera.position.set(3.15, 1.42, 4.15);
    this.camera.lookAt(0, 0.22, 0);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerUp);
    window.addEventListener('resize', this.resize);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
  }

  setWorkshop(enabled: boolean): void {
    this.workshopEnabled = enabled;
    if (enabled && !this.workshop) {
      this.workshop = this.buildWorkshop();
      this.scene.add(this.workshop);
    }
    if (!enabled && this.workshop) {
      this.scene.remove(this.workshop);
    }
  }

  show(vehicleId: VehicleId, paint: PaintId, wheels: WheelStyleId, accessory: AccessoryId = 'none', trophies = 0): void {
    if (this.view) {
      this.scene.remove(this.view.group);
      this.view.dispose();
    }
    const tuning = { ...VEHICLES[vehicleId], color: paintColor(VEHICLES[vehicleId], paint) };
    this.view = new VehicleView(tuning, paint, wheels, 'high', { accessory, headlights: false });
    this.view.group.rotation.y = this.yaw;
    this.scene.add(this.view.group);
    this.setTrophyCount(trophies);
  }

  private buildWorkshop(): THREE.Group {
    const group = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x6a4630 });
    const steel = new THREE.MeshLambertMaterial({ color: 0x8d9096 });
    const rubber = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.55), wood);
    bench.position.set(-2.3, -1.15, -1.4);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), steel);
    const legR = legL.clone();
    legL.position.set(-2.9, -1.42, -1.4);
    legR.position.set(-1.7, -1.42, -1.4);
    const tireA = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 12), rubber);
    const tireB = tireA.clone();
    tireA.position.set(2.15, -1.18, -1.15);
    tireB.position.set(2.15, -0.82, -1.15);
    tireA.rotation.y = 0.4;
    tireB.rotation.y = 0.4;
    const tools = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.18), steel);
    tools.position.set(-2.3, -1.05, -1.4);
    group.add(bench, legL, legR, tireA, tireB, tools);
    return group;
  }

  private setTrophyCount(count: number): void {
    if (!this.workshop) return;
    const existing = this.workshop.getObjectByName('trophies');
    if (existing) this.workshop.remove(existing);
    if (count <= 0) return;
    const gold = new THREE.MeshLambertMaterial({ color: 0xe8b423 });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.22, 8), gold);
    cup.name = 'trophies';
    cup.position.set(2.2, -1.05, 1.15);
    this.workshop.add(cup);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  resize = (): void => {
    if (!this.renderer || !this.canvas) return;
    const width = this.canvas.clientWidth || 320;
    const height = this.canvas.clientHeight || 180;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  };

  dispose(): void {
    this.stop();
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this.onPointerDown);
      this.canvas.removeEventListener('pointermove', this.onPointerMove);
      this.canvas.removeEventListener('pointerup', this.onPointerUp);
      this.canvas.removeEventListener('pointerleave', this.onPointerUp);
    }
    window.removeEventListener('resize', this.resize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.view?.dispose();
    this.view = null;
    if (this.workshop) {
      this.workshop.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
      this.scene.remove(this.workshop);
      this.workshop = null;
    }
    if (this.floor) {
      this.floor.geometry.dispose();
      (this.floor.material as THREE.Material).dispose();
      this.floor = null;
    }
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.renderer = null;
  }

  private onPointerDown = (event: PointerEvent): void => {
    this.dragging = true;
    this.lastX = event.clientX;
    this.canvas?.setPointerCapture(event.pointerId);
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.dragging) return;
    this.yaw += (event.clientX - this.lastX) * 0.01;
    this.lastX = event.clientX;
  };

  private onPointerUp = (): void => {
    this.dragging = false;
  };

  private frame = (now: number): void => {
    if (!this.running || !this.renderer) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < 1000 / 30) return;
    this.last = now;
    if (this.view) {
      if (!this.dragging && !this.reducedMotion) this.yaw += 0.01;
      this.view.group.rotation.y = this.yaw;
    }
    this.renderer.render(this.scene, this.camera);
  };
}
