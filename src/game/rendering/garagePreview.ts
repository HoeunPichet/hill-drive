import * as THREE from 'three';
import { VEHICLES, paintColor } from '../../shared/config';
import type { PaintId, VehicleId, WheelStyleId } from '../../shared/types';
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
  private dragging = false;
  private lastX = 0;
  private yaw = 0.55;
  private reducedMotion = false;

  mount(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.background = new THREE.Color(0x101214);
    const hemi = new THREE.HemisphereLight(0xd7efff, 0x6a7a3a, 1.2);
    const sun = new THREE.DirectionalLight(0xfff1c9, 1.35);
    sun.position.set(-4, 8, 6);
    const fill = new THREE.DirectionalLight(0xb9d4ff, 0.35);
    fill.position.set(5, 3, -4);
    this.floor = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 24),
      new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.9, metalness: 0.04 }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -1.48;
    this.scene.add(hemi, sun, fill, this.floor);
    this.camera.position.set(-3.05, 1.45, 3.55);
    this.camera.lookAt(0, 0.18, 0);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerUp);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
  }

  show(vehicleId: VehicleId, paint: PaintId, wheels: WheelStyleId): void {
    if (this.view) {
      this.scene.remove(this.view.group);
      this.view.dispose();
    }
    const tuning = { ...VEHICLES[vehicleId], color: paintColor(VEHICLES[vehicleId], paint) };
    this.view = new VehicleView(tuning, paint, wheels, 'high');
    this.view.group.rotation.y = this.yaw;
    this.scene.add(this.view.group);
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
    this.view?.dispose();
    this.view = null;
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
