import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHUNK_SEGMENTS_X, CHUNK_SEGMENTS_Z, QUALITY, SHOULDER_OUTER, TRACK_HALF_WIDTH, WATER_PLANE_LENGTH, WATER_PLANE_WIDTH } from '../../shared/config';
import type { BiomeId, ModeId, QualityPreset, TimeOfDay } from '../../shared/types';
import { atmosphereFor } from './atmosphere';
import type { Pickup } from '../gameplay/pickups';
import { ParticlePool } from '../effects/particles';
import { ferryLocalProfile, obstacleSignature, rampWorldProfile, type Obstacle } from '../terrain/obstacles';
import { BIOMES } from '../terrain/biomes';
import { courseChunkSignature } from '../terrain/chunks';
import { buildChunkMesh } from '../terrain/mesh';
import { hash2 } from '../terrain/rng';
import { heightAt } from '../terrain/height';
import { resolvePixelRatio } from './quality';

interface ChunkView {
  index: number;
  mesh: THREE.Mesh;
  extras: THREE.Group;
  collider: THREE.Mesh | null;
}

function makeRampGeometry(obstacle: Obstacle): THREE.BufferGeometry {
  const profile = rampWorldProfile(obstacle);
  const hz = obstacle.hz;
  const positions: number[] = [];
  const push = (x: number, y: number, z: number) => {
    positions.push(x, y, z);
  };
  const quad = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    dx: number,
    dy: number,
    dz: number,
  ) => {
    push(ax, ay, az);
    push(bx, by, bz);
    push(cx, cy, cz);
    push(ax, ay, az);
    push(cx, cy, cz);
    push(dx, dy, dz);
  };
  const [low, high, highBottom, lowBottom] = profile;
  quad(low!.x, low!.y, -hz, high!.x, high!.y, -hz, high!.x, high!.y, hz, low!.x, low!.y, hz);
  quad(lowBottom!.x, lowBottom!.y, hz, highBottom!.x, highBottom!.y, hz, highBottom!.x, highBottom!.y, -hz, lowBottom!.x, lowBottom!.y, -hz);
  quad(low!.x, low!.y, hz, high!.x, high!.y, hz, highBottom!.x, highBottom!.y, hz, lowBottom!.x, lowBottom!.y, hz);
  quad(low!.x, low!.y, -hz, lowBottom!.x, lowBottom!.y, -hz, highBottom!.x, highBottom!.y, -hz, high!.x, high!.y, -hz);
  quad(low!.x, low!.y, -hz, low!.x, low!.y, hz, lowBottom!.x, lowBottom!.y, hz, lowBottom!.x, lowBottom!.y, -hz);
  quad(high!.x, high!.y, hz, high!.x, high!.y, -hz, highBottom!.x, highBottom!.y, -hz, highBottom!.x, highBottom!.y, hz);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeFerryWoodGeometry(obstacle: Obstacle): THREE.BufferGeometry {
  const profile = ferryLocalProfile(obstacle);
  const deckShape = new THREE.Shape();
  deckShape.moveTo(profile[0]!.x, profile[0]!.y);
  for (let i = 1; i < profile.length; i += 1) deckShape.lineTo(profile[i]!.x, profile[i]!.y);
  deckShape.closePath();
  const deck = new THREE.ExtrudeGeometry(deckShape, { depth: obstacle.hz * 2, bevelEnabled: false });
  deck.translate(0, 0, -obstacle.hz);
  const railL = new THREE.BoxGeometry(obstacle.hx * 2, 0.16, 0.08);
  const railR = railL.clone();
  railL.translate(0, 0.16, obstacle.hz - 0.04);
  railR.translate(0, 0.16, -obstacle.hz + 0.04);
  const postL = new THREE.BoxGeometry(0.16, 0.72, 0.16);
  const postR = postL.clone();
  postL.translate(-obstacle.hx + 0.28, -0.42, obstacle.hz - 0.18);
  postR.translate(obstacle.hx - 0.28, -0.42, -obstacle.hz + 0.18);
  const mast = new THREE.BoxGeometry(0.07, 0.7, 0.07);
  mast.translate(obstacle.hx - 0.35, 0.42, 0);
  const merged = mergeGeometries([deck, railL, railR, postL, postR, mast], false);
  deck.dispose();
  railL.dispose();
  railR.dispose();
  postL.dispose();
  postR.dispose();
  mast.dispose();
  return merged ?? new THREE.BoxGeometry(obstacle.hx * 2, obstacle.hy * 2, obstacle.hz * 2);
}

function makeFerryAccentGeometry(obstacle: Obstacle): THREE.BufferGeometry {
  const stripe = new THREE.BoxGeometry(0.22, 0.035, obstacle.hz * 1.45);
  stripe.translate(0, obstacle.hy + 0.02, 0);
  const flag = new THREE.BoxGeometry(0.34, 0.18, 0.04);
  flag.translate(obstacle.hx - 0.16, 0.68, 0);
  const merged = mergeGeometries([stripe, flag], false);
  stripe.dispose();
  flag.dispose();
  return merged ?? new THREE.BoxGeometry(0.22, 0.035, obstacle.hz * 1.45);
}

