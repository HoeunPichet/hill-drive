import * as THREE from 'three';

export class ParticlePool {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly velocities: Float32Array;
  private readonly life: Float32Array;
  private readonly max: number;
  private cursor = 0;
  private color: THREE.Color;

  constructor(max: number, color: number) {
    this.max = Math.max(0, max);
    this.positions = new Float32Array(this.max * 3);
    this.velocities = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max);
    this.color = new THREE.Color(color);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const material = new THREE.PointsMaterial({
      color: this.color,
      size: 0.18,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.visible = this.max > 0;
  }

  get capacity(): number {
    return this.max;
  }

  setColor(color: number): void {
    this.color.setHex(color);
    (this.points.material as THREE.PointsMaterial).color.copy(this.color);
  }

  burst(x: number, y: number, count: number, spread = 1.4): void {
    if (this.max === 0) return;
    for (let i = 0; i < count; i += 1) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const p = idx * 3;
      this.positions[p] = x + (Math.random() - 0.5) * 0.4;
      this.positions[p + 1] = y + 0.1;
      this.positions[p + 2] = (Math.random() - 0.5) * 0.5;
      this.velocities[p] = (Math.random() - 0.5) * spread;
      this.velocities[p + 1] = 0.6 + Math.random() * 1.1;
      this.velocities[p + 2] = (Math.random() - 0.5) * 0.4;
      this.life[idx] = 0.35 + Math.random() * 0.25;
    }
  }

  update(dt: number): void {
    if (this.max === 0) return;
    for (let i = 0; i < this.max; i += 1) {
      if (this.life[i]! <= 0) {
        this.positions[i * 3 + 1] = -999;
        continue;
      }
      this.life[i] = this.life[i]! - dt;
      const p = i * 3;
      this.positions[p] = this.positions[p]! + this.velocities[p]! * dt;
      this.positions[p + 1] = this.positions[p + 1]! + this.velocities[p + 1]! * dt;
      this.positions[p + 2] = this.positions[p + 2]! + this.velocities[p + 2]! * dt;
      this.velocities[p + 1] = this.velocities[p + 1]! - 2.4 * dt;
    }
    const attr = this.points.geometry.getAttribute('position');
    attr.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
    this.points.removeFromParent();
  }
}
