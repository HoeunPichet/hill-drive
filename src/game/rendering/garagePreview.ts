import * as THREE from 'three';
import { VEHICLES, paintColor } from '../../shared/config';
import type { AccessoryId, BiomeId, PaintId, TimeOfDay, VehicleId, WheelStyleId } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { hash2 } from '../terrain/rng';
import { atmosphereFor } from './atmosphere';
import { Backdrop } from './backdrop';
import { VehicleView } from './vehicleView';

const FOV = 32;
const HERO_YAW = 0.5;

export class GaragePreview {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 420);
  private view: VehicleView | null = null;
  private raf = 0;
  private running = false;
  private last = 0;
  private canvas: HTMLCanvasElement | null = null;
  private workshop: THREE.Group | null = null;
  private road: THREE.Group | null = null;
  private roadKey = '';
  private backdrop: Backdrop | null = null;
  private readonly hemi = new THREE.HemisphereLight(0xd7efff, 0x3d5240, 1.15);
  private readonly sun = new THREE.DirectionalLight(0xfff1c9, 1.9);
  private shown = '';
  private readonly centre = new THREE.Vector3();
  private radius = 1.6;
  private floorY = -0.9;
  private heroOffset = false;
  private clock = 0;
  private dragging = false;
  private lastX = 0;
  private yaw = HERO_YAW;
  private reducedMotion = false;
  private resizeObserver: ResizeObserver | null = null;

  mount(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.position.set(-4.2, 8.4, 6.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.normalBias = 0.03;
    const fill = new THREE.DirectionalLight(0xe8b423, 0.4);
    fill.position.set(5.2, 2.6, -3.6);
    const rim = new THREE.DirectionalLight(0xbfe0ff, 0.6);
    rim.position.set(0.4, 3.2, -5.4);
    this.scene.add(this.hemi, this.sun, fill, rim);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerUp);
    window.addEventListener('resize', this.resize);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
  }

  /** Indoor bay for the garage. */
  setWorkshop(): void {
    if (this.workshop) return;
    this.workshop = this.buildWorkshop();
    this.workshop.position.y = this.floorY;
    this.scene.background = new THREE.Color(0x0e1513);
    this.scene.fog = new THREE.Fog(0x0e1513, 9, 20);
    this.scene.add(this.workshop);
  }

  /** Outdoor stage in the chosen environment. `hero` moves the vehicle aside so a menu can sit next to it. */
  setRoad(biome: BiomeId, timeOfDay: TimeOfDay, hero = false): void {
    this.heroOffset = hero;
    const key = `${biome}:${timeOfDay}`;
    if (key !== this.roadKey) {
      this.roadKey = key;
      const look = atmosphereFor(biome, timeOfDay, false);
      this.backdrop ??= new Backdrop();
      this.backdrop.setLook(biome, look);
      this.scene.add(this.backdrop.group);
      this.scene.fog = new THREE.Fog(look.fog, 16, 92);
      this.hemi.color.setHex(look.hemiSky);
      this.hemi.groundColor.setHex(look.hemiGround);
      this.hemi.intensity = look.hemiIntensity * 1.15;
      this.sun.color.setHex(look.sunColor);
      this.sun.intensity = look.sunIntensity * 1.3;
      this.disposeGroup(this.road);
      this.road = this.buildRoad(biome);
      this.road.position.y = this.floorY;
      this.scene.add(this.road);
    }
    this.frameVehicle();
  }

  show(vehicleId: VehicleId, paint: PaintId, wheels: WheelStyleId, accessory: AccessoryId = 'none', trophies: readonly string[] = []): void {
    const key = `${vehicleId}:${paint}:${wheels}:${accessory}:${trophies.join()}`;
    if (key === this.shown) return;
    this.shown = key;
    if (this.view) {
      this.scene.remove(this.view.group);
      this.view.dispose();
    }
    const tuning = { ...VEHICLES[vehicleId], color: paintColor(VEHICLES[vehicleId], paint) };
    this.view = new VehicleView(tuning, paint, wheels, 'high', { accessory, headlights: false });
    const box = new THREE.Box3().setFromObject(this.view.group);
    box.getCenter(this.centre);
    this.radius = box.getSize(new THREE.Vector3()).length() / 2;
    this.floorY = box.min.y;
    if (this.workshop) this.workshop.position.y = this.floorY;
    if (this.road) this.road.position.y = this.floorY;
    this.view.group.rotation.y = this.yaw;
    this.scene.add(this.view.group);
    this.setShelf(trophies);
    this.frameVehicle();
  }

  /** Fits the whole vehicle, wheels included, whatever the shape of the canvas. */
  private frameVehicle(): void {
    const aspect = this.camera.aspect;
    const vertical = THREE.MathUtils.degToRad(FOV) / 2;
    const horizontal = Math.atan(Math.tan(vertical) * aspect);
    const wide = this.heroOffset && aspect > 1.05;
    const room = this.heroOffset ? (wide ? 1.22 : 1.3) : 1.02;
    const distance = (this.radius * room) / Math.sin(Math.min(vertical, horizontal));
    const lift = this.road ? 0.13 : 0.24;
    this.camera.position.set(0, this.centre.y + distance * lift, distance);
    this.camera.lookAt(0, this.centre.y, 0);
    const width = this.canvas?.clientWidth || 320;
    const height = this.canvas?.clientHeight || 180;
    const shiftX = wide ? -width * 0.19 : 0;
    const shiftY = this.heroOffset ? (wide ? -height * 0.1 : height * 0.16) : 0;
    this.camera.setViewOffset(width, height, shiftX, shiftY, width, height);
  }

  private buildRoad(biome: BiomeId): THREE.Group {
    const group = new THREE.Group();
    const def = BIOMES[biome];
    const grass = new THREE.Color(...def.grass);
    const dirt = new THREE.Color(def.dirt).lerp(grass, 0.25);
    const ground = new THREE.PlaneGeometry(180, 120, 60, 40);
    ground.rotateX(-Math.PI / 2);
    const flat = ground.toNonIndexed();
    ground.dispose();
    const position = flat.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    const tone = new THREE.Color();
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const z = position.getZ(i) - 30;
      const away = Math.max(0, Math.abs(z) - 4);
      const bump = (hash2(Math.round(x), Math.round(z)) - 0.35) * Math.min(1, away / 9);
      position.setXYZ(i, x, bump * 2.1 - 0.06, z);
      const shade = 0.86 + hash2(Math.round(x) + 9, Math.round(z) + 3) * 0.22;
      tone.copy(grass).multiplyScalar(shade);
      colors.set([tone.r, tone.g, tone.b], i * 3);
    }
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    flat.computeVertexNormals();
    const land = new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ vertexColors: true }));
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(180, 5.4), new THREE.MeshLambertMaterial({ color: dirt }));
    strip.rotation.x = -Math.PI / 2;
    land.receiveShadow = true;
    strip.receiveShadow = true;
    group.add(land, strip);

    const posts = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.1, 0.55, 0.1),
      new THREE.MeshLambertMaterial({ color: 0xe8b423 }),
      16,
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 16; i += 1) {
      dummy.position.set((i - 7.5) * 4.2, 0.25, -2.9);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
    }
    group.add(posts);

    const barren = biome === 'desert' || biome === 'volcanic';
    const count = barren ? 24 : 46;
    const crown = new THREE.InstancedMesh(
      barren ? new THREE.DodecahedronGeometry(0.7, 0) : new THREE.ConeGeometry(1.15, 3, 6),
      new THREE.MeshLambertMaterial({ color: barren ? def.decorTrunk : def.decorLeaf, flatShading: true }),
      count,
    );
    const trunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.16, 0.22, 1, 5),
      new THREE.MeshLambertMaterial({ color: def.decorTrunk }),
      barren ? 0 : count,
    );
    for (let i = 0; i < count; i += 1) {
      const x = (hash2(i, 71) - 0.5) * 84;
      const z = -13 - hash2(i, 72) * 40;
      const scale = 0.7 + hash2(i, 73) * 0.8;
      dummy.scale.setScalar(scale);
      dummy.position.set(x, barren ? 0.3 * scale : 2.2 * scale, z);
      dummy.updateMatrix();
      crown.setMatrixAt(i, dummy.matrix);
      if (!barren) {
        dummy.position.y = 0.45 * scale;
        dummy.updateMatrix();
        trunk.setMatrixAt(i, dummy.matrix);
      }
    }
    group.add(crown, trunk);
    return group;
  }

  private disposeGroup(group: THREE.Group | null): void {
    if (!group) return;
    const materials = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      obj.geometry.dispose();
      materials.add(obj.material as THREE.Material);
    });
    for (const material of materials) material.dispose();
    this.scene.remove(group);
  }

  private buildWorkshop(): THREE.Group {
    const group = new THREE.Group();
    const lambert = (color: number) => new THREE.MeshLambertMaterial({ color });
    const add = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const wall = lambert(0x24332c);
    const panel = lambert(0x2f4238);
    const steel = lambert(0x8d9096);
    const dark = lambert(0x171d1b);
    const red = lambert(0xa83e22);
    const amber = lambert(0xe8b423);
    const floor = add(24, 0.1, 16, 0, -0.05, 0, new THREE.MeshStandardMaterial({ color: 0x3a4540, roughness: 0.62, metalness: 0.1 }));
    floor.receiveShadow = true;
    add(24, 7, 0.2, 0, 3.5, -4.6, wall);
    for (let i = -5; i <= 5; i += 1) add(0.08, 7, 0.08, i * 2.1, 3.5, -4.46, panel);
    add(24, 0.28, 0.06, 0, 1.25, -4.46, amber);
    // Painted bay
    for (const x of [-2.5, 2.5]) add(0.1, 0.012, 5, x, 0.006, 0.2, amber);
    add(5.1, 0.012, 0.1, 0, 0.006, -2.3, amber);
    // Tool chest
    add(1.5, 1.15, 0.7, -3.3, 0.62, -3.7, red);
    for (let i = 0; i < 4; i += 1) add(1.3, 0.04, 0.04, -3.3, 0.28 + i * 0.25, -3.33, steel);
    // Pegboard with tools
    add(2.2, 1.1, 0.06, -3.3, 2.35, -4.42, dark);
    for (let i = 0; i < 6; i += 1) add(0.07, 0.35 + (i % 3) * 0.16, 0.05, -4.1 + i * 0.32, 2.35, -4.36, steel);
    // Tyre rack
    add(2.3, 0.07, 0.6, 3.4, 0.5, -3.8, steel);
    add(2.3, 0.07, 0.6, 3.4, 1.5, -3.8, steel);
    for (const x of [2.3, 4.5]) add(0.08, 2, 0.6, x, 1, -3.8, steel);
    const tyre = new THREE.TorusGeometry(0.3, 0.12, 8, 18);
    for (let i = 0; i < 6; i += 1) {
      const mesh = new THREE.Mesh(tyre, dark);
      mesh.position.set(2.75 + (i % 3) * 0.65, i < 3 ? 0.95 : 1.95, -3.75);
      group.add(mesh);
    }
    // Light bars
    const lamp = new THREE.MeshBasicMaterial({ color: 0xfff3d6, fog: false });
    for (const x of [-3.2, 0, 3.2]) add(1.9, 0.07, 0.12, x, 3.5, -4.3, lamp);
    return group;
  }

  /** The Summit Cup stands in the middle of the tool chest, smaller cups for other trophies beside it. */
  private setShelf(trophies: readonly string[]): void {
    if (!this.workshop) return;
    const existing = this.workshop.getObjectByName('trophies');
    if (existing instanceof THREE.Group) {
      this.workshop.remove(existing);
      const parts = new Set<THREE.BufferGeometry | THREE.Material>();
      existing.traverse((obj) => {
        if (obj instanceof THREE.Mesh) parts.add(obj.geometry).add(obj.material as THREE.Material);
      });
      for (const part of parts) part.dispose();
    }
    if (trophies.length === 0) return;
    const gold = new THREE.MeshStandardMaterial({ color: 0xf0bf3a, roughness: 0.28, metalness: 0.55, emissive: 0x4a3406 });
    const stone = new THREE.MeshLambertMaterial({ color: 0x1c2421 });
    // One turned profile: foot, stem, and an open bowl with a rim.
    const profile = [[0, 0], [0.17, 0], [0.17, 0.05], [0.05, 0.1], [0.04, 0.24], [0.08, 0.28], [0.2, 0.42], [0.25, 0.62], [0.27, 0.64], [0.23, 0.64], [0.17, 0.44], [0, 0.34]];
    const bowl = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 20);
    const handle = new THREE.TorusGeometry(0.12, 0.025, 8, 14, Math.PI);
    const plinth = new THREE.BoxGeometry(0.42, 0.14, 0.42);
    const shelf = new THREE.Group();
    shelf.name = 'trophies';
    const main = trophies.includes('summit-cup');
    const small = Math.min(2, trophies.length - (main ? 1 : 0));
    for (let i = main ? 0 : 1; i <= small; i += 1) {
      const cup = new THREE.Group();
      const left = new THREE.Mesh(handle, gold);
      const right = new THREE.Mesh(handle, gold);
      left.position.set(-0.22, 0.48, 0);
      left.rotation.z = Math.PI / 2;
      right.position.set(0.22, 0.48, 0);
      right.rotation.z = -Math.PI / 2;
      const base = new THREE.Mesh(plinth, stone);
      base.position.y = -0.07;
      cup.add(new THREE.Mesh(bowl, gold), left, right, base);
      cup.scale.setScalar(i === 0 ? 1 : 0.72);
      cup.position.set(i === 0 ? 0 : i === 1 ? -0.5 : 0.5, 0, 0);
      shelf.add(cup);
    }
    shelf.position.set(-3.3, 1.34, -3.55);
    this.workshop.add(shelf);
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

  resize = (): void => {
    if (!this.renderer || !this.canvas) return;
    const width = this.canvas.clientWidth || 320;
    const height = this.canvas.clientHeight || 180;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.frameVehicle();
  };

  dispose(): void {
    this.stop();
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this.onPointerDown);
      this.canvas.removeEventListener('pointermove', this.onPointerMove);
      this.canvas.removeEventListener('pointerup', this.onPointerUp);
      this.canvas.removeEventListener('pointerleave', this.onPointerUp);
    }
    window.removeEventListener('resize', this.resize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.view?.dispose();
    this.view = null;
    this.disposeGroup(this.workshop);
    this.workshop = null;
    this.disposeGroup(this.road);
    this.road = null;
    this.backdrop?.dispose();
    this.backdrop = null;
    this.sun.shadow.map?.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.renderer = null;
  }

  private onPointerDown = (event: PointerEvent): void => {
    this.dragging = true;
    this.lastX = event.clientX;
    this.canvas?.setPointerCapture(event.pointerId);
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.dragging) return;
    this.yaw += (event.clientX - this.lastX) * 0.01;
    this.lastX = event.clientX;
  };

  private onPointerUp = (): void => {
    this.dragging = false;
  };

  private frame = (now: number): void => {
    if (!this.running || !this.renderer) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < 1000 / 30) return;
    this.last = now;
    if (this.view) {
      let sway = 0;
      if (this.road) {
        this.clock += 1 / 30;
        if (!this.reducedMotion) sway = Math.sin(this.clock * 0.35) * 0.16;
      } else if (!this.dragging && !this.reducedMotion) {
        this.yaw += 0.006;
      }
      this.view.group.rotation.y = this.yaw + sway;
    }
    this.backdrop?.follow(this.camera);
    this.renderer.render(this.scene, this.camera);
  };
}