function makeFerryView(
  obstacle: Obstacle,
  deckMat: THREE.Material,
  stripeMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(makeFerryWoodGeometry(obstacle), deckMat));
  group.add(new THREE.Mesh(makeFerryAccentGeometry(obstacle), stripeMat));
  group.userData.ferry = true;
  return group;
}

function makeCoinGeometry(): THREE.BufferGeometry {
  const disc = new THREE.CylinderGeometry(0.34, 0.34, 0.07, 16);
  const rim = new THREE.TorusGeometry(0.34, 0.035, 6, 16);
  rim.rotateX(Math.PI / 2);
  const mark = new THREE.BoxGeometry(0.08, 0.09, 0.18);
  mark.translate(0, 0.05, 0);
  const peak = new THREE.ConeGeometry(0.1, 0.12, 3);
  peak.translate(0, 0.1, 0);
  const merged = mergeGeometries([disc, rim, mark, peak], false);
  disc.dispose();
  rim.dispose();
  mark.dispose();
  peak.dispose();
  return merged ?? new THREE.CylinderGeometry(0.34, 0.34, 0.07, 16);
}

function makeFuelGeometry(): THREE.BufferGeometry {
  const body = new THREE.BoxGeometry(0.38, 0.52, 0.24);
  const cap = new THREE.CylinderGeometry(0.07, 0.07, 0.1, 8);
  cap.translate(0.1, 0.3, 0);
  const handle = new THREE.TorusGeometry(0.1, 0.025, 5, 10, Math.PI);
  handle.rotateY(Math.PI / 2);
  handle.translate(-0.02, 0.28, 0);
  const stripe = new THREE.BoxGeometry(0.4, 0.08, 0.25);
  stripe.translate(0, 0.04, 0);
  const merged = mergeGeometries([body, cap, handle, stripe], false);
  body.dispose();
  cap.dispose();
  handle.dispose();
  stripe.dispose();
  return merged ?? new THREE.BoxGeometry(0.38, 0.52, 0.24);
}

