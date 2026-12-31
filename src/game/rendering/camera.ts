import * as THREE from 'three';
import { damp } from '../../shared/math';

export interface CameraFeel {
  shake: boolean;
  reducedMotion: boolean;
}

export class FollowCamera {
  readonly camera: THREE.PerspectiveCamera;
  private lookX = 0;
  private lookY = 6;
  private camX = -8;
  private camY = 9;
  private shake = 0;
  private feel: CameraFeel = { shake: true, reducedMotion: false };

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.1, 220);
    this.camera.position.set(-6, 8, 11.2);
  }

  setFeel(feel: CameraFeel): void {
    this.feel = feel;
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  snap(x: number, y: number): void {
    this.lookX = x + 4.5;
    this.lookY = y + 1.1;
    this.camX = x - 5.8;
    this.camY = y + 2.9;
    this.shake = 0;
    this.camera.position.set(this.camX, this.camY, 11.2);
    this.camera.lookAt(this.lookX, this.lookY, 0);
  }

  addLanding(impact: number): void {
    if (!this.feel.shake || this.feel.reducedMotion) return;
    this.shake = Math.min(0.28, this.shake + Math.min(0.22, impact * 0.018));
  }

  update(x: number, y: number, vx: number, dt: number): void {
    const lookScale = this.feel.reducedMotion ? 0.45 : 1;
    const lookAhead = (3.6 + Math.max(0, vx) * 0.22) * lookScale;
    const follow = this.feel.reducedMotion ? 7.2 : 4.6;
    this.lookX = damp(this.lookX, x + lookAhead, follow + 0.2, dt);
    this.lookY = damp(this.lookY, y + 1.05, follow - 0.4, dt);
    this.camX = damp(this.camX, x - 5.6, follow - 0.2, dt);
    this.camY = damp(this.camY, y + 2.85 + Math.min(0.7, Math.max(0, vx) * 0.03), follow - 0.8, dt);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const ox = this.shake * Math.sin(performance.now() * 0.04) * 0.35;
    const oy = this.shake * Math.cos(performance.now() * 0.05) * 0.28;
    this.camera.position.set(this.camX + ox, this.camY + oy, 11.2);
    this.camera.lookAt(this.lookX, this.lookY, 0);
  }
}
