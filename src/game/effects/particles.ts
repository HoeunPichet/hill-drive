import * as THREE from 'three';

function makePuffTexture(): THREE.DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const distance = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      const i = (y * size + x) * 4;
      data.fill(255, i, i + 3);
      data[i + 3] = Math.round(255 * Math.max(0, 1 - distance) ** 0.8);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export class ParticlePool {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly velocities: Float32Array;
  private readonly life: Float32Array;
  private readonly max: number;
  private cursor = 0;
  private color: THREE.Color;
  private readonly sprite = makePuffTexture();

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
      size: 0.62,
      map: this.sprite,
      transparent: true,
      opacity: 0.55,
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

  burst(x: number, y: number, count: number, spread = 1.4, z = 0): void {
    if (this.max === 0) return;
    for (let i = 0; i < count; i += 1) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const p = idx * 3;
      this.positions[p] = x + (Math.random() - 0.5) * 0.4;
      this.positions[p + 1] = y + 0.1;
      this.positions[p + 2] = z + (Math.random() - 0.5) * 0.5;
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
    this.sprite.dispose();
    this.points.removeFromParent();
  }
}