export class WorldView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly sun: THREE.DirectionalLight;
  particles: ParticlePool;
  private readonly chunks = new Map<number, ChunkView>();
  private readonly obstacleMeshes = new Map<string, THREE.Object3D>();
  private readonly pickupDummy = new THREE.Object3D();
  private coinInstances: THREE.InstancedMesh;
  private fuelInstances: THREE.InstancedMesh;
  private readonly terrainMat: THREE.MeshLambertMaterial;
  private readonly dirtMat: THREE.MeshLambertMaterial;
  private readonly coinGeo: THREE.BufferGeometry;
  private readonly coinMat: THREE.MeshLambertMaterial;
  private readonly fuelGeo: THREE.BufferGeometry;
  private readonly fuelMat: THREE.MeshLambertMaterial;
  private readonly trunkGeo: THREE.CylinderGeometry;
  private readonly leafGeo: THREE.ConeGeometry;
  private readonly rockGeo: THREE.DodecahedronGeometry;
  private readonly logGeo: THREE.CylinderGeometry;
  private readonly rampGeo: THREE.BoxGeometry;
  private readonly puddleGeo: THREE.CylinderGeometry;
  private readonly trunkMat: THREE.MeshLambertMaterial;
  private readonly leafMat: THREE.MeshLambertMaterial;
  private readonly rockMat: THREE.MeshLambertMaterial;
  private readonly logMat: THREE.MeshLambertMaterial;
  private readonly rampMat: THREE.MeshLambertMaterial;
  private readonly ferryMat: THREE.MeshLambertMaterial;
  private readonly ferryStripeMat: THREE.MeshLambertMaterial;
  private readonly puddleMat: THREE.MeshLambertMaterial;
  private readonly waterMat: THREE.MeshLambertMaterial;
  private quality: QualityPreset;
  private biome: BiomeId;
  private mode: ModeId = 'adventure';
  private chunkSeed = 0;
  private courseSignature = '';
  private readonly obstacleColliders = new Map<string, THREE.Mesh>();
  private sky: THREE.Mesh;
  private mountains: THREE.Group;
  private mountainMat: THREE.MeshLambertMaterial;
  private finishGate: THREE.Group | null = null;
  private ghost: THREE.Group | null = null;
  private ghostMat: THREE.MeshLambertMaterial | null = null;
  private hemi: THREE.HemisphereLight;
  private water: THREE.Mesh | null = null;
  private timeOfDay: TimeOfDay = 'day';
  private landmarkCabin: THREE.BoxGeometry;
  private landmarkRoof: THREE.ConeGeometry;
  private landmarkPole: THREE.CylinderGeometry;
  private landmarkFall: THREE.BoxGeometry;
  private landmarkPool: THREE.BoxGeometry;
  private landmarkMat: THREE.MeshLambertMaterial;
  private landmarkRoofMat: THREE.MeshLambertMaterial;
  private debug = false;
  private colliderMat: THREE.MeshBasicMaterial;

  constructor(canvas: HTMLCanvasElement, quality: QualityPreset, biome: BiomeId = 'countryside') {
    this.quality = quality;
    this.biome = biome;
    const def = BIOMES[biome];
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality !== 'low',
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(resolvePixelRatio(quality));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = QUALITY[quality].shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene.background = new THREE.Color(def.fog);
    this.scene.fog = new THREE.Fog(def.fog, 28, QUALITY[quality].fogFar);

    this.hemi = new THREE.HemisphereLight(def.skyBottom, def.dirt, 1.18);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1c9, 1.42);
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
    this.colliderMat = new THREE.MeshBasicMaterial({
      color: 0x7dffb2,
      wireframe: true,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.dirtMat = new THREE.MeshLambertMaterial({ color: def.dirt });
    this.coinGeo = makeCoinGeometry();
    this.coinMat = new THREE.MeshLambertMaterial({ color: 0xf0c43a });
    this.fuelGeo = makeFuelGeometry();
    this.fuelMat = new THREE.MeshLambertMaterial({ color: 0xd6452f });
    this.coinInstances = new THREE.InstancedMesh(this.coinGeo, this.coinMat, 48);
    this.fuelInstances = new THREE.InstancedMesh(this.fuelGeo, this.fuelMat, 24);
    this.coinInstances.count = 0;
    this.fuelInstances.count = 0;
    this.coinInstances.frustumCulled = false;
    this.fuelInstances.frustumCulled = false;
    this.scene.add(this.coinInstances, this.fuelInstances);
    this.trunkGeo = new THREE.CylinderGeometry(0.12, 0.16, 1.1, 5);
    this.leafGeo = new THREE.ConeGeometry(0.7, 1.5, 6);
    this.rockGeo = new THREE.DodecahedronGeometry(0.45, 0);
    this.logGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
    this.rampGeo = new THREE.BoxGeometry(1, 1, 1);
    this.puddleGeo = new THREE.CylinderGeometry(1.3, 1.3, 0.06, 10);
    this.trunkMat = new THREE.MeshLambertMaterial({ color: def.decorTrunk });
    this.leafMat = new THREE.MeshLambertMaterial({ color: def.decorLeaf });
    this.rockMat = new THREE.MeshLambertMaterial({ color: def.dirt });
    this.logMat = new THREE.MeshLambertMaterial({ color: 0x6a4424 });
    this.rampMat = new THREE.MeshLambertMaterial({ color: 0xc4a15a });
    this.ferryMat = new THREE.MeshLambertMaterial({ color: 0x8a6232 });
    this.ferryStripeMat = new THREE.MeshLambertMaterial({ color: 0xe0a126 });
    this.puddleMat = new THREE.MeshLambertMaterial({ color: 0x3d6a78, transparent: true, opacity: 0.72 });
    this.waterMat = new THREE.MeshLambertMaterial({ color: 0x3a7a88, transparent: true, opacity: 0.55 });
    this.landmarkCabin = new THREE.BoxGeometry(1.15, 0.72, 0.9);
    this.landmarkRoof = new THREE.ConeGeometry(0.82, 0.42, 4);
    this.landmarkPole = new THREE.CylinderGeometry(0.05, 0.07, 1.6, 5);
    this.landmarkFall = new THREE.BoxGeometry(0.2, 1.85, 1.2);
    this.landmarkPool = new THREE.BoxGeometry(1.35, 0.08, 1.45);
    this.landmarkMat = new THREE.MeshLambertMaterial({ color: 0x8a6232 });
    this.landmarkRoofMat = new THREE.MeshLambertMaterial({ color: 0x6a3a28 });

    this.sky = this.buildSky(def.skyTop, def.skyBottom);
    this.scene.add(this.sky);
    this.mountainMat = new THREE.MeshLambertMaterial({ color: def.decorLeaf });
    this.mountains = this.buildMountains();
    this.scene.add(this.mountains);
    this.particles = new ParticlePool(QUALITY[quality].particles, def.dirt);
    this.scene.add(this.particles.points);
  }

  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(resolvePixelRatio(this.quality));
    this.renderer.setSize(width, height, false);
  }

  setQuality(quality: QualityPreset): void {
    if (this.quality === quality) return;
    this.quality = quality;
    this.renderer.setPixelRatio(resolvePixelRatio(quality));
    this.renderer.shadowMap.enabled = QUALITY[quality].shadows;
    this.sun.castShadow = QUALITY[quality].shadows;
    const def = BIOMES[this.biome];
    this.scene.fog = new THREE.Fog(def.fog, 28, QUALITY[quality].fogFar);
    const nextParticles = QUALITY[quality].particles;
    if (this.particles.capacity !== nextParticles) {
      this.scene.remove(this.particles.points);
      this.particles.dispose();
      this.particles = new ParticlePool(nextParticles, def.dirt);
      this.scene.add(this.particles.points);
    }
    this.rebuildChunkExtras();
  }

  setBiome(biome: BiomeId): void {
    if (this.biome === biome) {
      this.applyBiomeLook(biome);
      return;
    }
    this.biome = biome;
    this.applyBiomeLook(biome);
    for (const chunk of this.chunks.values()) {
      this.releaseChunk(chunk);
    }
    this.chunks.clear();
    this.clearObstacleViews();
    this.courseSignature = '';
  }

  setMode(mode: ModeId): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.clearCourse();
  }

  clearCourse(): void {
    for (const chunk of this.chunks.values()) this.releaseChunk(chunk);
    this.chunks.clear();
    this.clearObstacleViews();
    this.courseSignature = '';
  }

  setAtmosphere(timeOfDay: TimeOfDay): void {
    this.timeOfDay = timeOfDay;
    this.applyBiomeLook(this.biome);
  }

  setDebug(enabled: boolean): void {
    if (this.debug === enabled) return;
    this.debug = enabled;
    for (const chunk of this.chunks.values()) {
      this.syncCollider(chunk);
    }
    if (!enabled) this.clearObstacleColliders();
  }

  syncChunks(active: number[], seed: number, biome: BiomeId = this.biome, mode: ModeId = this.mode): void {
    if (biome !== this.biome) this.setBiome(biome);
    const signature = courseChunkSignature(seed, biome, mode);
    if (signature !== this.courseSignature) {
      for (const chunk of this.chunks.values()) this.releaseChunk(chunk);
      this.chunks.clear();
      this.clearObstacleViews();
      this.courseSignature = signature;
    }
    this.mode = mode;
    this.chunkSeed = seed;
    const keep = new Set(active);
    for (const [index, chunk] of this.chunks) {
      if (!keep.has(index)) {
        this.releaseChunk(chunk);
        this.chunks.delete(index);
      }
    }
    for (const index of active) {
      if (this.chunks.has(index)) continue;
      const data = buildChunkMesh(index, seed, biome, mode);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
      geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
      const mesh = new THREE.Mesh(geometry, this.terrainMat);
      mesh.receiveShadow = QUALITY[this.quality].shadows;
      const extras = this.buildDecorations(index, seed, biome, mode);
      extras.add(this.buildSkirt(data.positions));
      extras.add(this.buildShoulder(index, seed, biome, mode));
      this.scene.add(mesh, extras);
      const chunk: ChunkView = { index, mesh, extras, collider: null };
      this.chunks.set(index, chunk);
      this.syncCollider(chunk);
    }
  }

  syncPickups(pickups: Pickup[], time: number): void {
    let coins = 0;
    let fuels = 0;
    for (const pickup of pickups) {
      if (pickup.collected) continue;
      this.pickupDummy.position.set(pickup.x, pickup.y + Math.sin(time * 3 + pickup.x) * 0.12, pickup.z);
      this.pickupDummy.rotation.set(pickup.kind === 'coin' ? Math.PI / 2.15 : 0, time * 1.8, 0);
      this.pickupDummy.updateMatrix();
      if (pickup.kind === 'coin') {
        this.ensurePickupCapacity('coin', coins + 1);
        this.coinInstances.setMatrixAt(coins, this.pickupDummy.matrix);
        coins += 1;
      } else {
        this.ensurePickupCapacity('fuel', fuels + 1);
        this.fuelInstances.setMatrixAt(fuels, this.pickupDummy.matrix);
        fuels += 1;
      }
    }
    this.coinInstances.count = coins;
    this.fuelInstances.count = fuels;
    this.coinInstances.instanceMatrix.needsUpdate = true;
    this.fuelInstances.instanceMatrix.needsUpdate = true;
  }

  syncObstacles(obstacles: Obstacle[]): void {
    const live = new Set(obstacles.map((item) => item.id));
    for (const [id, mesh] of this.obstacleMeshes) {
      const obstacle = obstacles.find((item) => item.id === id);
      if (!live.has(id) || !obstacle || mesh.userData.signature !== obstacleSignature(obstacle)) {
        this.scene.remove(mesh);
        this.disposeObstacleView(mesh);
        this.obstacleMeshes.delete(id);
        this.releaseObstacleCollider(id);
      }
    }
    for (const obstacle of obstacles) {
      let mesh = this.obstacleMeshes.get(obstacle.id);
      if (!mesh) {
        if (obstacle.kind === 'log') {
          const log = new THREE.Mesh(this.logGeo, this.logMat);
          log.rotation.x = Math.PI / 2;
          log.scale.set(obstacle.radius, obstacle.hz * 2, obstacle.radius);
          mesh = log;
        } else if (obstacle.kind === 'ramp') {
          mesh = new THREE.Mesh(makeRampGeometry(obstacle), this.rampMat);
        } else if (obstacle.kind === 'ferry') {
          mesh = makeFerryView(obstacle, this.ferryMat, this.ferryStripeMat);
        } else if (obstacle.kind === 'puddle') {
          mesh = new THREE.Mesh(this.puddleGeo, this.puddleMat);
          mesh.scale.set(obstacle.hx / 1.3, 1, obstacle.hz / 1.3);
        } else {
          const rock = new THREE.Mesh(this.rockGeo, this.rockMat);
          const rockScale = obstacle.radius / 0.45;
          rock.scale.set(rockScale, rockScale, Math.max(rockScale, obstacle.hz / 0.45));
          mesh = rock;
        }
        mesh.userData.signature = obstacleSignature(obstacle);
        this.scene.add(mesh);
        this.obstacleMeshes.set(obstacle.id, mesh);
      }
      if (obstacle.kind !== 'ramp') {
        mesh.position.set(obstacle.x, obstacle.y, obstacle.z);
      }
      this.syncObstacleCollider(obstacle);
    }
  }

  private disposeObstacleView(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (child.geometry !== this.logGeo && child.geometry !== this.rockGeo && child.geometry !== this.puddleGeo) {
        child.geometry.dispose();
      }
    });
  }

  setFinish(distance: number | null, seed: number, biome: BiomeId, mode: ModeId = this.mode, halfWidth = 1.6): void {
    if (this.finishGate) {
      this.scene.remove(this.finishGate);
      this.finishGate.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
      this.finishGate = null;
    }
    if (distance == null) return;
    const x = distance + 6;
    const y = heightAt(x, seed, biome, mode);
    const group = new THREE.Group();
    const post = new THREE.Color(0xf3ead7);
    const banner = new THREE.Color(0xe0a126);
    const parts = [
      this.coloredBox(0.16, 2.4, 0.16, 0, 1.2, -halfWidth, post),
      this.coloredBox(0.16, 2.4, 0.16, 0, 1.2, halfWidth, post),
      this.coloredBox(0.12, 0.45, halfWidth * 2, 0, 2.2, 0, banner),
    ];
    const geometry = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    const mesh = new THREE.Mesh(geometry ?? new THREE.BoxGeometry(0.16, 2.4, 0.16), new THREE.MeshLambertMaterial({ vertexColors: true }));
    group.add(mesh);
    group.position.set(x, y, 0);
    this.finishGate = group;
    this.scene.add(group);
  }

  setGhost(visible: boolean): void {
    if (!visible) {
      if (this.ghost) this.ghost.visible = false;
      return;
    }
    if (!this.ghost) this.buildGhost();
    if (this.ghost) this.ghost.visible = true;
  }

  syncGhost(x: number, y: number, pitch: number): void {
    if (!this.ghost) this.setGhost(true);
    if (!this.ghost) return;
    this.ghost.position.set(x, y, 1.15);
    this.ghost.rotation.z = pitch;
  }

  private buildGhost(): void {
    this.ghostMat = new THREE.MeshLambertMaterial({
      color: 0x7ec8e3,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.42, 0.82), this.ghostMat);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.46, 0.74), this.ghostMat);
    cabin.position.set(-0.18, 0.4, 0);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.76), this.ghostMat);
    nose.position.set(0.78, 0.08, 0);
    group.add(body, cabin, nose);
    for (const x of [0.72, -0.72]) {
      for (const z of [0.4, -0.4]) {
        const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 10);
        wheelGeo.rotateX(Math.PI / 2);
        const wheel = new THREE.Mesh(wheelGeo, this.ghostMat!);
        wheel.position.set(x, -0.28, z);
        group.add(wheel);
      }
    }
    this.ghost = group;
    this.scene.add(group);
  }

  followSun(x: number, y: number): void {
    this.sun.position.set(x - 18, y + 24, 16);
    this.sun.target.position.set(x + 6, y, 0);
    this.sun.target.updateMatrixWorld();
    this.sky.position.set(x, y, 0);
    this.mountains.position.set(x * 0.35, 0, -18);
    if (this.water) {
      let minY = heightAt(x, this.chunkSeed, this.biome, this.mode);
      for (let dx = -16; dx <= 40; dx += 4) {
        minY = Math.min(minY, heightAt(x + dx, this.chunkSeed, this.biome, this.mode));
      }
      this.water.position.set(x + 10, minY - 1.35, 0);
    }
  }

  render(camera: THREE.Camera): void {
    this.renderer.render(this.scene, camera);
  }

  stats(): { drawCalls: number; triangles: number; chunks: number; geometries: number; textures: number } {
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      chunks: this.chunks.size,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
    };
  }

  dispose(): void {
    for (const chunk of this.chunks.values()) {
      this.releaseChunk(chunk);
    }
    this.chunks.clear();
    this.scene.remove(this.coinInstances, this.fuelInstances);
    this.coinInstances.dispose();
    this.fuelInstances.dispose();
    this.clearObstacleViews();
    if (this.finishGate) {
      this.scene.remove(this.finishGate);
      this.finishGate.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
      this.finishGate = null;
    }
    if (this.ghost) {
      this.ghost.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      this.ghostMat?.dispose();
      this.scene.remove(this.ghost);
      this.ghost = null;
      this.ghostMat = null;
    }
    if (this.water) {
      this.water.geometry.dispose();
      this.water = null;
    }
    this.mountains.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    this.sun.shadow.map?.dispose();
    this.particles.dispose();
    this.terrainMat.dispose();
    this.colliderMat.dispose();
    this.dirtMat.dispose();
    this.coinGeo.dispose();
    this.coinMat.dispose();
    this.fuelGeo.dispose();
    this.fuelMat.dispose();
    this.trunkGeo.dispose();
    this.leafGeo.dispose();
    this.rockGeo.dispose();
    this.logGeo.dispose();
    this.rampGeo.dispose();
    this.puddleGeo.dispose();
    this.trunkMat.dispose();
    this.leafMat.dispose();
    this.rockMat.dispose();
    this.logMat.dispose();
    this.rampMat.dispose();
    this.ferryMat.dispose();
    this.ferryStripeMat.dispose();
    this.puddleMat.dispose();
    this.waterMat.dispose();
    this.mountainMat.dispose();
    this.landmarkCabin.dispose();
    this.landmarkRoof.dispose();
    this.landmarkPole.dispose();
    this.landmarkFall.dispose();
    this.landmarkPool.dispose();
    this.landmarkMat.dispose();
    this.landmarkRoofMat.dispose();
    this.sky.geometry.dispose();
    (this.sky.material as THREE.Material).dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private syncCollider(chunk: ChunkView): void {
    if (!this.debug) {
      if (chunk.collider) {
        this.scene.remove(chunk.collider);
        chunk.collider = null;
      }
      return;
    }
    if (chunk.collider) return;
    const collider = new THREE.Mesh(chunk.mesh.geometry, this.colliderMat);
    collider.position.y = 0.03;
    this.scene.add(collider);
    chunk.collider = collider;
  }

  private clearObstacleViews(): void {
    for (const mesh of this.obstacleMeshes.values()) {
      this.scene.remove(mesh);
      this.disposeObstacleView(mesh);
    }
    this.obstacleMeshes.clear();
    this.clearObstacleColliders();
  }

  private clearObstacleColliders(): void {
    for (const id of [...this.obstacleColliders.keys()]) this.releaseObstacleCollider(id);
  }

  private releaseObstacleCollider(id: string): void {
    const collider = this.obstacleColliders.get(id);
    if (!collider) return;
    this.scene.remove(collider);
    collider.geometry.dispose();
    this.obstacleColliders.delete(id);
  }

  private syncObstacleCollider(obstacle: Obstacle): void {
    if (!this.debug || !obstacle.solid) {
      this.releaseObstacleCollider(obstacle.id);
      return;
    }
    let collider = this.obstacleColliders.get(obstacle.id);
    if (!collider) {
      const geometry =
        obstacle.kind === 'log' || (obstacle.kind === 'rock' && obstacle.hz > obstacle.radius + 0.05)
          ? new THREE.CylinderGeometry(obstacle.radius, obstacle.radius, obstacle.hz * 2, 10)
          : obstacle.kind === 'rock'
            ? new THREE.SphereGeometry(obstacle.radius, 10, 8)
            : new THREE.BoxGeometry(obstacle.hx * 2, Math.max(0.12, obstacle.hy * 2), obstacle.hz * 2);
      collider = new THREE.Mesh(geometry, this.colliderMat);
      if (obstacle.kind === 'log' || (obstacle.kind === 'rock' && obstacle.hz > obstacle.radius + 0.05)) {
        collider.rotation.x = Math.PI / 2;
      }
      this.scene.add(collider);
      this.obstacleColliders.set(obstacle.id, collider);
    }
    collider.position.set(obstacle.x, obstacle.y, obstacle.z);
  }

  private releaseChunk(chunk: ChunkView): void {
    if (chunk.collider) {
      this.scene.remove(chunk.collider);
      chunk.collider = null;
    }
    this.scene.remove(chunk.mesh, chunk.extras);
    chunk.mesh.geometry.dispose();
    chunk.extras.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (
        obj instanceof THREE.Mesh &&
        obj.geometry !== this.trunkGeo &&
        obj.geometry !== this.leafGeo &&
        obj.geometry !== this.rockGeo &&
        obj.geometry !== this.landmarkCabin &&
        obj.geometry !== this.landmarkRoof &&
        obj.geometry !== this.landmarkPole &&
        obj.geometry !== this.landmarkFall &&
        obj.geometry !== this.landmarkPool
      ) {
        obj.geometry.dispose();
      }
    });
  }

  private applyBiomeLook(biome: BiomeId): void {
    const def = BIOMES[biome];
    const look = atmosphereFor(biome, this.timeOfDay, false);
    this.scene.background = new THREE.Color(look.fog);
    this.scene.fog = new THREE.Fog(look.fog, 28, QUALITY[this.quality].fogFar);
    this.dirtMat.color.setHex(def.dirt);
    this.trunkMat.color.setHex(def.decorTrunk);
    this.leafMat.color.setHex(def.decorLeaf);
    this.rockMat.color.setHex(biome === 'volcanic' ? 0x4a3c38 : def.dirt);
    this.hemi.color.setHex(look.hemiSky);
    this.hemi.groundColor.setHex(look.hemiGround);
    this.hemi.intensity = look.hemiIntensity;
    this.sun.color.setHex(look.sunColor);
    this.sun.intensity = look.sunIntensity;
    this.mountainMat.color.setHex(
      biome === 'snow' ? 0xc5d4dc : biome === 'desert' ? 0xc4924a : biome === 'volcanic' ? 0x6a4a42 : biome === 'jungle' ? 0x245c34 : def.decorLeaf,
    );
    this.particles.setColor(biome === 'snow' ? 0xe8f1f6 : biome === 'desert' ? 0xd8b06a : biome === 'jungle' ? 0x5a4a28 : biome === 'volcanic' ? 0x6a625c : 0x8a6a3a);
    const skyMat = this.sky.material as THREE.MeshBasicMaterial;
    skyMat.color.setHex(look.fog);
    this.ensureWater(biome === 'jungle' || biome === 'volcanic');
  }

  private ensureWater(show: boolean): void {
    if (!show) {
      if (this.water) this.water.visible = false;
      return;
    }
    if (!this.water) {
      this.water = new THREE.Mesh(new THREE.PlaneGeometry(WATER_PLANE_LENGTH, WATER_PLANE_WIDTH), this.waterMat);
      this.water.rotation.x = -Math.PI / 2;
      this.scene.add(this.water);
    }
    this.water.visible = true;
    this.waterMat.color.setHex(this.biome === 'volcanic' ? 0x6a4038 : 0x2f6a58);
  }

  private buildSky(top: number, bottom: number): THREE.Mesh {
    const geo = new THREE.SphereGeometry(160, 12, 8);
    const colors: number[] = [];
    const pos = geo.getAttribute('position');
    const topC = new THREE.Color(top);
    const botC = new THREE.Color(bottom);
    for (let i = 0; i < pos.count; i += 1) {
      const t = THREE.MathUtils.clamp((pos.getY(i) + 40) / 160, 0, 1);
      const c = botC.clone().lerp(topC, t);
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
    return new THREE.Mesh(geo, mat);
  }

  private buildMountains(): THREE.Group {
    const group = new THREE.Group();
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i += 1) {
      const geo = new THREE.ConeGeometry(8 + i, 10 + (i % 3) * 3, 5);
      geo.translate(i * 22 - 20, 4, 0);
      parts.push(geo);
    }
    const merged = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    group.add(new THREE.Mesh(merged ?? new THREE.ConeGeometry(8, 10, 5), this.mountainMat));
    return group;
  }

  private coloredBox(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: THREE.Color,
  ): THREE.BufferGeometry {
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.translate(x, y, z);
    const prepared = geo.index ? geo.toNonIndexed() : geo;
    if (prepared !== geo) geo.dispose();
    const count = prepared.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    prepared.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (!prepared.getAttribute('uv')) {
      prepared.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return prepared;
  }

  private ensurePickupCapacity(kind: 'coin' | 'fuel', needed: number): void {
    const current = kind === 'coin' ? this.coinInstances : this.fuelInstances;
    if (needed <= current.instanceMatrix.count) return;
    const next = new THREE.InstancedMesh(kind === 'coin' ? this.coinGeo : this.fuelGeo, kind === 'coin' ? this.coinMat : this.fuelMat, needed + 8);
    next.frustumCulled = false;
    this.scene.remove(current);
    current.dispose();
    this.scene.add(next);
    if (kind === 'coin') this.coinInstances = next;
    else this.fuelInstances = next;
  }

  private rebuildChunkExtras(): void {
    for (const chunk of this.chunks.values()) {
      this.scene.remove(chunk.extras);
      chunk.extras.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) obj.dispose();
        if (
          obj instanceof THREE.Mesh &&
          obj.geometry !== this.trunkGeo &&
          obj.geometry !== this.leafGeo &&
          obj.geometry !== this.rockGeo &&
          obj.geometry !== this.landmarkCabin &&
          obj.geometry !== this.landmarkRoof &&
          obj.geometry !== this.landmarkPole &&
          obj.geometry !== this.landmarkFall &&
          obj.geometry !== this.landmarkPool
        ) {
          obj.geometry.dispose();
        }
      });
      const extras = this.buildDecorations(chunk.index, this.chunkSeed, this.biome, this.mode);
      const positions = chunk.mesh.geometry.getAttribute('position');
      extras.add(this.buildSkirt(positions.array as Float32Array));
      extras.add(this.buildShoulder(chunk.index, this.chunkSeed, this.biome, this.mode));
      this.scene.add(extras);
      chunk.extras = extras;
    }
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

  private buildShoulder(chunkIndex: number, seed: number, biome: BiomeId, mode: ModeId): THREE.Mesh {
    const startX = chunkIndex * 24;
    const vertsX = CHUNK_SEGMENTS_X + 1;
    const outer = SHOULDER_OUTER;
    const positions: number[] = [];
    const indices: number[] = [];
    const pushSide = (sign: number) => {
      const base = positions.length / 3;
      for (let ix = 0; ix < vertsX; ix += 1) {
        const x = startX + (ix / CHUNK_SEGMENTS_X) * 24;
        const y = heightAt(x, seed, biome, mode);
        positions.push(x, y, sign * TRACK_HALF_WIDTH, x, y - 0.05, sign * outer);
      }
      for (let ix = 0; ix < vertsX - 1; ix += 1) {
        const a = base + ix * 2;
        if (sign > 0) indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
        else indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    };
    pushSide(1);
    pushSide(-1);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, this.terrainMat);
  }

  private buildDecorations(chunkIndex: number, seed: number, biome: BiomeId, mode: ModeId): THREE.Group {
    const group = new THREE.Group();
    const density = QUALITY[this.quality].decorations;
    const count = Math.max(1, Math.round((biome === 'desert' || biome === 'volcanic' ? 4 : 5) * density));
    const start = chunkIndex * 24;
    const dummy = new THREE.Object3D();
    if (biome === 'desert' || biome === 'volcanic') {
      const rocks = new THREE.InstancedMesh(this.rockGeo, this.rockMat, count);
      for (let i = 0; i < count; i += 1) {
        const x = start + 2 + hash2(chunkIndex * 9 + i, seed + 60) * 20;
        const side = hash2(chunkIndex * 5 + i, seed + 61) > 0.5 ? 1 : -1;
        const z = side * ((side > 0 ? 8.15 : 5.55) + hash2(chunkIndex + i, seed + 62) * 0.4);
        const y = heightAt(x, seed, biome, mode);
        const scale = 0.7 + hash2(i + chunkIndex, seed + 63) * 0.6;
        dummy.position.set(x, y + 0.25 * scale, z);
        dummy.scale.setScalar(scale);
        dummy.rotation.set(0, hash2(i, seed) * 2, 0);
        dummy.updateMatrix();
        rocks.setMatrixAt(i, dummy.matrix);
      }
      rocks.instanceMatrix.needsUpdate = true;
      group.add(rocks);
      this.addLandmark(group, chunkIndex, seed, biome, mode);
      return group;
    }
    const trunks = new THREE.InstancedMesh(this.trunkGeo, this.trunkMat, count);
    const leaves = new THREE.InstancedMesh(this.leafGeo, this.leafMat, count);
    for (let i = 0; i < count; i += 1) {
      const x = start + 2 + hash2(chunkIndex * 9 + i, seed + 60) * 20;
      const side = hash2(chunkIndex * 5 + i, seed + 61) > 0.5 ? 1 : -1;
      const z = side * ((side > 0 ? 8.15 : 5.55) + hash2(chunkIndex + i, seed + 62) * 0.4);
      const y = heightAt(x, seed, biome, mode);
      const scale = (biome === 'snow' ? 0.95 : biome === 'jungle' ? 1.15 : 0.8) + hash2(i + chunkIndex, seed + 63) * 0.5;
      dummy.position.set(x, y + 0.55 * scale, z);
      dummy.scale.set(scale, biome === 'snow' || biome === 'jungle' ? scale * 1.25 : scale, scale);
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
    this.addLandmark(group, chunkIndex, seed, biome, mode);
    return group;
  }

  private addLandmark(group: THREE.Group, chunkIndex: number, seed: number, biome: BiomeId, mode: ModeId): void {
    if (QUALITY[this.quality].decorations < 0.5) return;
    if (hash2(chunkIndex, seed + 90) < 0.62) return;
    const x = chunkIndex * 24 + 8 + hash2(chunkIndex, seed + 91) * 8;
    const side = hash2(chunkIndex, seed + 92) > 0.5 ? 1 : -1;
    const z = side * 9.4;
    const y = heightAt(x, seed, biome, mode);
    const kind = Math.floor(hash2(chunkIndex, seed + 93) * 4);
    if (kind === 0 || biome === 'countryside' || biome === 'snow') {
      const cabin = new THREE.Mesh(this.landmarkCabin, this.landmarkMat);
      const roof = new THREE.Mesh(this.landmarkRoof, this.landmarkRoofMat);
      cabin.position.set(x, y + 0.36, z);
      roof.position.set(x, y + 0.9, z);
      roof.rotation.y = Math.PI / 4;
      group.add(cabin, roof);
      return;
    }
    if (kind === 1) {
      const pole = new THREE.Mesh(this.landmarkPole, this.landmarkMat);
      const blade = new THREE.Mesh(this.landmarkRoof, this.landmarkRoofMat);
      pole.position.set(x, y + 0.8, z);
      blade.position.set(x, y + 1.55, z);
      blade.rotation.z = Math.PI / 2;
      group.add(pole, blade);
      return;
    }
    const fall = new THREE.Mesh(this.landmarkFall, this.waterMat);
    const pool = new THREE.Mesh(this.landmarkPool, this.waterMat);
    fall.position.set(x, y + 0.92, z);
    pool.position.set(x + 0.15, y + 0.04, z);
    group.add(fall, pool);
  }
}
