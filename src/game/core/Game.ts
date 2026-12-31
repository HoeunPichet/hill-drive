import type RAPIER from '@dimforge/rapier3d-compat';
import {
  CHUNK_LENGTH,
  DEFAULT_SEED,
  GHOST_MAX_SAMPLES,
  GHOST_SAMPLE_DT,
  HUD_HZ,
  PHYSICS_DT,
  ROTATION_REWARD,
  WEEKLY_REWARD,
  DEFAULT_UPGRADES,
  VEHICLES,
  VEHICLE_PERSONALITY,
  applyUpgrades,
} from '../../shared/config';
import type {
  BiomeId,
  GameEvents,
  GhostSample,
  HudSnapshot,
  ModeId,
  PerfSnapshot,
  QualityPreset,
  RunResult,
  SaveData,
  SurfaceId,
  VehicleTuning,
  CareerChallenge,
  CustomChallenge,
  DebugSnapshot,
} from '../../shared/types';
import { damp } from '../../shared/math';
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
  applyStuckRecovery,
  averageSlip,
  clampVehicleSpeed,
  constrainPlanar,
  destroyVehicle,
  groundedCount,
  isGrounded,
  pitchFromPose,
  interpolateWheels,
  readPose,
  readWheelVisuals,
  spawnVehicle,
  upYFromPose,
  type VehicleHandles,
  type VehiclePose,
  type WheelVisual,
} from '../physics/vehicle';
import { FollowCamera } from '../rendering/camera';
import { createAdaptive, stepAdaptive, type AdaptiveState } from '../rendering/adaptive';
import { webglAvailable } from '../rendering/quality';
import { interpolatePose, VehicleView } from '../rendering/vehicleView';
import { WorldView } from '../rendering/worldView';
import { BIOMES, recordKey } from '../terrain/biomes';
import { activeChunkIndices, isChunkCountBounded } from '../terrain/chunks';
import { heightAt } from '../terrain/height';
import { buildChunkMesh } from '../terrain/mesh';
import { spawnObstacleBody, stepFerryBody } from '../physics/obstacleBody';
import { ferryHeight, obstacleIsFair, obstaclesForChunk, type Obstacle } from '../terrain/obstacles';
import { advanceTutorial, createTutorialState, tutorialPrompt, type TutorialState } from '../progression/tutorial';
import { SURFACES, boundedGrip, surfaceAt, surfaceProfile } from '../terrain/surfaces';
import { weatherAt } from '../terrain/weather';
import { inspectCourse, starterFitsCourse } from '../terrain/director';
import { updateFlow } from '../gameplay/flow';
import { challengeById, evaluateChallenge } from '../progression/career';
import { ghostKey, interpolateGhost, isCompatibleGhost, makeGhost, trimGhosts } from '../progression/ghosts';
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
  showDebug?: boolean;
}

export function courseSeed(base: number, biome: BiomeId, mode: ModeId, challengeSeed?: number): number {
  if (challengeSeed != null) return challengeSeed >>> 0;
  const modeSalt = mode === 'challenge' ? 0x1111 : mode === 'time-trial' ? 0x2222 : mode === 'practice' ? 0x3333 : 0;
  return (base + BIOMES[biome].seedSalt + modeSalt) >>> 0;
}

