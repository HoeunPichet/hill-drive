import * as THREE from 'three';

/** Share of the top speed at which the first streak shows. Below it the air is clear. */
const LINES_FROM = 0.62;
const SPAN = 46;

/**
 * Wisps of air that stand still in the world and stretch as the vehicle passes them. One draw call, and nothing at all
 * below cruising speed or with reduced motion.
 */
export class SpeedLines {
  readonly mesh: THREE.Mesh;
  private readonly positions: Float32Array;
  private readonly seeds: { x: number; y: number; z: number; size: number }[] = [];
  private readonly material: THREE.MeshBasicMaterial;
  private strength = 0;

  constructor(count: number, private readonly random: () => number = Math.random) {
    this.positions = new Float32Array(count * 12);
    const indices: number[] = [];
    for (let i = 0; i < count; i += 1) {
      this.seeds.push({ x: this.random() * SPAN, y: this.random(), z: this.random(), size: 0.6 + this.random() * 0.8 });
      const at = i * 4;
      indices.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setIndex(indices);
    this.material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** 0 at cruising speed and below, 1 at the top speed. Rush goes past the top speed and stays at 1. */
  static strengthFor(pace: number): number {
    return Math.min(1, Math.max(0, (pace - LINES_FROM) / (1 - LINES_FROM)));
  }

  update(x: number, groundY: number, speed: number, pace: number, dt: number, enabled: boolean): void {
    const want = enabled ? SpeedLines.strengthFor(pace) : 0;
    this.strength += (want - this.strength) * Math.min(1, dt * 3);
    this.mesh.visible = this.seeds.length > 0 && this.strength > 0.03;
    if (!this.mesh.visible) return;
    this.material.opacity = 0.34 * this.strength;
    const length = Math.min(4.2, Math.abs(speed) * 0.15) * this.strength;
    const left = x - SPAN * 0.42;
    for (let i = 0; i < this.seeds.length; i += 1) {
      const seed = this.seeds[i]!;
      const at = left + (((seed.x - left) % SPAN) + SPAN) % SPAN;
      const y = groundY + 0.9 + seed.y * seed.y * 5.5;
      // Behind the road and in front of it, never across the vehicle.
      const z = seed.z < 0.6 ? -3 - seed.z * 14 : 3.4 + (seed.z - 0.6) * 7;
      const half = 0.018 * seed.size;
      const p = i * 12;
      this.positions.set([at, y - half, z, at + length * seed.size, y - half, z, at, y + half, z, at + length * seed.size, y + half, z], p);
    }
    this.mesh.geometry.getAttribute('position').needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }
}
