import * as THREE from 'three';
import { VEHICLES, paintColor } from '../../shared/config';
import type { PaintId, VehicleId, WheelStyleId } from '../../shared/types';
import { VehicleView } from './vehicleView';

export class GaragePreview {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
  private view: VehicleView | null = null;
  private raf = 0;
  private running = false;
  private last = 0;
  private canvas: HTMLCanvasElement | null = null;

  mount(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    this.scene.background = new THREE.Color(0x1b2a1c);
    const hemi = new THREE.HemisphereLight(0xd7efff, 0x6a7a3a, 1.1);
    const sun = new THREE.DirectionalLight(0xfff1c9, 1.2);
    sun.position.set(-4, 8, 6);
    this.scene.add(hemi, sun);
    this.camera.position.set(-3.4, 1.8, 4.2);
    this.camera.lookAt(0, 0.4, 0);
    this.resize();
  }

  show(vehicleId: VehicleId, paint: PaintId, wheels: WheelStyleId): void {
    if (this.view) {
      this.scene.remove(this.view.group);
      this.view.dispose();
    }
    const tuning = { ...VEHICLES[vehicleId], color: paintColor(VEHICLES[vehicleId], paint) };
    this.view = new VehicleView(tuning, paint, wheels);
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

  resize(): void {
    if (!this.renderer || !this.canvas) return;
    const width = this.canvas.clientWidth || 320;
    const height = this.canvas.clientHeight || 180;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.stop();
    this.view?.dispose();
    this.view = null;
    this.renderer?.dispose();
    this.renderer = null;
  }

  private frame = (now: number): void => {
    if (!this.running || !this.renderer) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < 1000 / 30) return;
    this.last = now;
    if (this.view) this.view.group.rotation.y += 0.012;
    this.renderer.render(this.scene, this.camera);
  };
}