export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly events: GameEvents;
  private readonly showPerf: boolean;
  private save: SaveData;
  private seed = DEFAULT_SEED;
  private rapier: RapierModule | null = null;
  private world: RAPIER.World | null = null;
  private vehicle: VehicleHandles | null = null;
  private view: WorldView | null = null;
  private vehicleView: VehicleView | null = null;
  private follow: FollowCamera | null = null;
  private controls: ControlBindings | null = null;
  private audio: AudioEngine = createAudioEngine();
  private physicsChunks = new Map<number, PhysicsChunk>();
  private obstacleBodies = new Map<string, RAPIER.RigidBody>();
  private pickups: Pickup[] = [];
  private obstacles: Obstacle[] = [];
  private run: RunState | null = null;
  private tuning: VehicleTuning;
  private raf = 0;
  private running = false;
  private pausedByHide = false;
  private readonly timestep = createTimestep();
  private readonly lifecycle = createLifecycle();
  private prevPose: VehiclePose | null = null;
  private currPose: VehiclePose | null = null;
  private prevWheels: WheelVisual[] | null = null;
  private currWheels: WheelVisual[] | null = null;
  private readonly showDebug: boolean;
  private hudTimer = 0;
  private fps = 60;
  private frameMs = 16;
  private lastLandVy = 0;
  private stuckTimer = 0;
  private wasGrounded = true;
  private settled = false;
  private disposed = false;
  private biome: BiomeId;
  private mode: ModeId;
  private challenge: CareerChallenge | null = null;
  private custom: CustomChallenge | null = null;
  private surface: SurfaceId = 'grass';
  private adaptive: AdaptiveState;
  private liveQuality: QualityPreset;
  private ghostSamples: GhostSample[] = [];
  private ghostClock = 0;
  private hint = '';
  private simTime = 0;
  private tutorial: TutorialState = createTutorialState();
  private ghostVisible = false;
  private throttleApplied = 0;
  private brakeApplied = 0;
  private weatherLabel = 'Clear';
  private weatherEffect = '';
  private lastCleanLandings = 0;
  private courseOk = true;
  private finishMoment = false;

  constructor(options: GameOptions) {
    this.canvas = options.canvas;
    this.events = options.events;
    this.save = options.save;
    this.biome = options.save.selectedBiome;
    this.mode = options.save.selectedMode;
    this.resolveCourse(options.save);
    this.seed = options.seed ?? this.seed;
    this.showPerf = Boolean(options.showPerf);
    this.showDebug = Boolean(options.showDebug);
    this.tuning = this.resolveTuning();
    this.liveQuality = this.save.settings.quality;
    this.adaptive = createAdaptive(this.liveQuality);
  }

  async init(): Promise<void> {
    if (!webglAvailable()) {
      throw new Error('WebGL is unavailable in this browser. Summit Rush needs WebGL to render the 3D track.');
    }
    this.rapier = await loadRapier();
    this.world = createPhysicsWorld(this.rapier);
    this.view = new WorldView(this.canvas, this.liveQuality, this.biome);
    this.follow = new FollowCamera(this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight));
    this.follow.setFeel({
      shake: this.save.settings.cameraShake,
      reducedMotion: this.save.settings.reducedMotion,
    });
    this.vehicleView = new VehicleView(this.tuning, this.save.cosmetics.paint, this.save.cosmetics.wheels, this.liveQuality);
    this.vehicleView.setDebug(this.showDebug);
    this.view.setDebug(this.showDebug);
    this.view.scene.add(this.vehicleView.group);
    this.controls = createControls(
      () => this.events.onPauseRequest(),
      () => (this.events.onRestartRequest ? this.events.onRestartRequest() : this.restart()),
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
    this.resolveCourse(save);
    this.tuning = this.resolveTuning();
    this.applyAudioSettings();
    this.liveQuality = save.settings.quality;
    this.adaptive = createAdaptive(this.liveQuality);
    this.view?.setQuality(this.liveQuality);
    this.view?.setBiome(this.biome);
    this.view?.setMode(this.mode);
    this.audio.setBiome(this.biome);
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
    this.pausedByHide = false;
    pauseLifecycle(this.lifecycle);
    this.controls?.clear();
    this.throttleApplied = 0;
    this.brakeApplied = 0;
    this.audio.engine(0, 0, false);
    this.audio.setPlaying(false);
  }

  resume(): void {
    this.pausedByHide = false;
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

  currentSave(): SaveData {
    return this.save;
  }

  suspend(): void {
    if (this.disposed || !this.running) return;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.pause();
  }

  unsuspend(): void {
    if (this.disposed || this.running) return;
    this.running = true;
    resetTimestep(this.timestep);
    this.raf = requestAnimationFrame(this.frame);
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
    this.resolveCourse(this.save);
    this.tuning = this.resolveTuning();
    if (this.vehicleView) {
      this.view.scene.remove(this.vehicleView.group);
      this.vehicleView.dispose();
    }
    this.vehicleView = new VehicleView(this.tuning, this.save.cosmetics.paint, this.save.cosmetics.wheels, this.liveQuality);
    this.vehicleView.setDebug(this.showDebug);
    this.view.setDebug(this.showDebug);
    this.view.scene.add(this.vehicleView.group);
    this.view.setBiome(this.biome);
    this.view.setMode(this.mode);
    this.audio.setBiome(this.biome);
    this.throttleApplied = 0;
    this.brakeApplied = 0;

    const startX = 6;
    const startY = heightAt(startX, this.seed, this.biome, this.mode) + 1.35 + (this.tuning.archetype === 'monster' ? 0.2 : 0);
    this.vehicle = spawnVehicle(this.rapier, this.world, this.tuning, startX, startY);
    constrainPlanar(this.vehicle);
    const finish = this.challenge?.finishDistance ?? MODES[this.mode].finishDistance;
    this.run = createRun(crypto.randomUUID(), this.seed, this.tuning.fuelCapacity, this.biome, this.mode, finish);
    this.settled = false;
    this.ghostSamples = [];
    this.ghostClock = 0;
    this.simTime = 0;
    this.tutorial = createTutorialState();
    this.ghostVisible = false;
    this.hint = this.tutorialHint(0, 0);
    this.syncChunks(startX);
    this.view.setFinish(finish, this.seed, this.biome, this.mode);
    this.prevPose = readPose(this.vehicle);
    this.currPose = this.prevPose;
    this.prevWheels = readWheelVisuals(this.vehicle);
    this.currWheels = this.prevWheels;
    this.follow.snap(startX, startY);
    this.controls?.clear();
    resetTimestep(this.timestep);
    this.hudTimer = 0;
    this.wasGrounded = true;
    this.stuckTimer = 0;
    this.lastCleanLandings = 0;
    this.weatherLabel = 'Clear';
    this.weatherEffect = '';
    this.finishMoment = false;
    const directed = inspectCourse(this.seed, this.biome, this.mode, 12);
    this.courseOk = directed.validation.ok && starterFitsCourse(this.seed, this.mode, this.biome);
    this.publishHud();
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    if (document.hidden) return;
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

    this.adaptive = stepAdaptive(
      this.adaptive,
      this.frameMs,
      Math.max(frameDt, PHYSICS_DT),
      this.save.settings.adaptiveQuality,
      this.save.settings.quality,
    );
    if (this.adaptive.quality !== this.liveQuality) {
      this.liveQuality = this.adaptive.quality;
      this.view.setQuality(this.liveQuality);
      this.events.onQuality?.(this.liveQuality);
    }

    const pose = this.currPose && this.prevPose ? interpolatePose(this.prevPose, this.currPose, alpha) : this.currPose;
    const wheels =
      this.currWheels && this.prevWheels ? interpolateWheels(this.prevWheels, this.currWheels, alpha) : this.currWheels ?? undefined;
    if (pose && this.vehicleView) this.vehicleView.sync(pose, this.vehicle, wheels);
    const camPose = pose ?? readPose(this.vehicle);
    const vx = this.vehicle.body.linvel().x;
    const lookAhead = 5.3 + Math.max(0, vx) * 0.32;
    const aheadY = heightAt(camPose.x + lookAhead, this.seed, this.biome, this.mode);
    this.follow.update(camPose.x, camPose.y, vx, Math.max(frameDt, PHYSICS_DT), aheadY);
    this.view.followSun(camPose.x, camPose.y);
    this.view.syncPickups(this.pickups, now / 1000);
    this.view.syncObstacles(this.obstacles);
    this.syncGhostVisual();
    this.view.particles.update(Math.max(frameDt, PHYSICS_DT));
    this.view.render(this.follow.camera);

    this.hudTimer += frameDt;
    if (this.hudTimer >= 1 / HUD_HZ) {
      this.hudTimer = 0;
      this.publishHud();
      if (this.showPerf) this.publishPerf();
      if (this.showDebug) this.publishDebug();
    }

    if (this.run.ended && !this.settled) {
      this.finishRun();
    }
  };

  private surfaceGrip(x: number): { grip: number; rolling: number; id: SurfaceId } {
    const profile = surfaceProfile(x, this.seed, this.biome);
    const weather = weatherAt(x, this.seed, this.biome);
    this.weatherLabel = weather.label;
    this.weatherEffect = weather.effect;
    const grip = boundedGrip(profile.grip * BIOMES[this.biome].grip * weather.gripMul);
    return { grip, rolling: profile.rolling * weather.rollingMul, id: profile.id };
  }

  private stepPhysics(): void {
    if (!this.world || !this.vehicle || !this.run || !this.rapier || !this.controls) return;
    const input = this.controls.snapshot();
    this.throttleApplied = damp(this.throttleApplied, input.throttle, 15, PHYSICS_DT);
    this.brakeApplied = damp(this.brakeApplied, input.brake, 18, PHYSICS_DT);
    const poseNow = readPose(this.vehicle);
    const surface = this.surfaceGrip(poseNow.x);
    if (this.surface !== surface.id) {
      this.surface = surface.id;
      this.view?.particles.setColor(SURFACES[this.surface].particle);
    }
    applyDrive(this.vehicle, this.throttleApplied, this.brakeApplied, PHYSICS_DT, surface.grip, surface.rolling);
    this.simTime += PHYSICS_DT;
    for (const obstacle of this.obstacles) {
      const body = this.obstacleBodies.get(obstacle.id);
      if (!body || obstacle.kind !== 'ferry') continue;
      stepFerryBody(body, obstacle, this.simTime);
      obstacle.y = ferryHeight(obstacle, this.simTime);
    }
    this.vehicle.controller.updateVehicle(PHYSICS_DT, this.rapier.QueryFilterFlags.EXCLUDE_DYNAMIC);
    this.world.step();
    constrainPlanar(this.vehicle);
    clampVehicleSpeed(this.vehicle);
    const recovering =
      this.mode === 'practice' &&
      this.throttleApplied > 0.45 &&
      isGrounded(this.vehicle) &&
      Math.abs(this.vehicle.controller.currentVehicleSpeed()) < 0.55 &&
      upYFromPose(readPose(this.vehicle)) > 0.55;
    this.stuckTimer = recovering ? this.stuckTimer + PHYSICS_DT : 0;
    if (this.stuckTimer >= 0.9) {
      applyStuckRecovery(this.vehicle);
      this.stuckTimer = 0;
    }

    this.prevPose = this.currPose;
    this.currPose = readPose(this.vehicle);
    this.prevWheels = this.currWheels;
    this.currWheels = readWheelVisuals(this.vehicle);
    const pose = this.currPose;
    this.syncChunks(pose.x);

    const grounded = isGrounded(this.vehicle);
    const wheels = groundedCount(this.vehicle);
    const vy = this.vehicle.body.linvel().y;
    if (!this.wasGrounded && grounded && this.lastLandVy < -4) {
      const impact = Math.abs(this.lastLandVy);
      this.audio.land(impact);
      this.follow?.addLanding(impact);
      this.view?.particles.burst(pose.x, pose.y - 0.3, this.liveQuality === 'low' ? 4 : 8);
    }
    if (!grounded) this.lastLandVy = vy;
    else if (this.throttleApplied > 0.4 && Math.abs(this.vehicle.controller.currentVehicleSpeed()) > 6) {
      this.view?.particles.burst(pose.x - 0.6, pose.y - 0.35, 1, 0.6);
    } else if (grounded && averageSlip(this.vehicle) > 3.4) {
      this.view?.particles.burst(pose.x - 0.4, pose.y - 0.32, 1, 0.45);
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
      this.throttleApplied,
      PHYSICS_DT,
      this.tuning.fuelBurnRate,
      wheels,
      vy,
    );
    const cleanLanding = this.run.cleanLandings > this.lastCleanLandings;
    this.lastCleanLandings = this.run.cleanLandings;
    updateFlow(this.run.flow, {
      speed: this.vehicle.controller.currentVehicleSpeed(),
      grounded,
      throttle: this.throttleApplied,
      pitch: pitchFromPose(pose),
      distance: this.run.distance,
      cleanLanding,
      slipping: averageSlip(this.vehicle) > 5.2,
      dt: PHYSICS_DT,
    });
    if (this.run.ended && this.run.reason === 'finish' && !this.finishMoment) {
      this.finishMoment = true;
      this.run.flow.label = 'Summit finish';
      this.follow?.addLanding(5.2);
    }

    this.recordGhost(pose);
    this.hint = this.tutorialHint(
      this.run.distance,
      this.run.fuel.fuel / this.run.fuel.capacity,
      input,
      grounded,
      pitchFromPose(pose),
      Boolean(nearby.coins || nearby.fuel),
    );
    if (!this.hint) {
      const ferry = this.obstacles.find((item) => item.kind === 'ferry' && item.x - pose.x < 18 && item.x - pose.x > -5);
      if (ferry) {
        this.hint =
          Math.abs(ferry.x - pose.x) <= ferry.hx + 1.1
            ? 'Keep the vehicle level on the moving ferry.'
            : 'Moving ferry ahead. Drive onto the deck and keep the vehicle level.';
      }
    }

    this.audio.engine(
      this.vehicle.controller.currentVehicleSpeed(),
      this.throttleApplied,
      true,
      averageSlip(this.vehicle),
      this.brakeApplied,
      this.surface,
    );

    if (import.meta.env.DEV || this.showDebug) {
      (window as Window & { __SR?: unknown }).__SR = this.debugPayload(pose, grounded, input.throttle);
    }
  }

  private syncChunks(x: number): void {
    if (!this.rapier || !this.world || !this.view || !this.run) return;
    const active = activeChunkIndices(x);
    this.view.syncChunks(active, this.seed, this.biome, this.mode);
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
      const mesh = buildChunkMesh(index, this.seed, this.biome, this.mode);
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
    this.rebuildObstacles(active);
    if (!isChunkCountBounded(this.physicsChunks.size)) {
      console.warn('Terrain chunk budget exceeded', this.physicsChunks.size);
    }
  }

  private rebuildPickups(active: number[]): void {
    const collected = this.run?.collectedIds ?? new Set<string>();
    const next: Pickup[] = [];
    for (const index of active) {
      for (const pickup of pickupsForChunk(index, this.seed, this.biome, this.mode)) {
        pickup.collected = collected.has(pickup.id);
        next.push(pickup);
      }
    }
    this.pickups = next;
  }

  private rebuildObstacles(active: number[]): void {
    if (!this.rapier || !this.world) return;
    const next: Obstacle[] = [];
    for (const index of active) {
      for (const obstacle of obstaclesForChunk(index, this.seed, this.biome, this.mode)) {
        if (obstacleIsFair(obstacle, this.seed, this.biome, this.mode)) next.push(obstacle);
      }
    }
    const keep = new Set(next.map((item) => item.id));
    for (const [id, body] of this.obstacleBodies) {
      if (!keep.has(id)) {
        this.world.removeRigidBody(body);
        this.obstacleBodies.delete(id);
      }
    }
    for (const obstacle of next) {
      if (!obstacle.solid || this.obstacleBodies.has(obstacle.id)) continue;
      this.obstacleBodies.set(obstacle.id, spawnObstacleBody(this.rapier, this.world, obstacle));
    }
    this.obstacles = next;
  }

  private finishRun(): void {
    if (!this.run || this.settled) return;
    this.settled = true;
    const score = finalizeRun(this.run);
    const finished = this.run.reason === 'finish';
    const medal = finished
      ? medalForTime(
          this.mode,
          this.run.elapsed,
          this.challenge ? { gold: this.challenge.gold, silver: this.challenge.silver, bronze: this.challenge.bronze } : null,
        )
      : 'none';
    const key = recordKey(this.biome, this.mode, this.save.selectedVehicle);
    const previousRecord = this.save.records[key];
    const previousBest = previousRecord?.bestDistance ?? this.save.bestDistance;
    const nextBest = Math.max(this.save.bestDistance, this.run.distance);
    const previousBestTime = previousRecord?.bestTime ?? null;
    const beforeAchievements = new Set(this.save.achievements);
    const practice = this.mode === 'practice';
    const award = practice ? 0 : score.totalAward;
    const challengeOutcome = this.challenge
      ? evaluateChallenge(this.challenge, {
          finished,
          distance: this.run.distance,
          elapsed: this.run.elapsed,
          cleanLandings: this.run.cleanLandings,
          fuelLeft: this.run.fuel.fuel,
        })
      : null;
    const settled = settleRun(this.save, this.run.runId, award, this.run.distance, {
      biome: this.biome,
      mode: this.mode,
      elapsed: this.run.elapsed,
      medal,
      vehicleId: this.save.selectedVehicle,
      cleanLandings: this.run.cleanLandings,
      flips: this.run.flips,
      finished,
      fuelLeft: this.run.fuel.fuel,
      challengeId: this.challenge?.id ?? null,
      practice,
      rotationDate: this.save.selectedRotationDate,
      weeklyKey: this.save.selectedWeeklyKey,
      stuntChains: this.run.stuntChains,
    });
    const withGhost = practice ? settled : this.storeGhost(settled, finished);
    const gained = Math.max(0, withGhost.currency - this.save.currency - award);
    const rotationBonus =
      this.save.selectedRotationDate &&
      withGhost.rotationClaimed.includes(this.save.selectedRotationDate) &&
      !this.save.rotationClaimed.includes(this.save.selectedRotationDate)
        ? ROTATION_REWARD
        : 0;
    const weeklyBonus =
      this.save.selectedWeeklyKey &&
      withGhost.weeklyClaimed.includes(this.save.selectedWeeklyKey) &&
      !this.save.weeklyClaimed.includes(this.save.selectedWeeklyKey)
        ? WEEKLY_REWARD
        : 0;
    const careerBonus = Math.max(0, gained - rotationBonus - weeklyBonus);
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
      flowBonus: score.flowBonus,
      careerBonus,
      rotationBonus,
      weeklyBonus,
      totalAward: practice ? 0 : award + careerBonus + rotationBonus + weeklyBonus,
      bestDistance: practice
        ? this.save.bestDistance
        : this.mode === 'adventure'
          ? nextBest
          : Math.max(previousBest, this.run.distance),
      bestTime:
        practice || this.mode === 'adventure'
          ? null
          : finished
            ? previousBestTime == null
              ? this.run.elapsed
              : Math.min(previousBestTime, this.run.elapsed)
            : previousBestTime,
      newBest: !practice && this.run.distance > previousBest + 0.5,
      elapsed: this.run.elapsed,
      flowPeak: this.run.flow.peak,
      medal,
      mode: this.mode,
      biome: this.biome,
      cleanLandings: this.run.cleanLandings,
      flips: this.run.flips,
      stuntChains: this.run.stuntChains,
      fuelLeft: this.run.fuel.fuel,
      newAchievements: withGhost.achievements.filter((id) => !beforeAchievements.has(id)),
      challengeId: this.challenge?.id ?? null,
      challengeComplete: Boolean(challengeOutcome?.complete),
      practice,
      objectiveProgress: this.objectiveProgress(challengeOutcome?.complete ?? false),
    };
    this.save = withGhost;
    this.events.onRunEnd(result);
    this.pause();
  }

  private publishHud(): void {
    if (!this.run || !this.vehicle) return;
    const key = recordKey(this.biome, this.mode, this.save.selectedVehicle);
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
      stuntChains: this.run.stuntChains,
      ghostVisible: this.ghostVisible,
      mode: this.mode,
      biome: this.biome,
      surface: this.surface,
      weather: this.weatherLabel,
      weatherEffect: this.weatherEffect,
      flow: this.run.flow.value,
      flowLabel: this.run.flow.label,
      personality: VEHICLE_PERSONALITY[this.save.selectedVehicle],
      objective: this.objectiveLabel(),
      hint: this.hint,
      quality: this.liveQuality,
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
      quality: this.liveQuality,
    };
    this.events.onPerf?.(perf);
  }

  private debugPayload(pose: VehiclePose, grounded: boolean, throttle: number): Record<string, unknown> {
    const wheels = this.vehicle ? readWheelVisuals(this.vehicle) : [];
    return {
      seed: this.seed,
      x: pose.x,
      y: pose.y,
      terrain: heightAt(pose.x, this.seed, this.biome, this.mode),
      grounded,
      speed: this.vehicle?.controller.currentVehicleSpeed() ?? 0,
      slip: this.vehicle ? averageSlip(this.vehicle) : 0,
      throttle,
      biome: this.biome,
      mode: this.mode,
      surface: this.surface,
      weather: this.weatherLabel,
      flow: this.run?.flow.value ?? 0,
      elapsed: this.run?.elapsed ?? 0,
      ended: this.run?.ended ?? false,
      reason: this.run?.reason ?? null,
      contacts: wheels.map((wheel) => wheel.contact),
      suspension: wheels.map((wheel) => wheel.y),
      courseOk: this.courseOk,
    };
  }

  private publishDebug(): void {
    if (!this.vehicle || !this.currPose) return;
    const payload = this.debugPayload(this.currPose, isGrounded(this.vehicle), this.throttleApplied);
    const debug: DebugSnapshot = {
      seed: this.seed,
      x: this.currPose.x,
      y: this.currPose.y,
      terrain: heightAt(this.currPose.x, this.seed, this.biome, this.mode),
      speed: this.vehicle.controller.currentVehicleSpeed(),
      slip: averageSlip(this.vehicle),
      grounded: groundedCount(this.vehicle),
      suspension: (payload.suspension as number[]) ?? [],
      contacts: (payload.contacts as boolean[]) ?? [],
      weather: this.weatherLabel,
      flow: this.run?.flow.value ?? 0,
      geometries: this.view?.stats().geometries ?? 0,
      textures: this.view?.stats().textures ?? 0,
      courseOk: this.courseOk,
    };
    this.events.onDebug?.(debug);
  }

  private objectiveLabel(): string {
    if (this.mode === 'practice') return 'Practice · no rewards';
    if (this.save.selectedWeeklyKey && this.challenge) return `Weekly · ${this.challenge.name}`;
    if (this.save.selectedRotationDate && this.challenge) return `Daily · ${this.challenge.name}`;
    if (this.challenge) return this.challenge.name;
    if (this.custom) return `Local · ${this.custom.name}`;
    if (this.run?.finishDistance != null) return `Finish ${this.run.finishDistance.toFixed(0)} m`;
    if (this.mode === 'adventure' && this.run) {
      return `Drive farther · ${this.run.cleanLandings} clean · ${this.run.stuntChains} combo`;
    }
    return 'Endless run';
  }

  skipTutorial(): void {
    this.save = {
      ...this.save,
      settings: { ...this.save.settings, tutorialSeen: true, tutorialSkipped: true },
    };
    this.hint = '';
  }

  private resolveCourse(save: SaveData): void {
    this.custom = save.customChallenges.find((item) => item.id === save.selectedCustomId) ?? null;
    this.challenge = this.custom ? null : challengeById(save.selectedChallenge);
    this.biome = this.custom?.biome ?? this.challenge?.biome ?? save.selectedBiome;
    this.mode = this.custom?.mode ?? this.challenge?.mode ?? save.selectedMode;
    this.seed = this.custom ? this.custom.seed : courseSeed(DEFAULT_SEED, this.biome, this.mode, this.challenge?.seed);
  }

  private resolveTuning(): VehicleTuning {
    const upgrades = this.challenge?.id === 'intro-dunes' ? DEFAULT_UPGRADES : this.save.upgrades;
    return applyUpgrades(VEHICLES[this.save.selectedVehicle], upgrades, this.save.tuningPreset);
  }

  private objectiveProgress(complete: boolean): string {
    if (!this.run) return '';
    if (!this.challenge) return `${this.run.distance.toFixed(0)} m`;
    if (complete) return 'Objective complete';
    if (this.challenge.objective === 'distance') return `${this.run.distance.toFixed(0)} / ${this.challenge.target} m`;
    if (this.challenge.objective === 'landings') return `${this.run.cleanLandings} / ${this.challenge.target} clean landings`;
    if (this.challenge.objective === 'fuel') return `${this.run.fuel.fuel.toFixed(0)} fuel left · ${this.run.distance.toFixed(0)} / 200 m`;
    return `${this.run.distance.toFixed(0)} / ${this.challenge.finishDistance ?? this.challenge.target} m`;
  }

  private tutorialHint(
    distance: number,
    fuelRatio: number,
    input?: { throttle: number; brake: number },
    grounded = true,
    pitch = 0,
    picked = false,
  ): string {
    const lessonActive = !this.save.settings.tutorialSeen && !this.save.settings.tutorialSkipped;
    if (lessonActive) {
      if (input && this.vehicle) {
        this.tutorial = advanceTutorial(this.tutorial, {
          distance,
          speed: Math.abs(this.vehicle.controller.currentVehicleSpeed()),
          throttle: input.throttle,
          brake: input.brake,
          pitch,
          grounded,
          fuelRatio,
          coinsOrFuelPicked: picked,
        });
      }
      if (this.tutorial.step === 'done') {
        this.save = { ...this.save, settings: { ...this.save.settings, tutorialSeen: true } };
        return '';
      }
      return tutorialPrompt(this.tutorial.step);
    }
    if (this.save.settings.tutorialSeen && this.mode !== 'practice') return '';
    if (distance < 18) return 'Hold Gas to climb. Brake slows you and can reverse.';
    if (fuelRatio < 0.45) return 'Watch the fuel can. Collect red cans to keep going.';
    if (distance > 40 && distance < 70) return 'Ease off before a landing to keep the vehicle upright.';
    return '';
  }

  private recordGhost(pose: VehiclePose): void {
    if (!this.run || this.mode === 'practice' || this.mode === 'adventure') return;
    this.ghostClock += PHYSICS_DT;
    if (this.ghostClock < GHOST_SAMPLE_DT) return;
    this.ghostClock = 0;
    if (this.ghostSamples.length >= GHOST_MAX_SAMPLES) return;
    this.ghostSamples.push({ t: this.run.elapsed, x: pose.x, y: pose.y, pitch: pitchFromPose(pose) });
  }

  private storeGhost(save: SaveData, finished: boolean): SaveData {
    if (!this.run || this.ghostSamples.length < 4) return save;
    const key = ghostKey(this.biome, this.mode, save.selectedVehicle, this.seed);
    const previous = save.ghosts[key];
    const previousTime = previous?.samples[previous.samples.length - 1]?.t ?? Number.POSITIVE_INFINITY;
    const previousDistance = (previous?.samples[previous.samples.length - 1]?.x ?? 0) - 6;
    const timed = this.mode === 'challenge' || this.mode === 'time-trial';
    const better = !previous
      ? true
      : timed && finished
        ? this.run.elapsed + 0.05 < previousTime
        : this.run.distance > previousDistance;
    if (!better) return save;
    const ghosts = trimGhosts({
      ...save.ghosts,
      [key]: makeGhost(
        {
          seed: this.seed,
          biome: this.biome,
          mode: this.mode,
          vehicleId: save.selectedVehicle,
          tuning: save.tuningPreset,
        },
        this.ghostSamples,
      ),
    });
    return { ...save, ghosts };
  }

  private syncGhostVisual(): void {
    if (!this.view || !this.run) return;
    if (this.mode === 'adventure' || this.mode === 'practice') {
      this.view.setGhost(false);
      return;
    }
    const key = ghostKey(this.biome, this.mode, this.save.selectedVehicle, this.seed);
    const ghost = this.save.ghosts[key];
    const compatible = isCompatibleGhost(ghost, {
      seed: this.seed,
      biome: this.biome,
      mode: this.mode,
      vehicleId: this.save.selectedVehicle,
      tuning: this.save.tuningPreset,
    });
    if (!compatible) {
      this.ghostVisible = false;
      this.view.setGhost(false);
      return;
    }
    const sample = interpolateGhost(ghost.samples, this.run.elapsed);
    if (!sample) {
      this.ghostVisible = false;
      this.view.setGhost(false);
      return;
    }
    this.ghostVisible = true;
    this.view.syncGhost(sample.x, sample.y, sample.pitch);
  }

  private resize = (): void => {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.view?.resize(width, height);
    this.follow?.resize(width / Math.max(1, height));
  };

  private onVisibility = (): void => {
    const hidden = document.hidden;
    const wasRunning = this.lifecycle.phase === 'running';
    setHidden(this.lifecycle, hidden);
    if (hidden) {
      this.pausedByHide = wasRunning;
      this.controls?.clear();
      this.throttleApplied = 0;
      this.brakeApplied = 0;
      this.audio.engine(0, 0, false);
    } else {
      resetTimestep(this.timestep);
      if (this.pausedByHide) {
        this.pausedByHide = false;
        this.resume();
      }
    }
  };

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    const wasRunning = this.lifecycle.phase === 'running';
    this.pause();
    if (wasRunning) this.events.onPauseRequest();
  };

  private onContextRestored = (): void => {
    this.resize();
  };

  private bindWindow(): void {
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private unbindWindow(): void {
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
  }

  private clearActors(): void {
    if (this.world && this.vehicle) destroyVehicle(this.world, this.vehicle);
    this.vehicle = null;
  }

  private clearWorld(): void {
    this.clearActors();
    if (this.world) {
      for (const chunk of this.physicsChunks.values()) this.world.removeRigidBody(chunk.body);
      for (const body of this.obstacleBodies.values()) this.world.removeRigidBody(body);
    }
    this.physicsChunks.clear();
    this.obstacleBodies.clear();
    this.pickups = [];
    this.obstacles = [];
  }
}

export function chunkLength(): number {
  return CHUNK_LENGTH;
}

export { surfaceAt };
