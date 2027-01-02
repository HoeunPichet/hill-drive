import * as THREE from 'three';
import type { BiomeId } from '../../shared/types';
import type { AtmosphereLook } from './atmosphere';
import { hash2 } from '../terrain/rng';

const SKY_RADIUS = 190;
const RING_SEGMENTS = 120;
const STAR_COUNT = 160;
const CLOUD_COUNT = 9;

const RIDGE_COLOR: Record<BiomeId, number> = {
  countryside: 0x2c6a52,
  desert: 0xa8683a,
  snow: 0x6f8fae,
  jungle: 0x1c5a3c,
  volcanic: 0x3a2428,
};

/** Integer harmonics keep the silhouette continuous where the ring closes. */
export function ridgeHeight(angle: number, layer: number, biome: BiomeId): number {
  const salt = biome.length * 7 + layer * 13;
  let height = 0;
  for (const [harmonic, amount] of [[5, 0.42], [11, 0.27], [23, 0.16], [41, 0.09]] as const) {
    height += amount * Math.sin(angle * (harmonic + layer) + hash2(harmonic, salt) * Math.PI * 2);
  }
  const shape = 0.5 + height * 0.5;
  return biome === 'desert' ? Math.round(shape * 5) / 5 : shape;
}

class Ridge {
  readonly mesh: THREE.Mesh;
  private readonly material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: THREE.DoubleSide });

  constructor(
    private readonly radius: number,
    private readonly layer: number,
    private readonly scale: number,
  ) {
    const geometry = new THREE.BufferGeometry();
    const count = (RING_SEGMENTS + 1) * 2;
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const indices: number[] = [];
    for (let i = 0; i < RING_SEGMENTS; i += 1) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    geometry.setIndex(indices);
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -7 + layer;
  }

  paint(biome: BiomeId, fog: THREE.Color, strength: number, light = 1): void {
    const position = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const color = this.mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const peak = fog.clone().lerp(new THREE.Color(RIDGE_COLOR[biome]).multiplyScalar(light), strength);
    for (let i = 0; i <= RING_SEGMENTS; i += 1) {
      const angle = (i / RING_SEGMENTS) * Math.PI * 2;
      const x = Math.cos(angle) * this.radius;
      const z = Math.sin(angle) * this.radius;
      position.setXYZ(i * 2, x, -16, z);
      position.setXYZ(i * 2 + 1, x, 3 + ridgeHeight(angle, this.layer, biome) * this.scale, z);
      color.setXYZ(i * 2, fog.r, fog.g, fog.b);
      color.setXYZ(i * 2 + 1, peak.r, peak.g, peak.b);
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

/** Sky, sun or moon, stars, clouds, and two ridge lines. Everything stays centred on the camera, so it never runs out. */
export class Backdrop {
  readonly group = new THREE.Group();
  private readonly sky: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private readonly disc: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private readonly glow: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private readonly stars: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly clouds: THREE.InstancedMesh<THREE.IcosahedronGeometry, THREE.MeshBasicMaterial>;
  private readonly far = new Ridge(165, 0, 40);
  private readonly near = new Ridge(135, 1, 21);

  constructor() {
    const skyGeometry = new THREE.SphereGeometry(SKY_RADIUS, 24, 20);
    skyGeometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(skyGeometry.getAttribute('position').count * 3), 3));
    this.sky = new THREE.Mesh(
      skyGeometry,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.sky.renderOrder = -10;

    const flat = { fog: false, depthWrite: false, transparent: true } as const;
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(7, 28), new THREE.MeshBasicMaterial({ ...flat }));
    this.glow = new THREE.Mesh(
      new THREE.CircleGeometry(20, 28),
      new THREE.MeshBasicMaterial({ ...flat, opacity: 0.16, blending: THREE.AdditiveBlending }),
    );
    for (const mesh of [this.glow, this.disc]) {
      mesh.position.set(70, 62, -140);
      mesh.lookAt(0, 0, 0);
      mesh.renderOrder = -9;
    }

    const stars = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i += 1) {
      const angle = hash2(i, 401) * Math.PI * 2;
      const lift = 0.16 + hash2(i, 402) * 1.2;
      stars[i * 3] = Math.cos(angle) * Math.cos(lift) * 180;
      stars[i * 3 + 1] = Math.sin(lift) * 180;
      stars[i * 3 + 2] = Math.sin(angle) * Math.cos(lift) * 180;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(stars, 3));
    this.stars = new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({ color: 0xdfe8ff, size: 2, sizeAttenuation: false, fog: false, depthWrite: false }),
    );
    this.stars.renderOrder = -9;

    this.clouds = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial({ ...flat, opacity: 0.55 }),
      CLOUD_COUNT * 3,
    );
    this.clouds.renderOrder = -8;
    this.clouds.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < CLOUD_COUNT; i += 1) {
      const angle = (i / CLOUD_COUNT) * Math.PI * 2 + hash2(i, 411) * 0.4;
      const height = 40 + hash2(i, 412) * 34;
      for (let puff = 0; puff < 3; puff += 1) {
        const offset = angle + (puff - 1) * 0.055;
        const size = puff === 1 ? 1 : 0.62;
        dummy.position.set(Math.cos(offset) * 168, height - (puff === 1 ? 0 : 1.2), Math.sin(offset) * 168);
        dummy.scale.set(12 * size, 3.1 * size, 12 * size);
        dummy.updateMatrix();
        this.clouds.setMatrixAt(i * 3 + puff, dummy.matrix);
      }
    }
    this.group.add(this.sky, this.glow, this.disc, this.stars, this.clouds, this.far.mesh, this.near.mesh);
  }

  setLook(biome: BiomeId, look: AtmosphereLook): void {
    const fog = new THREE.Color(look.fog);
    const top = new THREE.Color(look.skyTop);
    const position = this.sky.geometry.getAttribute('position');
    const color = this.sky.geometry.getAttribute('color') as THREE.BufferAttribute;
    const mixed = new THREE.Color();
    for (let i = 0; i < position.count; i += 1) {
      const lift = THREE.MathUtils.clamp(position.getY(i) / SKY_RADIUS / 0.62, 0, 1);
      mixed.copy(fog).lerp(top, Math.pow(lift, 0.7));
      color.setXYZ(i, mixed.r, mixed.g, mixed.b);
    }
    color.needsUpdate = true;
    const night = look.timeOfDay === 'night';
    this.stars.visible = night;
    this.clouds.visible = !night && biome !== 'volcanic';
    this.clouds.material.color.copy(fog).lerp(new THREE.Color(0xffffff), 0.6);
    this.disc.material.color.setHex(night ? 0xe6edf8 : look.sunColor);
    this.disc.scale.setScalar(night ? 0.62 : 1);
    this.glow.material.color.setHex(look.sunColor);
    // The ridges take no scene light, so night has to darken them, or desert hills stay orange under the stars.
    const light = night ? 0.3 : 1;
    this.far.paint(biome, fog, night ? 0.22 : 0.34, light);
    this.near.paint(biome, fog, night ? 0.42 : 0.66, light);
  }

  /** Ridges turn slowly with travel. That reads as parallax without any geometry to stream. */
  follow(camera: THREE.Camera): void {
    this.group.position.copy(camera.position);
    this.far.mesh.rotation.y = camera.position.x / 1900;
    this.near.mesh.rotation.y = camera.position.x / 950;
    this.clouds.rotation.y = camera.position.x / 2600;
  }

  dispose(): void {
    for (const mesh of [this.sky, this.disc, this.glow, this.stars, this.clouds]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.clouds.dispose();
    this.far.dispose();
    this.near.dispose();
  }
}
