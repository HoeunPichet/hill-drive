import type RAPIER from '@dimforge/rapier3d-compat';
import {
  CHUNK_LENGTH,
  DEFAULT_SEED,
  HUD_HZ,
  PHYSICS_DT,
  VEHICLES,
  applyUpgrades,
} from '../../shared/config';
import type {
  BiomeId,
  GameEvents,
  HudSnapshot,
  ModeId,
  PerfSnapshot,
  RunResult,
  SaveData,
  VehicleTuning,
} from '../../shared/types';
import { createAudioEngine, type AudioEngine } from '../audio/sfx';
import { collectNearby, pickupsForChunk, type Pickup } from '../gameplay/pickups';
import { settleRun } from '../gameplay/economy';
import {
  applyPickupRewards,
  createRun,
  finalizeRun,
  noteAirVelocity,
  updateRunProgress,
  type RunState,
} from '../gameplay/run';
import { createControls, type ControlBindings } from '../input/controls';
import { medalForTime, MODES } from '../modes/modes';
import { createPhysicsWorld, loadRapier, type RapierModule } from '../physics/rapier';
import {
  applyDrive,
  averageSlip,
  clampVehicleSpeed,
  destroyVehicle,
  groundedCount,
  isGrounded,
  pitchFromPose,
  readPose,
  spawnVehicle,
  upYFromPose,
  type VehicleHandles,
  type VehiclePose,
} from '../physics/vehicle';
import { FollowCamera } from '../rendering/camera';
import { webglAvailable } from '../rendering/quality';
import { interpolatePose, VehicleView } from '../rendering/vehicleView';
import { WorldView } from '../rendering/worldView';
import { BIOMES, recordKey } from '../terrain/biomes';
import { activeChunkIndices, isChunkCountBounded } from '../terrain/chunks';
import { heightAt, isIcyPatch } from '../terrain/height';
import { buildChunkMesh } from '../terrain/mesh';
import { createLifecycle, disposeLifecycle, isSimulating, pauseLifecycle, resumeLifecycle, setHidden, startLifecycle } from './lifecycle';
import { consumeTimestep, createTimestep, resetTimestep } from './timestep';

interface PhysicsChunk {
  index: number;
  body: RAPIER.RigidBody;
}

export interface GameOptions {
  canvas: HTMLCanvasElement;
  save: SaveData;
  seed?: number;
  events: GameEvents;
  showPerf?: boolean;
}

export function courseSeed(base: number, biome: BiomeId, mode: ModeId): number {
  const modeSalt = mode === 'challenge' ? 0x1111 : mode === 'time-trial' ? 0x2222 : 0;
  return (base + BIOMES[biome].seedSalt + modeSalt) >>> 0;
}

