import * as THREE from 'three';
import { damp } from '../../shared/math';

export class FollowCamera {
  readonly camera: THREE.PerspectiveCamera;
  private lookX = 0;
  private lookY = 6;
  private camX = -8;
  private camY = 9;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.1, 220);
    this.camera.position.set(-6, 8, 11.2);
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
    this.camera.position.set(this.camX, this.camY, 11.2);
    this.camera.lookAt(this.lookX, this.lookY, 0);
  }

  update(x: number, y: number, vx: number, dt: number): void {
    const lookAhead = 3.6 + Math.max(0, vx) * 0.16;
    this.lookX = damp(this.lookX, x + lookAhead, 4.8, dt);
    this.lookY = damp(this.lookY, y + 1.05, 4.0, dt);
    this.camX = damp(this.camX, x - 5.6, 4.4, dt);
    this.camY = damp(this.camY, y + 2.85, 3.6, dt);
    this.camera.position.set(this.camX, this.camY, 11.2);
    this.camera.lookAt(this.lookX, this.lookY, 0);
  }
}
