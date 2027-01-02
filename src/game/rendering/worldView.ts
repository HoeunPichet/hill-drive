import { POWER_UPS } from '../specials/powerups';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHUNK_LENGTH, CHUNK_SEGMENTS_X, QUALITY, SHOULDER_OUTER, TRACK_HALF_WIDTH, WATER_PLANE_LENGTH, WATER_PLANE_WIDTH } from '../../shared/config';
import type { BiomeId, ModeId, QualityPreset, TimeOfDay } from '../../shared/types';
import { atmosphereFor } from './atmosphere';
import { Backdrop } from './backdrop';
import type { CourseEvent } from '../events/director';
import type { Pickup } from '../gameplay/pickups';
import { ParticlePool } from '../effects/particles';
import { SpeedLines } from '../effects/speedLines';
import type { Encounter } from '../joy/director';
import type { EncounterKind } from '../joy/state';
import { GOAL_COLORS } from '../joy/goalArt';
import { makeGoalSign } from './goalSigns';
import { ferryLocalProfile, jumpWorldProfile, obstacleSignature, rampWorldProfile, type Obstacle } from '../terrain/obstacles';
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

/** Packed earth with painted chevrons on the run-up, so the jump reads from far away. */
function makeJumpGeometry(obstacle: Obstacle): THREE.BufferGeometry {
  const profile = jumpWorldProfile(obstacle);
  const hz = obstacle.hz;
  const positions: number[] = [];
  const colors: number[] = [];
  const earth = new THREE.Color(0xa8794a);
  const side = new THREE.Color(0x6a4a2a);
  const paint = new THREE.Color(GOAL_COLORS.stunt);
  const white = new THREE.Color(0xf3ead7);
  const tri = (points: number[][], color: THREE.Color) => {
    for (const point of points) {
      positions.push(point[0]!, point[1]!, point[2]!);
      colors.push(color.r, color.g, color.b);
    }
  };
  for (let i = 0; i < 3; i += 1) {
    const a = profile[i]!;
    const b = profile[i + 1]!;
    const slices = i === 0 ? 7 : 1;
    for (let s = 0; s < slices; s += 1) {
      const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + 0.01 });
      const from = at(s / slices);
      const to = at((s + 1) / slices);
      const color = i === 0 ? (s % 2 ? earth : s > 3 ? paint : white) : i === 1 ? paint : earth;
      tri([[from.x, from.y, hz], [to.x, to.y, hz], [to.x, to.y, -hz]], color);
      tri([[from.x, from.y, hz], [to.x, to.y, -hz], [from.x, from.y, -hz]], color);
    }
  }
  for (const z of [hz, -hz]) {
    for (let i = 1; i < profile.length - 1; i += 1) {
      const [p, q, r] = [profile[0]!, profile[i]!, profile[i + 1]!];
      const face = [[p.x, p.y, z], [q.x, q.y, z], [r.x, r.y, z]];
      tri(z > 0 ? [face[0]!, face[2]!, face[1]!] : face, side);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Extruded shapes have no index and boxes do, so a direct merge fails. Everything is flattened first. */
function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const merged = mergeGeometries(flat, false);
  for (const part of new Set([...parts, ...flat])) part.dispose();
  if (!merged) throw new Error('Scene geometry parts have different attributes.');
  return merged;
}

export function makeFerryWoodGeometry(obstacle: Obstacle): THREE.BufferGeometry {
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
  return mergeParts([deck, railL, railR, postL, postR, mast]);
}

export function makeFerryAccentGeometry(obstacle: Obstacle): THREE.BufferGeometry {
  const stripe = new THREE.BoxGeometry(0.22, 0.035, obstacle.hz * 1.45);
  stripe.translate(0, obstacle.hy + 0.02, 0);
  const flag = new THREE.BoxGeometry(0.34, 0.18, 0.04);
  flag.translate(obstacle.hx - 0.16, 0.68, 0);
  return mergeParts([stripe, flag]);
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
  return mergeParts([disc, rim, mark, peak]);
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
  return mergeParts([body, cap, handle, stripe]);
}

/** What a mode puts on the course beside the terrain. Landing zones are only painted, and nothing here can be hit. */
export type CourseMark =
  | { kind: 'zone'; startX: number; endX: number }
  | { kind: 'gate'; x: number; color: number; half: number }
  | { kind: 'fork'; x: number }
  | { kind: 'relic'; x: number; y: number }
  | { kind: 'chest'; x: number };

const EVENT_COLORS: Record<BiomeId, [number, number]> = {
  countryside: [0x8a5a30, 0x6a4322],
  desert: [0xe8c484, 0xc99a58],
  snow: [0x9fd4ee, 0xd8f1fb],
  jungle: [0x3a2814, 0x5a4020],
  volcanic: [0x2a2022, 0xc24a24],
};

/**
 * A quality change moves the fog and nothing else. The colour belongs to the time of day: putting the daytime fog back
 * made the far ground glow against a dusk or night sky.
 */
export function retuneFog(scene: THREE.Scene, quality: QualityPreset): void {
  if (scene.fog instanceof THREE.Fog) scene.fog.far = QUALITY[quality].fogFar;
}

export class WorldView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly sun: THREE.DirectionalLight;
  particles: ParticlePool;
  speedLines: SpeedLines;
  private readonly chunks = new Map<number, ChunkView>();
  private readonly obstacleMeshes = new Map<string, THREE.Object3D>();
  private readonly pickupDummy = new THREE.Object3D();
  private coinInstances: THREE.InstancedMesh;
  private fuelInstances: THREE.InstancedMesh;
  private itemInstances: THREE.InstancedMesh;
  private cacheInstances: THREE.InstancedMesh;
  private markGroup: THREE.Group | null = null;
  private readonly pickupColor = new THREE.Color();
  private readonly terrainMat: THREE.MeshLambertMaterial;
  private readonly dirtMat: THREE.MeshLambertMaterial;
  private readonly coinGeo: THREE.BufferGeometry;
  private readonly coinMat: THREE.MeshLambertMaterial;
  private readonly fuelGeo: THREE.BufferGeometry;
  private readonly fuelMat: THREE.MeshLambertMaterial;
  private readonly itemMat = new THREE.MeshLambertMaterial({ vertexColors: true });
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
  /** Reduced motion: nothing stands between the road and the camera, where it would rush by. */
  private calm = false;
  private biome: BiomeId;
  private mode: ModeId = 'adventure';
  private chunkSeed = 0;
  private courseSignature = '';
  private readonly obstacleColliders = new Map<string, THREE.Mesh>();
  private readonly backdrop = new Backdrop();
  private readonly shoulderMat: THREE.MeshLambertMaterial;
  private readonly postGeo: THREE.BoxGeometry;
  private readonly postMat: THREE.MeshLambertMaterial;
  private readonly eventMat: THREE.MeshLambertMaterial;
  private readonly goalSignGeo = new THREE.PlaneGeometry(3.7, 1.39);
  private readonly goalSigns = new Map<EncounterKind, THREE.MeshBasicMaterial>();
  private goalGroup: THREE.Group | null = null;
  private eventGroup: THREE.Group | null = null;
  private ghostWheels = 0;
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
  /** True until the next frame has drawn every material that can first appear mid-run. */
  private coldShaders = true;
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
    this.itemInstances = new THREE.InstancedMesh(this.itemGeometry(), this.itemMat, 12);
    this.cacheInstances = new THREE.InstancedMesh(this.chestGeometry(false), this.itemMat, 6);
    for (const mesh of [this.itemInstances, this.cacheInstances]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
    this.itemInstances.setColorAt(0, this.pickupColor.setHex(0xffffff));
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

    this.shoulderMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    this.postGeo = new THREE.BoxGeometry(0.11, 0.62, 0.11);
    this.postMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.eventMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    this.backdrop.setLook(biome, atmosphereFor(biome, this.timeOfDay, false));
    this.scene.add(this.backdrop.group);
    this.particles = new ParticlePool(QUALITY[quality].particles, def.dirt);
    this.scene.add(this.particles.points);
    this.speedLines = new SpeedLines(QUALITY[quality].speedLines);
    this.scene.add(this.speedLines.mesh);
  }

  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(resolvePixelRatio(this.quality));
    this.renderer.setSize(width, height, false);
  }

  setQuality(quality: QualityPreset): void {
    if (this.quality === quality) return;
    this.quality = quality;
    this.coldShaders = true;
    this.renderer.setPixelRatio(resolvePixelRatio(quality));
    this.renderer.shadowMap.enabled = QUALITY[quality].shadows;
    this.sun.castShadow = QUALITY[quality].shadows;
    const def = BIOMES[this.biome];
    retuneFog(this.scene, quality);
    const nextParticles = QUALITY[quality].particles;
    if (this.particles.capacity !== nextParticles) {
      this.scene.remove(this.particles.points);
      this.particles.dispose();
      this.particles = new ParticlePool(nextParticles, def.dirt);
      this.scene.add(this.particles.points);
    }
    this.speedLines.dispose();
    this.speedLines = new SpeedLines(QUALITY[quality].speedLines);
    this.scene.add(this.speedLines.mesh);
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

  setCalm(calm: boolean): void {
    if (this.calm === calm) return;
    this.calm = calm;
    this.rebuildChunkExtras();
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
      extras.add(this.buildShoulder(index, seed, biome, mode), this.buildPosts(index, seed, biome, mode));
      this.scene.add(mesh, extras);
      const chunk: ChunkView = { index, mesh, extras, collider: null };
      this.chunks.set(index, chunk);
      this.syncCollider(chunk);
    }
  }

  syncPickups(pickups: Pickup[], time: number): void {
    let coins = 0;
    let fuels = 0;
    let items = 0;
    let caches = 0;
    for (const pickup of pickups) {
      if (pickup.collected) continue;
      this.pickupDummy.position.set(pickup.x, pickup.y + Math.sin(time * 3 + pickup.x) * 0.12, pickup.z);
      this.pickupDummy.rotation.set(pickup.kind === 'coin' ? Math.PI / 2.15 : 0, time * 1.8, 0);
      this.pickupDummy.updateMatrix();
      if (pickup.kind === 'coin') {
        this.ensurePickupCapacity('coin', coins + 1);
        this.coinInstances.setMatrixAt(coins, this.pickupDummy.matrix);
        coins += 1;
      } else if (pickup.kind === 'item') {
        if (items >= this.itemInstances.instanceMatrix.count) continue;
        this.itemInstances.setMatrixAt(items, this.pickupDummy.matrix);
        this.itemInstances.setColorAt(items, this.pickupColor.setHex(POWER_UPS[pickup.item ?? 'nitro'].color));
        items += 1;
      } else if (pickup.kind === 'cache') {
        if (caches >= this.cacheInstances.instanceMatrix.count) continue;
        this.pickupDummy.position.set(pickup.x, pickup.y - 0.32, -1.5);
        this.pickupDummy.rotation.set(0, 0, 0);
        this.pickupDummy.updateMatrix();
        this.cacheInstances.setMatrixAt(caches, this.pickupDummy.matrix);
        caches += 1;
      } else {
        this.ensurePickupCapacity('fuel', fuels + 1);
        this.fuelInstances.setMatrixAt(fuels, this.pickupDummy.matrix);
        fuels += 1;
      }
    }
    this.coinInstances.count = coins;
    this.fuelInstances.count = fuels;
    this.itemInstances.count = items;
    this.cacheInstances.count = caches;
    if (items > 0) {
      this.itemInstances.instanceMatrix.needsUpdate = true;
      if (this.itemInstances.instanceColor) this.itemInstances.instanceColor.needsUpdate = true;
    }
    if (caches > 0) this.cacheInstances.instanceMatrix.needsUpdate = true;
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
        } else if (obstacle.kind === 'jump') {
          mesh = new THREE.Mesh(makeJumpGeometry(obstacle), this.eventMat);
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
      if (obstacle.kind !== 'ramp' && obstacle.kind !== 'jump') {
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
    const ink = new THREE.Color(0x14181a);
    const parts = [
      this.coloredBox(0.16, 3.6, 0.16, 0, 1.8, -halfWidth, post),
      this.coloredBox(0.16, 3.6, 0.16, 0, 1.8, halfWidth, post),
      this.coloredBox(0.12, 0.2, halfWidth * 2 + 0.3, 0, 3.55, 0, banner),
    ];
    const squares = Math.round(halfWidth * 4);
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < squares; i += 1) {
        const width = (halfWidth * 2) / squares;
        parts.push(this.coloredBox(0.1, 0.35, width, 0, 2.92 + row * 0.35, -halfWidth + width * (i + 0.5), (i + row) % 2 ? post : ink));
      }
    }
    const geometry = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    const mesh = new THREE.Mesh(geometry ?? new THREE.BoxGeometry(0.16, 2.4, 0.16), new THREE.MeshLambertMaterial({ vertexColors: true }));
    group.add(mesh);
    group.position.set(x, y, 0);
    this.finishGate = group;
    this.scene.add(group);
  }

  setGhost(visible: boolean, wheelCount = 4): void {
    if (!visible) {
      if (this.ghost) this.ghost.visible = false;
      return;
    }
    if (!this.ghost || this.ghostWheels !== wheelCount) this.buildGhost(wheelCount);
    if (this.ghost) this.ghost.visible = true;
  }

  syncGhost(x: number, y: number, pitch: number, wheelCount = 4): void {
    this.setGhost(true, wheelCount);
    if (!this.ghost) return;
    this.ghost.position.set(x, y, 1.15);
    this.ghost.rotation.z = pitch;
  }

  private disposeGhost(): void {
    if (!this.ghost) return;
    this.ghost.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    this.ghostMat?.dispose();
    this.scene.remove(this.ghost);
    this.ghost = null;
    this.ghostMat = null;
  }

  private buildGhost(wheelCount: number): void {
    this.disposeGhost();
    this.ghostWheels = wheelCount;
    this.ghostMat = new THREE.MeshLambertMaterial({
      color: 0x7ec8e3,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const group = new THREE.Group();
    const block = (w: number, h: number, d: number, x: number, y: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.ghostMat!);
      mesh.position.set(x, y, 0);
      group.add(mesh);
    };
    const bike = wheelCount === 2;
    if (bike) {
      block(1, 0.26, 0.24, 0, 0.1);
      block(0.3, 0.62, 0.34, -0.14, 0.52);
      block(0.24, 0.24, 0.26, 0, 0.92);
      block(0.1, 0.5, 0.5, 0.52, 0.34);
    } else {
      block(2.05, 0.42, 0.82, 0, 0);
      block(0.78, 0.46, 0.74, -0.18, 0.4);
      block(0.52, 0.22, 0.76, 0.78, 0.08);
    }
    for (const x of [0.72, -0.72]) {
      for (const z of bike ? [0] : [0.4, -0.4]) {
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
    if (this.water) {
      let minY = heightAt(x, this.chunkSeed, this.biome, this.mode);
      for (let dx = -16; dx <= 40; dx += 4) {
        minY = Math.min(minY, heightAt(x + dx, this.chunkSeed, this.biome, this.mode));
      }
      this.water.position.set(x + 10, minY - 1.35, 0);
    }
  }

  render(camera: THREE.Camera): void {
    this.backdrop.follow(camera);
    if (this.coldShaders) this.warmShaders(camera);
    else this.renderer.render(this.scene, camera);
  }

  /**
   * Draws one speck of each late material with the first frame. Otherwise the first event zone,
   * puddle, or coin of a run compiles its shader while the player is driving.
   */
  private warmShaders(camera: THREE.Camera): void {
    this.coldShaders = false;
    const speck = this.coloredBox(0.001, 0.001, 0.001, 0, 0, 0, new THREE.Color(0xffffff));
    const group = new THREE.Group();
    const instanced = new THREE.InstancedMesh(speck, this.coinMat, 1);
    instanced.setMatrixAt(0, new THREE.Matrix4());
    group.add(instanced);
    const tinted = new THREE.InstancedMesh(speck, this.itemMat, 1);
    tinted.setMatrixAt(0, new THREE.Matrix4());
    tinted.setColorAt(0, new THREE.Color(0xffffff));
    group.add(tinted);
    for (const material of [this.itemMat, this.eventMat, this.shoulderMat, this.terrainMat, this.logMat, this.puddleMat, this.waterMat, this.speedLines.mesh.material as THREE.Material]) {
      group.add(new THREE.Mesh(speck, material));
    }
    group.traverse((obj) => {
      obj.frustumCulled = false;
    });
    group.position.copy(camera.position);
    this.scene.add(group);
    this.renderer.render(this.scene, camera);
    this.scene.remove(group);
    instanced.dispose();
    tinted.dispose();
    speck.dispose();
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
    this.scene.remove(this.coinInstances, this.fuelInstances, this.itemInstances, this.cacheInstances);
    for (const mesh of [this.itemInstances, this.cacheInstances]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.clearMarks();
    this.itemMat.dispose();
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
    this.disposeGhost();
    if (this.water) {
      this.water.geometry.dispose();
      this.water = null;
    }
    this.clearEvents();
    this.backdrop.dispose();
    this.shoulderMat.dispose();
    this.postGeo.dispose();
    this.postMat.dispose();
    this.eventMat.dispose();
    this.clearGoals();
    this.goalSignGeo.dispose();
    for (const material of this.goalSigns.values()) {
      material.map?.dispose();
      material.dispose();
    }
    this.goalSigns.clear();
    this.sun.shadow.map?.dispose();
    this.particles.dispose();
    this.speedLines.dispose();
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
    this.landmarkCabin.dispose();
    this.landmarkRoof.dispose();
    this.landmarkPole.dispose();
    this.landmarkFall.dispose();
    this.landmarkPool.dispose();
    this.landmarkMat.dispose();
    this.landmarkRoofMat.dispose();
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
            : obstacle.kind === 'ramp'
              ? makeRampGeometry(obstacle)
              : obstacle.kind === 'jump'
                ? makeJumpGeometry(obstacle)
              : new THREE.BoxGeometry(obstacle.hx * 2, Math.max(0.12, obstacle.hy * 2), obstacle.hz * 2);
      collider = new THREE.Mesh(geometry, this.colliderMat);
      if (obstacle.kind === 'log' || (obstacle.kind === 'rock' && obstacle.hz > obstacle.radius + 0.05)) {
        collider.rotation.x = Math.PI / 2;
      }
      this.scene.add(collider);
      this.obstacleColliders.set(obstacle.id, collider);
    }
    // Ramp and jump geometry is already in world space.
    if (obstacle.kind !== 'ramp' && obstacle.kind !== 'jump') collider.position.set(obstacle.x, obstacle.y, obstacle.z);
  }

  private releaseChunk(chunk: ChunkView): void {
    if (chunk.collider) {
      this.scene.remove(chunk.collider);
      chunk.collider = null;
    }
    this.scene.remove(chunk.mesh, chunk.extras);
    chunk.mesh.geometry.dispose();
    this.disposeExtras(chunk.extras);
  }

  private disposeExtras(extras: THREE.Group): void {
    const shared = new Set<THREE.BufferGeometry>([
      this.trunkGeo,
      this.leafGeo,
      this.rockGeo,
      this.postGeo,
      this.landmarkCabin,
      this.landmarkRoof,
      this.landmarkPole,
      this.landmarkFall,
      this.landmarkPool,
    ]);
    extras.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (obj instanceof THREE.Mesh && !shared.has(obj.geometry)) obj.geometry.dispose();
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
    this.particles.setColor(biome === 'snow' ? 0xe8f1f6 : biome === 'desert' ? 0xd8b06a : biome === 'jungle' ? 0x5a4a28 : biome === 'volcanic' ? 0x6a625c : 0x8a6a3a);
    this.backdrop.setLook(biome, look);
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
      this.disposeExtras(chunk.extras);
      const extras = this.buildDecorations(chunk.index, this.chunkSeed, this.biome, this.mode);
      extras.add(
        this.buildShoulder(chunk.index, this.chunkSeed, this.biome, this.mode),
        this.buildPosts(chunk.index, this.chunkSeed, this.biome, this.mode),
      );
      this.scene.add(extras);
      chunk.extras = extras;
    }
  }

  /** Ground from the track edge out to the haze. It follows the track height near the road and a smoothed one far away. */
  private buildShoulder(chunkIndex: number, seed: number, biome: BiomeId, mode: ModeId): THREE.Mesh {
    const startX = chunkIndex * 24;
    const xs = Array.from({ length: CHUNK_SEGMENTS_X + 1 }, (_, i) => startX + (i / CHUNK_SEGMENTS_X) * 24);
    // The course starts at 0, but the camera sees behind the start line.
    if (chunkIndex === 0) for (let x = -4; x >= -84; x -= 8) xs.unshift(x);
    const grass = BIOMES[biome].grass;
    const dirt = new THREE.Color(BIOMES[biome].dirt);
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    // z, drop below the track, height noise, share of smoothed height, share of dirt colour
    const rows: Array<[number, number, number, number, number]>[] = [
      [
        [TRACK_HALF_WIDTH, 0, 0, 0, 0.55],
        [6.4, 0.12, 0.08, 0, 0.1],
        [SHOULDER_OUTER, 0.9, 0.3, 0.2, 0],
        [26, 4.5, 0.8, 0.7, 0],
      ],
      [
        [-TRACK_HALF_WIDTH, 0, 0, 0, 0.55],
        [-6.4, 0.06, 0.1, 0, 0.1],
        [-SHOULDER_OUTER, 0.3, 0.55, 0.3, 0],
        [-20, 0.9, 1.5, 0.75, 0],
        [-36, 2.6, 2.6, 1, 0.1],
        [-62, 7, 3.4, 1, 0.2],
      ],
    ];
    for (const side of rows) {
      const base = positions.length / 3;
      for (let ix = 0; ix < xs.length; ix += 1) {
        const x = xs[ix]!;
        const column = Math.round(x);
        const y = heightAt(x, seed, biome, mode);
        const smooth =
          (y + heightAt(Math.max(0, x - 9), seed, biome, mode) + heightAt(x + 9, seed, biome, mode) +
            heightAt(Math.max(0, x - 18), seed, biome, mode) + heightAt(x + 18, seed, biome, mode)) / 5;
        for (const [z, drop, noise, blend, soil] of side) {
          // Neighbouring columns share a noise value in pairs, which leaves broad facets instead of spikes.
          const pair = Math.floor(column / 3);
          const step = (column % 3) / 3;
          const row = Math.round(z * 10);
          const wobble = (hash2(pair, row + seed) * (1 - step) + hash2(pair + 1, row + seed) * step - 0.5) * 2;
          positions.push(x, y + (smooth - y) * blend - drop + wobble * noise, z);
          const shade = 0.84 + hash2(column, row + 7) * 0.24;
          colors.push(
            (grass[0] * (1 - soil) + dirt.r * soil) * shade,
            (grass[1] * (1 - soil) + dirt.g * soil) * shade,
            (grass[2] * (1 - soil) + dirt.b * soil) * shade,
          );
        }
      }
      const depth = side.length;
      for (let ix = 0; ix < xs.length - 1; ix += 1) {
        for (let iz = 0; iz < depth - 1; iz += 1) {
          const a = base + ix * depth + iz;
          const b = a + depth;
          if (side === rows[0]) indices.push(a, a + 1, b, b, a + 1, b + 1);
          else indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }
    this.addRoadside(chunkIndex, seed, biome, mode, positions, colors, indices);
    if (chunkIndex === 0) {
      const base = positions.length / 3;
      const y = heightAt(0, seed, biome, mode);
      for (const x of [-84, 0]) {
        for (const z of [-TRACK_HALF_WIDTH, TRACK_HALF_WIDTH]) {
          positions.push(x, y, z);
          colors.push(dirt.r * 0.5 + grass[0] * 0.5, dirt.g * 0.5 + grass[1] * 0.5, dirt.b * 0.5 + grass[2] * 0.5);
        }
      }
      indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, this.shoulderMat);
  }

  /**
   * Tufts, reeds, and stones beside the road, and loose patches on it. The ones between the road and the camera pass about
   * twice as fast as the road, which is what the eye reads as speed. They stay under the line of sight to the vehicle and
   * belong to the shoulder mesh, so they cost no draw call.
   */
  private addRoadside(chunkIndex: number, seed: number, biome: BiomeId, mode: ModeId, positions: number[], colors: number[], indices: number[]): void {
    const density = QUALITY[this.quality].decorations;
    const grass = BIOMES[biome].grass;
    const dirt = new THREE.Color(BIOMES[biome].dirt);
    const rocky = biome === 'desert' || biome === 'volcanic';
    const start = chunkIndex * CHUNK_LENGTH;
    const add = (points: number[], shade: number, soil: number, tips = true) => {
      const at = positions.length / 3;
      positions.push(...points);
      for (let i = 0; i < points.length / 3; i += 1) {
        // Lighter tips keep a tuft apart from the ground behind it.
        const light = shade * (i % 3 === 2 && tips ? 1.9 : 1);
        colors.push((grass[0] * (1 - soil) + dirt.r * soil) * light, (grass[1] * (1 - soil) + dirt.g * soil) * light, (grass[2] * (1 - soil) + dirt.b * soil) * light);
        indices.push(at + i);
      }
    };
    const tufts = Math.round(46 * density);
    for (let i = 0; i < tufts; i += 1) {
      const pick = hash2(chunkIndex * 41 + i, seed + 811);
      const x = start + ((i + pick) / tufts) * CHUNK_LENGTH;
      const near = i % 3 !== 2;
      if (near && this.calm) continue;
      const depth = hash2(chunkIndex * 43 + i, seed + 821);
      const z = near ? 5 + depth * 4.2 : -(4.9 + depth * 3);
      const y = heightAt(x, seed, biome, mode) - (near ? 0.1 + Math.max(0, z - 6.4) * 0.17 : 0.1);
      const size = 0.75 + hash2(chunkIndex * 47 + i, seed + 823) * 0.75;
      const high = (rocky ? 0.34 : biome === 'snow' ? 0.42 : 0.6) * size;
      const wide = (rocky ? 0.32 : 0.09) * size;
      for (let blade = 0; blade < (rocky ? 2 : 3); blade += 1) {
        const lean = (blade - 1) * 0.2 * size + (pick - 0.5) * 0.12;
        const dx = (blade - 1) * 0.11 * size;
        add([x + dx - wide, y, z, x + dx + wide, y, z + 0.04, x + dx + lean, y + high * (blade === 1 ? 1.2 : 0.9), z], i % 2 ? 0.5 : 1.25, rocky ? 0.75 : 0.05);
      }
    }
    // Ruts and scuffs on the track itself, flat on the slope.
    const scuffs = this.calm ? 0 : Math.round(16 * density);
    for (let i = 0; i < scuffs; i += 1) {
      const pick = hash2(chunkIndex * 53 + i, seed + 827);
      const x = start + ((i + pick) / scuffs) * (CHUNK_LENGTH - 1.6);
      const z = 1.1 + hash2(chunkIndex * 59 + i, seed + 829) * 2.7;
      const long = 0.5 + pick;
      const wide = 0.05 + pick * 0.1;
      const a = heightAt(x, seed, biome, mode) + 0.025;
      const b = heightAt(x + long, seed, biome, mode) + 0.025;
      // Faint, so that nobody takes a rut for something to avoid.
      const shade = i % 2 ? 0.84 : 1.12;
      add([x, a, z - wide, x, a, z + wide, x + long, b, z + wide, x, a, z - wide, x + long, b, z + wide, x + long, b, z - wide], shade, 0.4, false);
    }
  }

  /** Painted marker posts along both edges. They show speed and where the drivable track ends. */
  private buildPosts(chunkIndex: number, seed: number, biome: BiomeId, mode: ModeId): THREE.InstancedMesh {
    const posts = new THREE.InstancedMesh(this.postGeo, this.postMat, 8);
    const dummy = new THREE.Object3D();
    const amber = new THREE.Color(0xe8b423);
    const white = new THREE.Color(0xf3ead4);
    for (let i = 0; i < 4; i += 1) {
      const x = chunkIndex * CHUNK_LENGTH + 3 + i * 6;
      const y = heightAt(x, seed, biome, mode) + 0.26;
      for (const side of [0, 1]) {
        dummy.position.set(x, y, side ? TRACK_HALF_WIDTH + 0.25 : -TRACK_HALF_WIDTH - 0.25);
        dummy.updateMatrix();
        posts.setMatrixAt(i * 2 + side, dummy.matrix);
        posts.setColorAt(i * 2 + side, i % 2 ? white : amber);
      }
    }
    return posts;
  }

  /** Paints the reduced-grip zone on the track and puts a warning board on each side before it. */
  setEvents(events: CourseEvent[], seed: number, biome: BiomeId, mode: ModeId): void {
    this.clearEvents();
    if (events.length === 0) return;
    const group = new THREE.Group();
    const [base, accent] = EVENT_COLORS[biome].map((hex) => new THREE.Color(hex)) as [THREE.Color, THREE.Color];
    const dark = new THREE.Color(0x14181a);
    const amber = new THREE.Color(0xe8b423);
    for (const event of events) {
      const positions: number[] = [];
      const colors: number[] = [];
      for (let x = event.startX; x < event.endX; x += 1) {
        const y0 = heightAt(x, seed, biome, mode) + 0.025;
        const y1 = heightAt(x + 1, seed, biome, mode) + 0.025;
        const z = TRACK_HALF_WIDTH;
        positions.push(x, y0, -z, x, y0, z, x + 1, y1, -z, x + 1, y1, -z, x, y0, z, x + 1, y1, z);
        const tone = base.clone().lerp(accent, biome === 'countryside' ? Math.round(x) % 2 : hash2(Math.round(x), seed));
        for (let i = 0; i < 6; i += 1) colors.push(tone.r, tone.g, tone.b);
      }
      const zone = new THREE.BufferGeometry();
      zone.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      zone.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      zone.computeVertexNormals();
      group.add(new THREE.Mesh(zone, this.eventMat));

      const boardX = event.startX - 5;
      const boardY = heightAt(boardX, seed, biome, mode);
      const parts: THREE.BufferGeometry[] = [];
      for (const z of [-TRACK_HALF_WIDTH - 0.6, TRACK_HALF_WIDTH + 0.6]) {
        parts.push(this.coloredBox(0.12, 1.1, 0.12, 0, 0.55, z, dark));
        for (let i = 0; i < 4; i += 1) parts.push(this.coloredBox(0.08, 0.5, 0.27, 0, 1.3, z - 0.41 + i * 0.27, i % 2 ? dark : amber));
      }
      const boards = mergeGeometries(parts, false);
      for (const part of parts) part.dispose();
      const mesh = new THREE.Mesh(boards, this.eventMat);
      mesh.position.set(boardX, boardY, 0);
      group.add(mesh);
    }
    this.eventGroup = group;
    this.scene.add(group);
  }

  /** A gate, a painted road edge, and a roadside sign for every goal. Hazards already have their own boards. */
  setGoals(encounters: Encounter[], seed: number, biome: BiomeId, mode: ModeId): void {
    this.clearGoals();
    const group = new THREE.Group();
    const dark = new THREE.Color(0x14181a);
    for (const encounter of encounters) {
      if (encounter.kind === 'hazard') continue;
      const color = new THREE.Color(GOAL_COLORS[encounter.kind]);
      const baseY = heightAt(encounter.startX, seed, biome, mode);
      const parts: THREE.BufferGeometry[] = [];
      for (const gateX of [encounter.startX, encounter.endX]) {
        const dx = gateX - encounter.startX;
        const dy = heightAt(gateX, seed, biome, mode) - baseY;
        const half = TRACK_HALF_WIDTH + 0.3;
        for (const z of [-half, half]) {
          parts.push(this.coloredBox(0.16, z < 0 ? 4.2 : 1.1, 0.16, dx, dy + (z < 0 ? 2.1 : 0.55), z, dark));
          parts.push(this.coloredBox(0.22, 0.4, 0.22, dx, dy + (z < 0 ? 4 : 1), z, color));
        }
        parts.push(this.coloredBox(0.34, 0.03, half * 2, dx, dy + 0.05, 0, color));
      }
      const length = encounter.endX - encounter.startX;
      const jump = encounter.kind === 'stunt' ? 18 : 0;
      for (let dx = 2 + jump; dx < length - 1; dx += 3) {
        const dy = heightAt(encounter.startX + dx, seed, biome, mode) - baseY;
        for (const z of [-TRACK_HALF_WIDTH + 0.2, TRACK_HALF_WIDTH - 0.2]) parts.push(this.coloredBox(1.4, 0.03, 0.22, dx, dy + 0.06, z, color));
      }
      const mesh = new THREE.Mesh(mergeParts(parts), this.eventMat);
      mesh.position.set(encounter.startX, baseY, 0);
      group.add(mesh);

      const material = this.goalSigns.get(encounter.kind) ?? makeGoalSign(encounter.kind);
      this.goalSigns.set(encounter.kind, material);
      const sign = new THREE.Mesh(this.goalSignGeo, material);
      sign.position.set(encounter.startX + 1.9, baseY + 3.5, -TRACK_HALF_WIDTH - 0.3);
      group.add(sign);
    }
    this.goalGroup = group;
    this.scene.add(group);
  }

  setMarks(marks: CourseMark[], seed: number, biome: BiomeId, mode: ModeId): void {
    this.clearMarks();
    if (marks.length === 0) return;
    const group = new THREE.Group();
    const dark = new THREE.Color(0x14181a);
    const light = new THREE.Color(0xf3ead7);
    for (const mark of marks) {
      const x = mark.kind === 'zone' ? mark.startX : mark.x;
      const baseY = heightAt(x, seed, biome, mode);
      const parts: THREE.BufferGeometry[] = [];
      if (mark.kind === 'zone') {
        const green = new THREE.Color(0x63c06a);
        // Short planks follow the ground, so the painted landing never floats over a dip.
        for (let dx = 0; dx < mark.endX - mark.startX; dx += 2) {
          const dy = heightAt(x + dx, seed, biome, mode) - baseY + 0.07;
          const edge = dx < 2 || dx + 2 >= mark.endX - mark.startX;
          for (const z of [-TRACK_HALF_WIDTH + 0.25, TRACK_HALF_WIDTH - 0.25]) parts.push(this.coloredBox(1.5, 0.05, 0.4, dx, dy, z, green));
          if (edge || (dx / 2) % 3 === 0) parts.push(this.coloredBox(0.5, 0.04, TRACK_HALF_WIDTH * 2 - 0.9, dx, dy, 0, edge ? light : green));
        }
      } else if (mark.kind === 'gate') {
        const color = new THREE.Color(mark.color);
        for (const z of [-mark.half, mark.half]) {
          const low = z > 0;
          parts.push(this.coloredBox(0.18, low ? 1.2 : 4.4, 0.18, 0, low ? 0.6 : 2.2, z, dark));
          parts.push(this.coloredBox(0.3, 0.5, 0.3, 0, low ? 1.1 : 4.2, z, color));
        }
        parts.push(this.coloredBox(0.5, 0.05, mark.half * 2, 0, 0.07, 0, color));
        parts.push(this.coloredBox(1.5, 0.75, 0.08, 0.85, 3.7, -mark.half, color));
      } else if (mark.kind === 'fork') {
        const z = -TRACK_HALF_WIDTH - 0.5;
        parts.push(this.coloredBox(0.16, 4.4, 0.16, 0, 2.2, z, dark));
        [0x5fbf72, 0xff7a2e, 0x4fb4e6].forEach((hex, i) => {
          parts.push(this.coloredBox(1.7, 0.5, 0.1, 0.75, 4 - i * 0.68, z + 0.1, new THREE.Color(hex)));
          parts.push(this.coloredBox(0.36, 0.3, 0.1, 1.75, 4 - i * 0.68, z + 0.1, light));
        });
      } else if (mark.kind === 'relic') {
        const gem = new THREE.OctahedronGeometry(0.5, 0);
        gem.translate(0, mark.y - baseY, 0);
        const count = gem.getAttribute('position').count;
        const gold = new THREE.Color(0xf0c43a);
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i += 1) gold.toArray(colors, i * 3);
        gem.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        parts.push(gem);
        parts.push(this.coloredBox(0.08, 0.08, 1.5, 0, mark.y - baseY, 0, light), this.coloredBox(1.5, 0.08, 0.08, 0, mark.y - baseY, 0, light));
      } else {
        const chest = this.chestGeometry(true);
        chest.translate(0, 0.4, -1.5);
        parts.push(chest);
      }
      const mesh = new THREE.Mesh(mergeParts(parts), this.eventMat);
      mesh.position.set(x, baseY, 0);
      group.add(mesh);
    }
    this.markGroup = group;
    this.scene.add(group);
  }

  private clearMarks(): void {
    if (!this.markGroup) return;
    this.scene.remove(this.markGroup);
    this.markGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    this.markGroup = null;
  }

  /** A box in the colour of its item, held by a dark frame. */
  private itemGeometry(): THREE.BufferGeometry {
    const white = new THREE.Color(0xffffff);
    const dark = new THREE.Color(0x24282b);
    const parts = [this.coloredBox(0.62, 0.62, 0.62, 0, 0, 0, white)];
    for (const a of [-0.31, 0.31]) {
      for (const b of [-0.31, 0.31]) {
        parts.push(this.coloredBox(0.74, 0.1, 0.1, 0, a, b, dark), this.coloredBox(0.1, 0.74, 0.1, a, 0, b, dark), this.coloredBox(0.1, 0.1, 0.74, a, b, 0, dark));
      }
    }
    return mergeParts(parts);
  }

  private chestGeometry(open: boolean): THREE.BufferGeometry {
    const wood = new THREE.Color(0x8a5a30);
    const gold = new THREE.Color(0xf0c43a);
    const parts = [
      this.coloredBox(1.05, 0.5, 0.66, 0, 0, 0, wood),
      this.coloredBox(0.12, 0.56, 0.72, -0.34, 0, 0, gold),
      this.coloredBox(0.12, 0.56, 0.72, 0.34, 0, 0, gold),
      open ? this.coloredBox(1.05, 0.5, 0.14, 0, 0.46, -0.34, wood) : this.coloredBox(1.1, 0.2, 0.72, 0, 0.34, 0, wood),
      this.coloredBox(open ? 0.8 : 0.2, 0.16, open ? 0.46 : 0.76, 0, open ? 0.24 : 0.24, 0, gold),
    ];
    return mergeParts(parts);
  }

  private clearGoals(): void {
    if (!this.goalGroup) return;
    this.scene.remove(this.goalGroup);
    this.goalGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry !== this.goalSignGeo) obj.geometry.dispose();
    });
    this.goalGroup = null;
  }

  private clearEvents(): void {
    if (!this.eventGroup) return;
    this.scene.remove(this.eventGroup);
    this.eventGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    this.eventGroup = null;
  }

  private buildDecorations(chunkIndex: number, seed: number, biome: BiomeId, mode: ModeId): THREE.Group {
    const group = new THREE.Group();
    const density = QUALITY[this.quality].decorations;
    const count = Math.max(1, Math.round((biome === 'desert' || biome === 'volcanic' ? 8 : 12) * density));
    const start = chunkIndex * 24;
    const dummy = new THREE.Object3D();
    if (biome === 'desert' || biome === 'volcanic') {
      const rocks = new THREE.InstancedMesh(this.rockGeo, this.rockMat, count);
      for (let i = 0; i < count; i += 1) {
        const x = start + 2 + hash2(chunkIndex * 9 + i, seed + 60) * 20;
        const near = i % 4 === 3;
        const spread = hash2(chunkIndex + i, seed + 62);
        const z = near ? 6.2 + spread * 1.4 : -(5.9 + spread * spread * 22);
        const y = heightAt(x, seed, biome, mode) - Math.max(0, -z - 11) * 0.05;
        const scale = near ? 0.35 + spread * 0.3 : 0.8 + hash2(i + chunkIndex, seed + 63) * (1 + spread * 2);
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
      // Trees stand on the far side only. In front of the camera they used to hide the vehicle.
      const near = i % 5 === 4;
      const spread = hash2(chunkIndex + i, seed + 62);
      const z = near ? 6.2 + spread * 1.4 : -(6.3 + spread * spread * 24);
      const y = heightAt(x, seed, biome, mode) - Math.max(0, -z - 11) * 0.06;
      const scale = near ? 0.28 + spread * 0.16 : 0.25 + spread * 0.7 + (biome === 'snow' ? 0.95 : biome === 'jungle' ? 1.15 : 0.8) + hash2(i + chunkIndex, seed + 63) * 0.5;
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
    const z = -9.4 - hash2(chunkIndex, seed + 92) * 3;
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