export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly events: GameEvents;
  private readonly showPerf: boolean;
  private save: SaveData;
  private seed: number;
  private rapier: RapierModule | null = null;
  private world: RAPIER.World | null = null;
  private vehicle: VehicleHandles | null = null;
  private view: WorldView | null = null;
  private vehicleView: VehicleView | null = null;
  private follow: FollowCamera | null = null;
  private controls: ControlBindings | null = null;
  private audio: AudioEngine = createAudioEngine();
  private physicsChunks = new Map<number, PhysicsChunk>();
  private pickups: Pickup[] = [];
  private run: RunState | null = null;
  private tuning: VehicleTuning;
  private raf = 0;
  private running = false;
  private readonly timestep = createTimestep();
  private readonly lifecycle = createLifecycle();
  private prevPose: VehiclePose | null = null;
  private currPose: VehiclePose | null = null;
  private hudTimer = 0;
  private fps = 60;
  private frameMs = 16;
  private lastLandVy = 0;
  private wasGrounded = true;
  private settled = false;
  private disposed = false;
  private biome: BiomeId;
  private mode: ModeId;

  constructor(options: GameOptions) {
    this.canvas = options.canvas;
    this.events = options.events;
    this.save = options.save;
    this.biome = options.save.selectedBiome;
    this.mode = options.save.selectedMode;
    this.seed = options.seed ?? courseSeed(DEFAULT_SEED, this.biome, this.mode);
    this.showPerf = Boolean(options.showPerf);
    this.tuning = applyUpgrades(VEHICLES[this.save.selectedVehicle], this.save.upgrades);
  }

  async init(): Promise<void> {
    if (!webglAvailable()) {
      throw new Error('WebGL is unavailable in this browser. Summit Rush needs WebGL to render the 3D track.');
    }
    this.rapier = await loadRapier();
    this.world = createPhysicsWorld(this.rapier);
    this.view = new WorldView(this.canvas, this.save.settings.quality, this.biome);
    this.follow = new FollowCamera(this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight));
    this.follow.setFeel({
      shake: this.save.settings.cameraShake,
      reducedMotion: this.save.settings.reducedMotion,
    });
    this.vehicleView = new VehicleView(this.tuning, this.save.cosmetics.paint, this.save.cosmetics.wheels);
    this.view.scene.add(this.vehicleView.group);
    this.controls = createControls(
      () => this.events.onPauseRequest(),
      () => this.restart(),
      this.save.settings.controlLayout,
    );
    this.applyAudioSettings();
    this.bindWindow();
    this.resize();
    this.spawnRun();
    this.running = true;
    startLifecycle(this.lifecycle);
    this.raf = requestAnimationFrame(this.frame);
  }

  applySave(save: SaveData): void {
    this.save = save;
    this.biome = save.selectedBiome;
    this.mode = save.selectedMode;
    this.seed = courseSeed(DEFAULT_SEED, this.biome, this.mode);
    this.tuning = applyUpgrades(VEHICLES[save.selectedVehicle], save.upgrades);
    this.applyAudioSettings();
    this.view?.setQuality(save.settings.quality);
    this.view?.setBiome(save.selectedBiome);
    this.follow?.setFeel({
      shake: save.settings.cameraShake,
      reducedMotion: save.settings.reducedMotion,
    });
    this.controls?.setLayout(save.settings.controlLayout);
  }

  setTouch(throttle: boolean, brake: boolean): void {
    this.controls?.setTouch(throttle, brake);
  }

  pause(): void {
    pauseLifecycle(this.lifecycle);
    this.controls?.clear();
    this.audio.engine(0, 0, false);
    this.audio.setPlaying(false);
  }

  resume(): void {
    resumeLifecycle(this.lifecycle);
    resetTimestep(this.timestep);
    this.controls?.restoreHeld();
    this.audio.setPlaying(true);
  }

  restart(): void {
    this.spawnRun();
    this.resume();
  }

  async unlockAudio(): Promise<void> {
    await this.audio.unlock();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    disposeLifecycle(this.lifecycle);
    this.unbindWindow();
    this.controls?.dispose();
    this.clearWorld();
    this.vehicleView?.dispose();
    this.view?.dispose();
    this.world?.free();
    this.audio.dispose();
    this.world = null;
    this.vehicle = null;
  }

  private applyAudioSettings(): void {
    this.audio.setVolume(
      this.save.settings.masterVolume,
      this.save.settings.mute,
      this.save.settings.musicVolume,
      this.save.settings.effectsVolume,
    );
  }

  private spawnRun(): void {
    if (!this.rapier || !this.world || !this.view || !this.follow) return;
    this.clearActors();
    this.biome = this.save.selectedBiome;
    this.mode = this.save.selectedMode;
    this.seed = courseSeed(DEFAULT_SEED, this.biome, this.mode);
    this.tuning = applyUpgrades(VEHICLES[this.save.selectedVehicle], this.save.upgrades);
    if (this.vehicleView) {
      this.view.scene.remove(this.vehicleView.group);
      this.vehicleView.dispose();
    }
    this.vehicleView = new VehicleView(this.tuning, this.save.cosmetics.paint, this.save.cosmetics.wheels);
    this.view.scene.add(this.vehicleView.group);
    this.view.setBiome(this.biome);

    const startX = 6;
    const startY = heightAt(startX, this.seed, this.biome) + 1.35;
    this.vehicle = spawnVehicle(this.rapier, this.world, this.tuning, startX, startY);
    this.run = createRun(crypto.randomUUID(), this.seed, this.tuning.fuelCapacity, this.biome, this.mode);
    this.settled = false;
    this.syncChunks(startX);
    this.view.setFinish(MODES[this.mode].finishDistance, this.seed, this.biome);
    this.prevPose = readPose(this.vehicle);
    this.currPose = this.prevPose;
    this.follow.snap(startX, startY);
    this.controls?.clear();
    resetTimestep(this.timestep);
    this.hudTimer = 0;
    this.wasGrounded = true;
    this.publishHud();
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    if (!this.view || !this.follow || !this.vehicle || !this.world || !this.run) return;

    const { steps, alpha, frameDt } = consumeTimestep(this.timestep, now);
    if (frameDt > 0) {
      this.frameMs = this.frameMs * 0.9 + frameDt * 1000 * 0.1;
      this.fps = this.fps * 0.9 + (1 / Math.max(frameDt, 0.0001)) * 0.1;
    }

    this.controls?.pollGamepad();

    if (isSimulating(this.lifecycle) && !this.run.ended) {
      for (let i = 0; i < steps; i += 1) this.stepPhysics();
    }

    const pose = this.currPose && this.prevPose ? interpolatePose(this.prevPose, this.currPose, alpha) : this.currPose;
    if (pose && this.vehicleView) this.vehicleView.sync(pose, this.vehicle, pose);
    const camPose = pose ?? readPose(this.vehicle);
    const vx = this.vehicle.body.linvel().x;
    this.follow.update(camPose.x, camPose.y, vx, Math.max(frameDt, PHYSICS_DT));
    this.view.followSun(camPose.x, camPose.y);
    this.view.syncPickups(this.pickups, now / 1000);
    this.view.particles.update(Math.max(frameDt, PHYSICS_DT));
    this.view.render(this.follow.camera);

    this.hudTimer += frameDt;
    if (this.hudTimer >= 1 / HUD_HZ) {
      this.hudTimer = 0;
      this.publishHud();
      if (this.showPerf) this.publishPerf();
    }

    if (this.run.ended && !this.settled) {
      this.finishRun();
    }
  };

  private surfaceGrip(x: number): number {
    const biomeGrip = BIOMES[this.biome].grip;
    return isIcyPatch(x, this.seed, this.biome) ? biomeGrip * 0.72 : biomeGrip;
  }

  private stepPhysics(): void {
    if (!this.world || !this.vehicle || !this.run || !this.rapier || !this.controls) return;
    const input = this.controls.snapshot();
    const poseNow = readPose(this.vehicle);
    applyDrive(this.vehicle, input.throttle, input.brake, PHYSICS_DT, this.surfaceGrip(poseNow.x));
    this.vehicle.controller.updateVehicle(PHYSICS_DT, this.rapier.QueryFilterFlags.EXCLUDE_DYNAMIC);
    this.world.step();
    clampVehicleSpeed(this.vehicle);

    this.prevPose = this.currPose;
    this.currPose = readPose(this.vehicle);
    const pose = this.currPose;
    this.syncChunks(pose.x);

    const grounded = isGrounded(this.vehicle);
    const wheels = groundedCount(this.vehicle);
    const vy = this.vehicle.body.linvel().y;
    if (!this.wasGrounded && grounded && this.lastLandVy < -4) {
      const impact = Math.abs(this.lastLandVy);
      this.audio.land(impact);
      this.follow?.addLanding(impact);
      this.view?.particles.burst(pose.x, pose.y - 0.3, this.save.settings.quality === 'low' ? 0 : 8);
    }
    if (!grounded) this.lastLandVy = vy;
    else if (input.throttle > 0.4 && this.save.settings.quality !== 'low' && Math.abs(this.vehicle.controller.currentVehicleSpeed()) > 6) {
      this.view?.particles.burst(pose.x - 0.6, pose.y - 0.35, 1, 0.6);
    }
    this.wasGrounded = grounded;
    noteAirVelocity(this.run, vy);

    const nearby = collectNearby(this.pickups, pose.x, pose.y, this.run.collectedIds);
    if (nearby.coins || nearby.fuel) {
      applyPickupRewards(this.run, nearby.coins, nearby.fuel);
      this.audio.pickup(nearby.fuel ? 'fuel' : 'coin');
    }

    updateRunProgress(
      this.run,
      pose.x,
      pose.y,
      pitchFromPose(pose),
      upYFromPose(pose),
      this.vehicle.controller.currentVehicleSpeed(),
      grounded,
      input.throttle,
      PHYSICS_DT,
      this.tuning.fuelBurnRate,
      wheels,
      vy,
    );

    this.audio.engine(
      this.vehicle.controller.currentVehicleSpeed(),
      input.throttle,
      true,
      averageSlip(this.vehicle),
    );

    if (import.meta.env.DEV) {
      (window as Window & { __SR?: unknown }).__SR = {
        x: pose.x,
        y: pose.y,
        terrain: heightAt(pose.x, this.seed, this.biome),
        grounded,
        speed: this.vehicle.controller.currentVehicleSpeed(),
        ended: this.run.ended,
        reason: this.run.reason,
        throttle: input.throttle,
        biome: this.biome,
        mode: this.mode,
        elapsed: this.run.elapsed,
      };
    }
  }

  private syncChunks(x: number): void {
    if (!this.rapier || !this.world || !this.view || !this.run) return;
    const active = activeChunkIndices(x);
    this.view.syncChunks(active, this.seed, this.biome);
    const keep = new Set(active);
    for (const [index, chunk] of this.physicsChunks) {
      if (!keep.has(index)) {
        this.world.removeRigidBody(chunk.body);
        this.physicsChunks.delete(index);
      }
    }
    const friction = 1.05 * BIOMES[this.biome].grip;
    for (const index of active) {
      if (this.physicsChunks.has(index)) continue;
      const mesh = buildChunkMesh(index, this.seed, this.biome);
      const body = this.world.createRigidBody(this.rapier.RigidBodyDesc.fixed());
      const flags = this.rapier.TriMeshFlags.FIX_INTERNAL_EDGES;
      this.world.createCollider(
        this.rapier.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, flags)
          .setFriction(friction)
          .setRestitution(0.02),
        body,
      );
      this.physicsChunks.set(index, { index, body });
    }
    this.rebuildPickups(active);
    if (!isChunkCountBounded(this.physicsChunks.size)) {
      console.warn('Terrain chunk budget exceeded', this.physicsChunks.size);
    }
  }

  private rebuildPickups(active: number[]): void {
    const collected = this.run?.collectedIds ?? new Set<string>();
    const next: Pickup[] = [];
    for (const index of active) {
      for (const pickup of pickupsForChunk(index, this.seed, this.biome)) {
        pickup.collected = collected.has(pickup.id);
        next.push(pickup);
      }
    }
    this.pickups = next;
  }

  private finishRun(): void {
    if (!this.run || this.settled) return;
    this.settled = true;
    const score = finalizeRun(this.run);
    const finished = this.run.reason === 'finish';
    const medal = finished ? medalForTime(this.mode, this.run.elapsed) : 'none';
    const key = recordKey(this.biome, this.mode);
    const previousBest = this.save.records[key]?.bestDistance ?? this.save.bestDistance;
    const nextBest = Math.max(this.save.bestDistance, this.run.distance);
    const beforeAchievements = new Set(this.save.achievements);
    const settled = settleRun(this.save, this.run.runId, score.totalAward, this.run.distance, {
      biome: this.biome,
      mode: this.mode,
      elapsed: this.run.elapsed,
      medal,
      vehicleId: this.save.selectedVehicle,
      cleanLandings: this.run.cleanLandings,
      flips: this.run.flips,
      finished,
    });
    const result: RunResult = {
      runId: this.run.runId,
      reason: this.run.reason ?? 'crash',
      distance: this.run.distance,
      coinsCollected: this.run.coins,
      airtimeBonus: score.airtimeBonus,
      flipBonus: score.flipBonus,
      distanceBonus: score.distanceBonus,
      landingBonus: score.landingBonus,
      stuntBonus: score.stuntBonus,
      totalAward: score.totalAward,
      bestDistance: nextBest,
      newBest: this.run.distance > previousBest + 0.5,
      elapsed: this.run.elapsed,
      medal,
      mode: this.mode,
      biome: this.biome,
      cleanLandings: this.run.cleanLandings,
      flips: this.run.flips,
      newAchievements: settled.achievements.filter((id) => !beforeAchievements.has(id)),
    };
    this.save = settled;
    this.events.onRunEnd(result);
    this.pause();
  }

  private publishHud(): void {
    if (!this.run || !this.vehicle) return;
    const key = recordKey(this.biome, this.mode);
    const hud: HudSnapshot = {
      speedKph: Math.abs(this.vehicle.controller.currentVehicleSpeed()) * 3.6,
      fuel: this.run.fuel.fuel,
      fuelCapacity: this.run.fuel.capacity,
      distance: this.run.distance,
      coins: this.run.coins,
      currency: this.save.currency,
      airtime: this.run.airtime + (this.run.airborne ? this.run.airTimer : 0),
      flips: this.run.flips,
      fps: this.fps,
      bestDistance: this.save.records[key]?.bestDistance ?? 0,
      elapsed: this.run.elapsed,
      stuntLabel: this.run.stuntLabel,
      mode: this.mode,
      biome: this.biome,
    };
    this.events.onHud(hud);
  }

  private publishPerf(): void {
    if (!this.view || !this.world) return;
    const stats = this.view.stats();
    const perf: PerfSnapshot = {
      fps: this.fps,
      frameMs: this.frameMs,
      drawCalls: stats.drawCalls,
      triangles: stats.triangles,
      chunks: stats.chunks,
      bodies: this.world.bodies.len(),
    };
    this.events.onPerf?.(perf);
  }

  private resize = (): void => {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.view?.resize(width, height);
    this.follow?.resize(width / Math.max(1, height));
  };

  private onVisibility = (): void => {
    const hidden = document.hidden;
    setHidden(this.lifecycle, hidden);
    if (hidden) {
      this.controls?.clear();
      this.audio.engine(0, 0, false);
    } else {
      resetTimestep(this.timestep);
    }
  };

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    this.pause();
  };

  private bindWindow(): void {
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
  }

  private unbindWindow(): void {
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
  }

  private clearActors(): void {
    if (this.world && this.vehicle) destroyVehicle(this.world, this.vehicle);
    this.vehicle = null;
  }

  private clearWorld(): void {
    this.clearActors();
    if (this.world) {
      for (const chunk of this.physicsChunks.values()) this.world.removeRigidBody(chunk.body);
    }
    this.physicsChunks.clear();
    this.pickups = [];
  }
}

export function chunkLength(): number {
  return CHUNK_LENGTH;
}
