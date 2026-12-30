import * as THREE from 'three';
import { CHUNK_SEGMENTS_X, CHUNK_SEGMENTS_Z, QUALITY } from '../../shared/config';
import type { QualityPreset } from '../../shared/types';
import type { Pickup } from '../gameplay/pickups';
import { buildChunkMesh } from '../terrain/mesh';
import { hash2 } from '../terrain/rng';
import { heightAt } from '../terrain/height';
import { resolvePixelRatio } from './quality';

interface ChunkView {
  index: number;
  mesh: THREE.Mesh;
  extras: THREE.Group;
}

export class WorldView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly sun: THREE.DirectionalLight;
  private readonly chunks = new Map<number, ChunkView>();
  private readonly pickupMeshes = new Map<string, THREE.Object3D>();
  private readonly terrainMat: THREE.MeshLambertMaterial;
  private readonly dirtMat: THREE.MeshLambertMaterial;
  private readonly coinGeo: THREE.CylinderGeometry;
  private readonly coinMat: THREE.MeshLambertMaterial;
  private readonly fuelGeo: THREE.BoxGeometry;
  private readonly fuelMat: THREE.MeshLambertMaterial;
  private readonly trunkGeo: THREE.CylinderGeometry;
  private readonly leafGeo: THREE.ConeGeometry;
  private readonly trunkMat: THREE.MeshLambertMaterial;
  private readonly leafMat: THREE.MeshLambertMaterial;
  private quality: QualityPreset;
  private sky: THREE.Mesh;

  constructor(canvas: HTMLCanvasElement, quality: QualityPreset) {
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality !== 'low',
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(resolvePixelRatio(quality));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = QUALITY[quality].shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene.background = new THREE.Color(0x8ec8e6);
    this.scene.fog = new THREE.Fog(0x8ec8e6, 28, QUALITY[quality].fogFar);

    const hemi = new THREE.HemisphereLight(0xd7efff, 0x6a7a3a, 1.05);
    this.scene.add(hemi);
    this.sun = new THREE.DirectionalLight(0xfff1c9, 1.35);
    this.sun.position.set(-18, 28, 16);
    this.sun.castShadow = QUALITY[quality].shadows;
    if (this.sun.castShadow) {
      this.sun.shadow.mapSize.set(1024, 1024);
      this.sun.shadow.camera.near = 2;
      this.sun.shadow.camera.far = 80;
      this.sun.shadow.camera.left = -24;
      this.sun.shadow.camera.right = 24;
      this.sun.shadow.camera.top = 24;
      this.sun.shadow.camera.bottom = -24;
    }
    this.scene.add(this.sun);

    this.terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.dirtMat = new THREE.MeshLambertMaterial({ color: 0x7a4e2c });
    this.coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12);
    this.coinMat = new THREE.MeshLambertMaterial({ color: 0xf0c43a });
    this.fuelGeo = new THREE.BoxGeometry(0.42, 0.55, 0.28);
    this.fuelMat = new THREE.MeshLambertMaterial({ color: 0xd6452f });
    this.trunkGeo = new THREE.CylinderGeometry(0.12, 0.16, 1.1, 5);
    this.leafGeo = new THREE.ConeGeometry(0.7, 1.5, 6);
    this.trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
    this.leafMat = new THREE.MeshLambertMaterial({ color: 0x2f7a3c });

    const skyGeo = new THREE.SphereGeometry(160, 12, 8);
    const skyMat = new THREE.MeshBasicMaterial({ color: 0x8ec8e6, side: THREE.BackSide });
    this.sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.sky);
  }

  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(resolvePixelRatio(this.quality));
    this.renderer.setSize(width, height, false);
  }

  setQuality(quality: QualityPreset): void {
    this.quality = quality;
    this.renderer.setPixelRatio(resolvePixelRatio(quality));
    this.renderer.shadowMap.enabled = QUALITY[quality].shadows;
    this.sun.castShadow = QUALITY[quality].shadows;
    this.scene.fog = new THREE.Fog(0x8ec8e6, 28, QUALITY[quality].fogFar);
  }

  syncChunks(active: number[], seed: number): void {
    const keep = new Set(active);
    for (const [index, chunk] of this.chunks) {
      if (!keep.has(index)) {
        this.scene.remove(chunk.mesh);
        this.scene.remove(chunk.extras);
        chunk.mesh.geometry.dispose();
        chunk.extras.traverse((obj) => {
          if (obj instanceof THREE.InstancedMesh) obj.dispose();
          if (obj instanceof THREE.Mesh && obj.geometry !== this.trunkGeo && obj.geometry !== this.leafGeo) {
            obj.geometry.dispose();
          }
        });
        this.chunks.delete(index);
      }
    }
    for (const index of active) {
      if (this.chunks.has(index)) continue;
      const data = buildChunkMesh(index, seed);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
      geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
      const mesh = new THREE.Mesh(geometry, this.terrainMat);
      mesh.receiveShadow = QUALITY[this.quality].shadows;
      const extras = this.buildDecorations(index, seed);
      extras.add(this.buildSkirt(data.positions));
      this.scene.add(mesh, extras);
      this.chunks.set(index, { index, mesh, extras });
    }
  }

  syncPickups(pickups: Pickup[], time: number): void {
    const live = new Set(pickups.filter((p) => !p.collected).map((p) => p.id));
    for (const [id, mesh] of this.pickupMeshes) {
      if (!live.has(id)) {
        this.scene.remove(mesh);
        this.pickupMeshes.delete(id);
      }
    }
    for (const pickup of pickups) {
      if (pickup.collected) continue;
      let mesh = this.pickupMeshes.get(pickup.id);
      if (!mesh) {
        mesh =
          pickup.kind === 'coin'
            ? new THREE.Mesh(this.coinGeo, this.coinMat)
            : new THREE.Mesh(this.fuelGeo, this.fuelMat);
        this.scene.add(mesh);
        this.pickupMeshes.set(pickup.id, mesh);
      }
      mesh.position.set(pickup.x, pickup.y + Math.sin(time * 3 + pickup.x) * 0.12, pickup.z);
      mesh.rotation.y = time * 1.8;
      if (pickup.kind === 'coin') mesh.rotation.x = Math.PI / 2;
    }
  }

  followSun(x: number, y: number): void {
    this.sun.position.set(x - 18, y + 24, 16);
    this.sun.target.position.set(x + 6, y, 0);
    this.sun.target.updateMatrixWorld();
    this.sky.position.set(x, y, 0);
  }

  render(camera: THREE.Camera): void {
    this.renderer.render(this.scene, camera);
  }

  stats(): { drawCalls: number; triangles: number; chunks: number } {
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      chunks: this.chunks.size,
    };
  }

  dispose(): void {
    for (const chunk of this.chunks.values()) {
      chunk.mesh.geometry.dispose();
    }
    this.chunks.clear();
    this.pickupMeshes.clear();
    this.terrainMat.dispose();
    this.dirtMat.dispose();
    this.coinGeo.dispose();
    this.coinMat.dispose();
    this.fuelGeo.dispose();
    this.fuelMat.dispose();
    this.trunkGeo.dispose();
    this.leafGeo.dispose();
    this.trunkMat.dispose();
    this.leafMat.dispose();
    this.sky.geometry.dispose();
    (this.sky.material as THREE.Material).dispose();
    this.renderer.dispose();
  }

  private buildSkirt(positions: Float32Array): THREE.Mesh {
    const vertsX = CHUNK_SEGMENTS_X + 1;
    const front: number[] = [];
    const back: number[] = [];
    for (let ix = 0; ix < vertsX; ix += 1) {
      const fi = ix * 3;
      front.push(positions[fi]!, positions[fi + 1]!, positions[fi + 2]!);
      const bi = (CHUNK_SEGMENTS_Z * vertsX + ix) * 3;
      back.push(positions[bi]!, positions[bi + 1]!, positions[bi + 2]!);
    }
    const skirtPos: number[] = [];
    const indices: number[] = [];
    const pushEdge = (edge: number[], outward: number) => {
      const base = skirtPos.length / 3;
      for (let i = 0; i < vertsX; i += 1) {
        const x = edge[i * 3]!;
        const y = edge[i * 3 + 1]!;
        const z = edge[i * 3 + 2]!;
        skirtPos.push(x, y, z, x, y - 2.4, z + outward);
      }
      for (let i = 0; i < vertsX - 1; i += 1) {
        const a = base + i * 2;
        indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    };
    pushEdge(front, -0.02);
    pushEdge(back, 0.02);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, this.dirtMat);
  }

  private buildDecorations(chunkIndex: number, seed: number): THREE.Group {
    const group = new THREE.Group();
    const density = QUALITY[this.quality].decorations;
    const count = Math.max(1, Math.round(5 * density));
    const start = chunkIndex * 24;
    const trunks = new THREE.InstancedMesh(this.trunkGeo, this.trunkMat, count);
    const leaves = new THREE.InstancedMesh(this.leafGeo, this.leafMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      const x = start + 2 + hash2(chunkIndex * 9 + i, seed + 60) * 20;
      const side = hash2(chunkIndex * 5 + i, seed + 61) > 0.5 ? 1 : -1;
      const z = side * (3.3 + hash2(chunkIndex + i, seed + 62) * 0.6);
      const y = heightAt(x, seed);
      const scale = 0.8 + hash2(i + chunkIndex, seed + 63) * 0.5;
      dummy.position.set(x, y + 0.55 * scale, z);
      dummy.scale.setScalar(scale);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.y = y + 1.55 * scale;
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
    }
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    group.add(trunks, leaves);
    return group;
  }
}
