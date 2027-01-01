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
  PaintId,
  PerfSnapshot,
  QualityPreset,
  RaceConfig,
  RaceHudRacer,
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
import { applyAchievementUnlocks } from '../progression/achievements';
import { addFuel, createFuel, consumeFuel, type FuelState } from '../gameplay/fuel';
import {
  applyPickupRewards,
  createRun,
  finalizeRun,
  noteAirVelocity,
  updateRaceRunProgress,
  updateRunProgress,
  type RunState,
} from '../gameplay/run';
import {
  BOT_ROSTER,
  RACE_FUEL_FLOOR,
  parseRaceConfig,
  RACE_CLOSE_FINISH_METERS,
  RACE_PLAYER_LANE_Z,
  raceFuelCapacity,
  raceRecordKey,
} from '../race/config';
import { BOT_PROFILES, createBotMemory, decideBot, observeTerrain, type BotMemory } from '../race/bots';
import { applyPersonality } from '../race/rivals';
import { atmosphereFor, resolveTimeOfDay } from '../rendering/atmosphere';
import { interpolateFinishTime, rankRacers, updateTrackProgress, type RankedRacer } from '../race/progress';
import {
  beginRevival,
  completeRevival,
  createRevivalState,
  detectRevivalReason,
  poseIsInvalid,
  racerBelowTrack,
  safeRespawnX,
  safeRespawnY,
  tickRevival,
  type RevivalState,
} from '../race/revival';
import { raceAward, settleRace } from '../race/rewards';
import {
  countdownLabel,
  createRaceSession,
  finalizeStandings,
  markPlayerFinish,
  tickCountdown,
  tickSettle,
  type RaceSession,
} from '../race/session';
import { resolveRaceSeed } from '../race/seed';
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
  reacquireWheelContact,
  resetVehicle,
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
import { activeChunkIndicesForSpan, chunksCoveringDistance, courseChunkSignature, isChunkCountBounded } from '../terrain/chunks';
import { heightAt, slopeAt } from '../terrain/height';
import { buildChunkMesh } from '../terrain/mesh';
import { spawnObstacleBody, stepFerryBody } from '../physics/obstacleBody';
import { ferryHeight, obstacleIsFair, obstacleSignature, obstaclesForChunk, type Obstacle } from '../terrain/obstacles';
import { advanceTutorial, createTutorialState, tutorialPrompt, type TutorialState } from '../progression/tutorial';
import { SURFACES, boundedGrip, surfaceAt, surfaceProfile } from '../terrain/surfaces';
import { weatherAt } from '../terrain/weather';
import { inspectCourse, starterFitsCourse } from '../terrain/director';
import { describeRaceCourse, type RaceCourseDescriptor } from '../race/course';
import { eventGripScale, eventWarningAt, eventsForCourse, type CourseEvent } from '../events/director';
import { updateFlow } from '../gameplay/flow';
import {
  createRush,
  noteRushRevival,
  rushAirScale,
  rushEnabledForMode,
  rushEngineScale,
  rushSpeedCap,
  updateRush,
  type RushState,
} from '../gameplay/rush';
import {
  abilityDriveMods,
  abilityEnabledForMode,
  createAbility,
  updateAbility,
  type AbilityState,
} from '../gameplay/ability';
import { challengeById, evaluateChallenge } from '../progression/career';
import { ghostKey, interpolateGhost, isCompatibleGhost, makeGhost, trimGhosts } from '../progression/ghosts';
import { createLifecycle, disposeLifecycle, isSimulating, pauseLifecycle, resumeLifecycle, setHidden, startLifecycle } from './lifecycle';
import { consumeTimestep, createTimestep, resetTimestep } from './timestep';

interface PhysicsChunk {
  index: number;
  body: RAPIER.RigidBody;
}

interface BotActor {
  id: string;
  name: string;
  mark: string;
  paint: PaintId;
  laneZ: number;
  vehicle: VehicleHandles;
  view: VehicleView;
  fuel: FuelState;
  collectedIds: Set<string>;
  progress: number;
  prevX: number;
  finishTime: number | null;
  finished: boolean;
  dnf: boolean;
  revival: RevivalState;
  brain: BotMemory;
  throttle: number;
  brake: number;
  prevPose: VehiclePose;
  currPose: VehiclePose;
  prevWheels: WheelVisual[];
  currWheels: WheelVisual[];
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
  const modeSalt =
    mode === 'challenge' ? 0x1111 : mode === 'time-trial' ? 0x2222 : mode === 'practice' ? 0x3333 : mode === 'race' ? 0x4444 : 0;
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
  private obstacleBodies = new Map<string, { body: RAPIER.RigidBody; signature: string }>();
  private courseSignature = '';
  private raceCourse: RaceCourseDescriptor | null = null;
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
  private lastFlips = 0;
  private rush: RushState = createRush(true);
  private ability: AbilityState = createAbility('ridge-runner', true);
  private courseEvents: CourseEvent[] = [];
  private courseOk = true;
  private finishMoment = false;
  private race: RaceSession | null = null;
  private bots: BotActor[] = [];
  private pendingRace: RaceConfig | null = null;
  private pendingRaceSeed: number | null = null;
  private photoMode = false;
  private photoYaw = 0.15;
  private photoPitch = 0.18;
  private photoZoom = 1;
  private playerPrevX = 6;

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
    this.vehicleView = new VehicleView(this.tuning, this.save.cosmetics.paint, this.save.cosmetics.wheels, this.liveQuality, this.vehicleExtras());
    this.vehicleView.setDebug(this.showDebug);
    this.view.setDebug(this.showDebug);
    this.view.scene.add(this.vehicleView.group);
    this.applyAtmosphere();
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
    if (this.pendingRace) {
      this.biome = this.pendingRace.biome;
      this.mode = 'race';
      this.seed = resolveRaceSeed(this.biome, this.pendingRaceSeed ?? this.save.lastRaceSeed, this.pendingRace.distance);
    } else {
      this.resolveCourse(save);
    }
    this.tuning = this.resolveTuning();
    this.applyAudioSettings();
    const qualityChanged = this.liveQuality !== save.settings.quality;
    this.liveQuality = save.settings.quality;
    this.adaptive = createAdaptive(this.liveQuality);
    this.view?.setQuality(this.liveQuality);
    if (qualityChanged) this.rebuildVehicleViews();
    this.view?.setBiome(this.biome);
    this.view?.setMode(this.mode);
    this.applyAtmosphere();
    this.audio.setBiome(this.biome);
    this.follow?.setFeel({
      shake: save.settings.cameraShake,
      reducedMotion: save.settings.reducedMotion,
    });
    this.follow?.setRaceView(this.mode === 'race' || Boolean(this.pendingRace));
    this.controls?.setLayout(save.settings.controlLayout);
  }

  setTouch(throttle: boolean, brake: boolean): void {
    this.controls?.setTouch(throttle, brake);
  }

  setTouchRush(held: boolean): void {
    this.controls?.setTouchRush(held);
  }

  setTouchAbility(held: boolean): void {
    this.controls?.setTouchAbility(held);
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
    this.photoMode = false;
    this.spawnRun();
    this.resume();
  }

  clearRaceMode(): void {
    this.pendingRace = null;
    this.pendingRaceSeed = null;
    this.race = null;
    this.disposeBots();
  }

  beginRace(config: RaceConfig, seed?: number): void {
    this.pendingRace = parseRaceConfig(config, this.save.selectedBiome, this.save.selectedVehicle);
    this.pendingRace = {
      ...this.pendingRace,
      biome: this.save.unlockedBiomes.includes(this.pendingRace.biome) ? this.pendingRace.biome : this.save.selectedBiome,
      vehicleId: this.save.selectedVehicle,
    };
    this.pendingRaceSeed = resolveRaceSeed(this.pendingRace.biome, seed ?? this.save.lastRaceSeed, this.pendingRace.distance);
    this.photoMode = false;
    this.spawnRun();
    this.resume();
  }

  currentSeed(): number {
    return this.seed;
  }

  setPhotoMode(enabled: boolean): void {
    this.photoMode = enabled;
    if (!enabled) {
      this.photoYaw = 0.15;
      this.photoPitch = 0.18;
      this.photoZoom = 1;
    }
  }

  nudgePhoto(yaw: number, pitch: number, zoom: number): void {
    if (!this.photoMode) return;
    this.photoYaw += yaw;
    this.photoPitch = Math.min(0.7, Math.max(-0.15, this.photoPitch + pitch));
    this.photoZoom = Math.min(1.6, Math.max(0.7, this.photoZoom + zoom));
  }

  capturePhoto(): string | null {
    if (!this.view || !this.follow) return null;
    try {
      this.view.render(this.follow.camera);
      return this.canvas.toDataURL('image/png');
    } catch {
      return null;
    }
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
    this.disposeBots();
    this.view?.dispose();
    this.world?.free();
    this.audio.dispose();
    this.world = null;
    this.vehicle = null;
    this.race = null;
    this.pendingRace = null;
    delete (window as Window & { __SR_DROP?: () => void; __SR_RUSH?: () => void }).__SR_DROP;
    delete (window as Window & { __SR_RUSH?: () => void }).__SR_RUSH;
    delete (window as Window & { __SR_ABILITY?: () => void }).__SR_ABILITY;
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
    this.clearWorld();
    if (this.pendingRace) {
      this.biome = this.pendingRace.biome;
      this.mode = 'race';
      this.challenge = null;
      this.custom = null;
      this.seed = resolveRaceSeed(this.biome, this.pendingRaceSeed ?? this.save.lastRaceSeed, this.pendingRace.distance);
    } else {
      this.resolveCourse(this.save);
    }
    this.tuning = this.resolveTuning();
    if (this.vehicleView) {
      this.view.scene.remove(this.vehicleView.group);
      this.vehicleView.dispose();
    }
    this.vehicleView = new VehicleView(this.tuning, this.save.cosmetics.paint, this.save.cosmetics.wheels, this.liveQuality, this.vehicleExtras());
    this.vehicleView.setDebug(this.showDebug);
    this.view.setDebug(this.showDebug);
    this.view.scene.add(this.vehicleView.group);
    this.view.setBiome(this.biome);
    this.view.setMode(this.mode);
    this.applyAtmosphere();
    this.audio.setBiome(this.biome);
    this.throttleApplied = 0;
    this.brakeApplied = 0;

    const startX = 6;
    const startY = heightAt(startX, this.seed, this.biome, this.mode) + 1.35 + (this.tuning.archetype === 'monster' ? 0.2 : this.tuning.wheelCount === 2 ? 0.18 : 0);
    const racing = this.mode === 'race' && this.pendingRace;
    const playerLane = racing ? RACE_PLAYER_LANE_Z : 0;
    this.vehicle = spawnVehicle(this.rapier, this.world, this.tuning, startX, startY, playerLane, Boolean(racing));
    constrainPlanar(this.vehicle, playerLane);
    const finish = racing ? this.pendingRace!.distance : (this.challenge?.finishDistance ?? MODES[this.mode].finishDistance);
    const fuelCapacity = racing ? raceFuelCapacity(this.tuning.fuelCapacity, this.pendingRace!.distance) : this.tuning.fuelCapacity;
    this.run = createRun(crypto.randomUUID(), this.seed, fuelCapacity, this.biome, this.mode, finish);
    this.rush = createRush(rushEnabledForMode(this.mode));
    this.ability = createAbility(this.save.selectedVehicle, abilityEnabledForMode(this.mode));
    this.courseEvents = eventsForCourse(this.seed, this.biome);
    this.race = racing ? createRaceSession(this.pendingRace!) : null;
    this.raceCourse = racing
      ? describeRaceCourse(this.seed, this.biome, 'race', this.pendingRace!.distance)
      : null;
    if (this.raceCourse) this.courseSignature = this.raceCourse.signature;
    this.playerPrevX = startX;
    if (racing) this.spawnBots(startX, startY);
    this.settled = false;
    this.ghostSamples = [];
    this.ghostClock = 0;
    this.simTime = 0;
    this.tutorial = createTutorialState();
    this.ghostVisible = false;
    this.hint = this.tutorialHint(0, 0);
    this.syncChunks(startX);
    if (this.showDebug) {
      (window as Window & { __SR_DROP?: () => void; __SR_RUSH?: () => void }).__SR_DROP = () => {
        if (!this.vehicle) return;
        const pose = readPose(this.vehicle);
        const y = heightAt(pose.x, this.seed, this.biome, this.mode) - 3.2;
        this.vehicle.body.setTranslation({ x: pose.x, y, z: pose.z }, true);
      };
      (window as Window & { __SR_RUSH?: () => void }).__SR_RUSH = () => {
        if (!this.rush.enabled) return;
        this.rush.value = 100;
        this.rush.ready = true;
        this.rush.label = 'Rush ready';
      };
      (window as Window & { __SR_ABILITY?: () => void }).__SR_ABILITY = () => {
        if (!this.ability.enabled) return;
        this.ability.energy = 100;
        this.ability.cooldown = 0;
      };
    }
    this.view.setFinish(finish, this.seed, this.biome, this.mode, racing ? 4.15 : 1.6);
    this.prevPose = readPose(this.vehicle);
    this.currPose = this.prevPose;
    this.prevWheels = readWheelVisuals(this.vehicle);
    this.currWheels = this.prevWheels;
    this.follow.setRaceView(Boolean(racing));
    this.follow.snap(startX, startY, heightAt(startX, this.seed, this.biome, this.mode));
    this.controls?.clear();
    resetTimestep(this.timestep);
    this.hudTimer = 0;
    this.wasGrounded = true;
    this.stuckTimer = 0;
    this.lastCleanLandings = 0;
    this.lastFlips = 0;
    this.weatherLabel = 'Clear';
    this.weatherEffect = '';
    this.surface = surfaceAt(startX, this.seed, this.biome);
    this.finishMoment = false;
    const inspectDistance = Math.max(finish ?? 1000, racing ? this.pendingRace!.distance : 1000);
    const directed = inspectCourse(this.seed, this.biome, this.mode, chunksCoveringDistance(inspectDistance));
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
      this.rebuildVehicleViews();
      this.events.onQuality?.(this.liveQuality);
    }

    const pose = this.currPose && this.prevPose ? interpolatePose(this.prevPose, this.currPose, alpha) : this.currPose;
    const wheels =
      this.currWheels && this.prevWheels ? interpolateWheels(this.prevWheels, this.currWheels, alpha) : this.currWheels ?? undefined;
    const playerLean = this.tuning.wheelCount === 2 ? Math.max(-0.16, Math.min(0.16, (this.throttleApplied - this.brakeApplied) * 0.12)) : 0;
    if (pose && this.vehicleView) this.vehicleView.sync(pose, this.vehicle, wheels, playerLean);
    for (const bot of this.bots) {
      const botPose = interpolatePose(bot.prevPose, bot.currPose, alpha);
      const botWheels = interpolateWheels(bot.prevWheels, bot.currWheels, alpha);
      const botLean = this.tuning.wheelCount === 2 ? Math.max(-0.16, Math.min(0.16, (bot.throttle - bot.brake) * 0.12)) : 0;
      bot.view.sync(botPose, bot.vehicle, botWheels, botLean);
    }
    const camPose = pose ?? readPose(this.vehicle);
    const vx = this.vehicle.body.linvel().x;
    const lookAhead = 5.3 + Math.max(0, vx) * 0.32;
    const aheadY = heightAt(camPose.x + lookAhead, this.seed, this.biome, this.mode);
    const floorY = heightAt(camPose.x, this.seed, this.biome, this.mode);
    if (this.photoMode) this.follow.applyPhoto(camPose.x, camPose.y, this.photoYaw, this.photoPitch, this.photoZoom);
    else this.follow.update(camPose.x, camPose.y, vx, Math.max(frameDt, PHYSICS_DT), aheadY, floorY);
    this.view.followSun(camPose.x, Math.max(camPose.y, floorY));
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
    const grip = boundedGrip(profile.grip * BIOMES[this.biome].grip * weather.gripMul) * eventGripScale(this.courseEvents, x);
    return { grip, rolling: profile.rolling * weather.rollingMul, id: profile.id };
  }

  private stepPhysics(): void {
    if (!this.world || !this.vehicle || !this.run || !this.rapier || !this.controls) return;
    if (this.race) {
      this.stepRacePhysics();
      return;
    }
    const input = this.controls.snapshot();
    this.throttleApplied = damp(this.throttleApplied, input.throttle, 15, PHYSICS_DT);
    this.brakeApplied = damp(this.brakeApplied, input.brake, 18, PHYSICS_DT);
    const poseNow = readPose(this.vehicle);
    const surface = this.surfaceGrip(poseNow.x);
    if (this.surface !== surface.id) {
      this.surface = surface.id;
      this.view?.particles.setColor(SURFACES[this.surface].particle);
    }
    const abilityMods = abilityDriveMods(this.ability, slopeAt(poseNow.x, this.seed, 0.5, this.biome, this.mode), isGrounded(this.vehicle));
    applyDrive(this.vehicle, this.throttleApplied, this.brakeApplied, PHYSICS_DT, surface.grip, surface.rolling, {
      engine: rushEngineScale(this.rush) * abilityMods.engine,
      air: rushAirScale(this.rush) * abilityMods.air,
      grip: abilityMods.grip,
    });
    this.simTime += PHYSICS_DT;
    for (const obstacle of this.obstacles) {
      const entry = this.obstacleBodies.get(obstacle.id);
      if (!entry || obstacle.kind !== 'ferry') continue;
      stepFerryBody(entry.body, obstacle, this.simTime);
      obstacle.y = ferryHeight(obstacle, this.simTime);
    }
    this.vehicle.controller.updateVehicle(PHYSICS_DT, this.rapier.QueryFilterFlags.EXCLUDE_DYNAMIC);
    this.world.step();
    constrainPlanar(this.vehicle);
    clampVehicleSpeed(this.vehicle, rushSpeedCap(this.tuning.maxSpeed + 3.2, this.rush));
    reacquireWheelContact(this.vehicle, heightAt(readPose(this.vehicle).x, this.seed, this.biome, this.mode));
    const settledPose = readPose(this.vehicle);
    const nearGround = settledPose.y - heightAt(settledPose.x, this.seed, this.biome, this.mode) < 1.15;
    const recovering =
      this.mode !== 'race' &&
      this.throttleApplied > 0.45 &&
      (isGrounded(this.vehicle) || nearGround) &&
      Math.abs(this.vehicle.controller.currentVehicleSpeed()) < 0.55 &&
      upYFromPose(settledPose) > 0.55;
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

    const airBefore = this.run.airborne ? this.run.airTimer : 0;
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
      this.tuning.wheelCount === 2 ? 1 : 2,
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
    this.tickRush(grounded, airBefore);
    this.tickAbility();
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
    const span = this.racerSpan(x);
    const active = activeChunkIndicesForSpan(span.min, span.max);
    const signature = this.raceCourse?.signature ?? courseChunkSignature(this.seed, this.biome, this.mode);
    if (signature !== this.courseSignature) {
      for (const chunk of this.physicsChunks.values()) this.world.removeRigidBody(chunk.body);
      for (const entry of this.obstacleBodies.values()) this.world.removeRigidBody(entry.body);
      this.physicsChunks.clear();
      this.obstacleBodies.clear();
      this.courseSignature = signature;
    }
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
    const spanNow = this.racerSpan(x);
    if (!isChunkCountBounded(this.physicsChunks.size, spanNow.max - spanNow.min)) {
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
    const keep = new Map(next.map((item) => [item.id, item]));
    for (const [id, entry] of this.obstacleBodies) {
      const obstacle = keep.get(id);
      if (!obstacle || !obstacle.solid || obstacleSignature(obstacle) !== entry.signature) {
        this.world.removeRigidBody(entry.body);
        this.obstacleBodies.delete(id);
      }
    }
    for (const obstacle of next) {
      if (!obstacle.solid || this.obstacleBodies.has(obstacle.id)) continue;
      this.obstacleBodies.set(obstacle.id, {
        body: spawnObstacleBody(this.rapier, this.world, obstacle),
        signature: obstacleSignature(obstacle),
      });
    }
    this.obstacles = next;
  }

  abandonRun(): SaveData {
    if (!this.run || this.settled) return this.save;
    if (!this.run.ended) {
      this.run.ended = true;
      this.run.reason = this.run.reason ?? 'crash';
    }
    if (this.race) {
      this.settled = true;
      this.pause();
      return this.save;
    }
    this.finishRun(false);
    return this.save;
  }

  private finishRun(notify = true): void {
    if (!this.run || this.settled) return;
    if (this.race) {
      this.finishRace();
      return;
    }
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
      coinsCollected: this.run.coins,
      flowPeak: this.run.flow.peak,
      airtime: this.run.airtime,
      weather: this.weatherLabel,
      weatherEffect: this.weatherEffect,
    });
    const withGhost = applyAchievementUnlocks(practice ? settled : this.storeGhost(settled, finished), {
      distance: this.run.distance,
      biome: this.biome,
      vehicleId: this.save.selectedVehicle,
      mode: this.mode,
      flips: this.run.flips,
      cleanLandings: this.run.cleanLandings,
      stuntChains: this.run.stuntChains,
      finished,
      practice,
      coinsCollected: this.run.coins,
      fuelLeft: this.run.fuel.fuel,
      flowPeak: this.run.flow.peak,
      airtime: this.run.airtime,
      weather: this.weatherLabel,
      weatherEffect: this.weatherEffect,
    }).save;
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
    if (notify) this.events.onRunEnd(result);
    this.pause();
  }

  private tickAbility(): void {
    if (!this.run || !this.vehicle) return;
    const wasActive = this.ability.active;
    updateAbility(this.ability, {
      dt: PHYSICS_DT,
      distance: this.run.distance,
      speed: this.vehicle.controller.currentVehicleSpeed(),
      throttle: this.throttleApplied,
      activate: this.controls?.consumeAbility() ?? false,
      paused: false,
    });
    if (!wasActive && this.ability.active) this.audio.ui();
  }

  private tickRush(grounded: boolean, landedAirTime: number): void {
    if (!this.run || !this.vehicle) return;
    const wasReady = this.rush.ready;
    const wasActive = this.rush.active;
    updateRush(this.rush, {
      dt: PHYSICS_DT,
      distance: this.run.distance,
      speed: this.vehicle.controller.currentVehicleSpeed(),
      grounded,
      throttle: this.throttleApplied,
      cleanLandings: this.run.cleanLandings,
      flips: this.run.flips,
      landedAirTime,
      activate: this.controls?.consumeRush() ?? false,
      paused: false,
    });
    this.lastFlips = this.run.flips;
    if (!wasActive && this.rush.active) this.audio.rush();
    else if (!wasReady && this.rush.ready) this.audio.ui();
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
      rush: this.rush.value,
      rushReady: this.rush.ready,
      rushActive: this.rush.active,
      rushRemaining: this.rush.remaining,
      rushLabel: this.rush.label,
      rushEnabled: this.rush.enabled,
      abilityEnabled: this.ability.enabled,
      abilityName: this.ability.def.name,
      abilityEnergy: this.ability.energy,
      abilityActive: this.ability.active,
      abilityRemaining: this.ability.remaining,
      abilityReady: this.ability.enabled && this.ability.energy >= 100 && !this.ability.active && this.ability.cooldown <= 0,
      eventWarning: this.vehicle
        ? (eventWarningAt(this.courseEvents, readPose(this.vehicle).x)?.warning ??
          (eventGripScale(this.courseEvents, readPose(this.vehicle).x) < 1
            ? `${this.courseEvents[0]?.name ?? 'Event'} · reduced grip`
            : ''))
        : '',
      personality: VEHICLE_PERSONALITY[this.save.selectedVehicle],
      objective: this.objectiveLabel(),
      hint: this.hint,
      quality: this.liveQuality,
      racePlace: this.raceHud().place,
      raceField: this.raceHud().field,
      raceRemaining: this.race ? Math.max(0, this.race.config.distance - this.run.distance) : 0,
      raceCountdown: this.race ? countdownLabel(this.race) : '',
      raceRevival: this.race?.playerRevival.active ? this.race.playerRevival.remaining : 0,
      racePhase: this.race?.phase ?? '',
      raceRacers: this.raceHud().racers,
    };
    this.events.onHud(hud);
  }

  private raceHud(): { place: number; field: number; racers: RaceHudRacer[] } {
    if (!this.race || !this.run) return { place: 0, field: 0, racers: [] };
    const ranked = rankRacers(this.currentStandings());
    const racers: RaceHudRacer[] = ranked.map((row) => ({
      id: row.id,
      name: row.name,
      mark: row.mark,
      progress: row.progress,
      remaining: Math.max(0, this.race!.config.distance - row.progress),
      finished: row.finished,
      reviving: row.isPlayer ? this.race!.playerRevival.active : Boolean(this.bots.find((bot) => bot.id === row.id)?.revival.active),
      isPlayer: row.isPlayer,
    }));
    const place = ranked.findIndex((row) => row.isPlayer) + 1;
    return { place: Math.max(1, place), field: ranked.length, racers };
  }

  private currentStandings(): RankedRacer[] {
    if (!this.run || !this.race) return [];
    const rows: RankedRacer[] = [
      {
        id: 'player',
        name: 'You',
        mark: 'Y',
        progress: this.run.distance,
        finishTime: this.race.playerFinishTime,
        finished: this.race.playerFinished,
        dnf: this.race.playerDnf,
        revivals: this.race.playerRevival.count,
        isPlayer: true,
      },
    ];
    for (const bot of this.bots) {
      rows.push({
        id: bot.id,
        name: bot.name,
        mark: bot.mark,
        progress: bot.progress,
        finishTime: bot.finishTime,
        finished: bot.finished,
        dnf: bot.dnf,
        revivals: bot.revival.count,
        isPlayer: false,
      });
    }
    return rows;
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
      slope: slopeAt(pose.x, this.seed, 0.5, this.biome, this.mode),
      chunk: Math.floor(pose.x / CHUNK_LENGTH),
      surface: this.surface,
      clearance: pose.y - heightAt(pose.x, this.seed, this.biome, this.mode),
      grounded,
      speed: this.vehicle?.controller.currentVehicleSpeed() ?? 0,
      slip: this.vehicle ? averageSlip(this.vehicle) : 0,
      throttle,
      biome: this.biome,
      mode: this.mode,
      weather: this.weatherLabel,
      flow: this.run?.flow.value ?? 0,
      elapsed: this.run?.elapsed ?? 0,
      ended: this.run?.ended ?? false,
      reason: this.run?.reason ?? null,
      contacts: wheels.map((wheel) => wheel.contact),
      suspension: wheels.map((wheel) => wheel.y),
      courseOk: this.courseOk,
      obstacle: this.nearestObstacleLabel(pose.x),
      course: this.courseSignature,
      bots: this.bots.map((bot) => `${bot.id}:${bot.currPose.x.toFixed(1)}${bot.revival.active ? ':rev' : ''}`).join(' '),
      revival: this.race?.playerRevival.active
        ? `${this.race.playerRevival.reason ?? 'rev'} ${this.race.playerRevival.remaining.toFixed(1)}`
        : 'none',
    };
  }

  private nearestObstacleLabel(x: number): string {
    let nearest: { kind: string; x: number } | null = null;
    for (const obstacle of this.obstacles) {
      if (!nearest || Math.abs(obstacle.x - x) < Math.abs(nearest.x - x)) nearest = obstacle;
    }
    if (!nearest || Math.abs(nearest.x - x) > 18) return 'none';
    return `${nearest.kind}@${nearest.x.toFixed(1)}`;
  }

  private publishDebug(): void {
    if (!this.vehicle || !this.currPose) return;
    const payload = this.debugPayload(this.currPose, isGrounded(this.vehicle), this.throttleApplied);
    const debug: DebugSnapshot = {
      seed: this.seed,
      x: this.currPose.x,
      y: this.currPose.y,
      terrain: heightAt(this.currPose.x, this.seed, this.biome, this.mode),
      slope: slopeAt(this.currPose.x, this.seed, 0.5, this.biome, this.mode),
      chunk: Math.floor(this.currPose.x / CHUNK_LENGTH),
      biome: this.biome,
      mode: this.mode,
      surface: this.surface,
      clearance: this.currPose.y - heightAt(this.currPose.x, this.seed, this.biome, this.mode),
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
      obstacle: String(payload.obstacle ?? 'none'),
      course: String(payload.course ?? this.courseSignature),
      bots: String(payload.bots ?? ''),
      revival: String(payload.revival ?? 'none'),
    };
    this.events.onDebug?.(debug);
  }

  private objectiveLabel(): string {
    if (this.mode === 'practice') return 'Practice · no rewards';
    if (this.mode === 'race' && this.race) {
      return `${this.race.config.difficulty} · ${this.race.config.distance.toFixed(0)} m`;
    }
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
    if (this.mode === 'race') return '';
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
    this.disposeBots();
  }

  private disposeBots(): void {
    if (this.world) {
      for (const bot of this.bots) destroyVehicle(this.world, bot.vehicle);
    }
    for (const bot of this.bots) bot.view.dispose();
    this.bots = [];
  }

  private racerSpan(playerX: number): { min: number; max: number } {
    let min = playerX;
    let max = playerX;
    for (const bot of this.bots) {
      min = Math.min(min, bot.currPose.x);
      max = Math.max(max, bot.currPose.x);
    }
    return { min, max };
  }

  private rebuildVehicleViews(): void {
    if (!this.view) return;
    if (this.vehicleView) {
      this.view.scene.remove(this.vehicleView.group);
      this.vehicleView.dispose();
      this.vehicleView = new VehicleView(this.tuning, this.save.cosmetics.paint, this.save.cosmetics.wheels, this.liveQuality, this.vehicleExtras());
      this.vehicleView.setDebug(this.showDebug);
      this.view.scene.add(this.vehicleView.group);
    }
    for (const bot of this.bots) {
      this.view.scene.remove(bot.view.group);
      bot.view.dispose();
      bot.view = new VehicleView(this.tuning, bot.paint, this.save.cosmetics.wheels, this.liveQuality, { headlights: this.headlightsOn() });
      bot.view.setDebug(this.showDebug);
      this.view.scene.add(bot.view.group);
    }
  }

  private spawnBots(startX: number, startY: number): void {
    if (!this.rapier || !this.world || !this.view || !this.pendingRace) return;
    this.disposeBots();
    const count = this.pendingRace.opponents;
    for (let i = 0; i < count; i += 1) {
      const roster = BOT_ROSTER[i]!;
      const vehicle = spawnVehicle(this.rapier, this.world, this.tuning, startX, startY, roster.laneZ, true);
      constrainPlanar(vehicle, roster.laneZ);
      const view = new VehicleView(this.tuning, roster.paint, this.save.cosmetics.wheels, this.liveQuality, { headlights: this.headlightsOn() });
      view.setDebug(this.showDebug);
      this.view.scene.add(view.group);
      const pose = readPose(vehicle);
      const wheels = readWheelVisuals(vehicle);
      this.bots.push({
        id: roster.id,
        name: roster.name,
        mark: roster.mark,
        paint: roster.paint,
        laneZ: roster.laneZ,
        vehicle,
        view,
        fuel: createFuel(this.run?.fuel.capacity ?? this.tuning.fuelCapacity),
        collectedIds: new Set(),
        progress: 0,
        prevX: startX,
        finishTime: null,
        finished: false,
        dnf: false,
        revival: createRevivalState(),
        brain: createBotMemory(),
        throttle: 0,
        brake: 0,
        prevPose: pose,
        currPose: pose,
        prevWheels: wheels,
        currWheels: wheels,
      });
    }
  }

  private stepRacePhysics(): void {
    if (!this.world || !this.vehicle || !this.run || !this.rapier || !this.controls || !this.race) return;
    const racingLive = this.race.phase === 'running' || this.race.phase === 'settling';
    if (this.race.phase === 'countdown') tickCountdown(this.race, PHYSICS_DT);

    const input = this.controls.snapshot();
    const playerLocked = this.race.phase === 'countdown' || this.race.playerRevival.active || this.race.playerFinished;
    const throttleTarget = playerLocked ? 0 : input.throttle;
    const brakeTarget = playerLocked ? 0 : input.brake;
    this.throttleApplied = damp(this.throttleApplied, throttleTarget, 15, PHYSICS_DT);
    this.brakeApplied = damp(this.brakeApplied, brakeTarget, 18, PHYSICS_DT);

    this.driveActor(this.vehicle, RACE_PLAYER_LANE_Z, this.throttleApplied, this.brakeApplied, this.race.playerRevival.active);
    for (const bot of this.bots) {
      if (!bot.finished && !bot.revival.active && racingLive) {
        const pose = readPose(bot.vehicle);
        const terrain = observeTerrain(pose.x, BOT_PROFILES[this.race.config.difficulty].lookAhead, (x) =>
          heightAt(x, this.seed, this.biome, this.mode),
        );
        const decision = decideBot(
          applyPersonality(BOT_PROFILES[this.race.config.difficulty], rosterPersonality(bot.id)),
          {
            x: pose.x,
            speed: bot.vehicle.controller.currentVehicleSpeed(),
            pitch: pitchFromPose(pose),
            grounded: isGrounded(bot.vehicle),
            upY: upYFromPose(pose),
            fuelRatio: bot.fuel.fuel / Math.max(1, bot.fuel.capacity),
            ...terrain,
          },
          bot.brain,
          PHYSICS_DT,
          this.seed,
          Number(bot.id.slice(-1)),
          this.simTime,
        );
        bot.throttle = decision.throttle;
        bot.brake = decision.brake;
      } else {
        bot.throttle = 0;
        bot.brake = 0;
      }
      this.driveActor(bot.vehicle, bot.laneZ, bot.throttle, bot.brake, bot.revival.active);
    }

    this.simTime += PHYSICS_DT;
    for (const obstacle of this.obstacles) {
      const entry = this.obstacleBodies.get(obstacle.id);
      if (!entry || obstacle.kind !== 'ferry') continue;
      stepFerryBody(entry.body, obstacle, this.simTime);
      obstacle.y = ferryHeight(obstacle, this.simTime);
    }

    this.vehicle.controller.updateVehicle(PHYSICS_DT, this.rapier.QueryFilterFlags.EXCLUDE_DYNAMIC);
    for (const bot of this.bots) bot.vehicle.controller.updateVehicle(PHYSICS_DT, this.rapier.QueryFilterFlags.EXCLUDE_DYNAMIC);
    this.world.step();
    constrainPlanar(this.vehicle, RACE_PLAYER_LANE_Z);
    clampVehicleSpeed(this.vehicle);
    reacquireWheelContact(this.vehicle, heightAt(readPose(this.vehicle).x, this.seed, this.biome, this.mode));
    for (const bot of this.bots) {
      constrainPlanar(bot.vehicle, bot.laneZ);
      clampVehicleSpeed(bot.vehicle);
      reacquireWheelContact(bot.vehicle, heightAt(readPose(bot.vehicle).x, this.seed, this.biome, this.mode));
    }

    this.prevPose = this.currPose;
    this.currPose = readPose(this.vehicle);
    this.prevWheels = this.currWheels;
    this.currWheels = readWheelVisuals(this.vehicle);
    for (const bot of this.bots) {
      bot.prevPose = bot.currPose;
      bot.currPose = readPose(bot.vehicle);
      bot.prevWheels = bot.currWheels;
      bot.currWheels = readWheelVisuals(bot.vehicle);
    }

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
    this.wasGrounded = grounded;
    noteAirVelocity(this.run, vy);

    if (racingLive && !this.race.playerRevival.active) {
      const nearby = collectNearby(this.pickups, pose.x, pose.y, this.run.collectedIds);
      if (nearby.coins || nearby.fuel) {
        applyPickupRewards(this.run, nearby.coins, nearby.fuel);
        this.audio.pickup(nearby.fuel ? 'fuel' : 'coin');
      }
    }

    updateRaceRunProgress(
      this.run,
      pose.x,
      pitchFromPose(pose),
      upYFromPose(pose),
      this.vehicle.controller.currentVehicleSpeed(),
      grounded,
      racingLive ? this.throttleApplied : 0,
      PHYSICS_DT,
      this.tuning.fuelBurnRate,
      wheels,
      vy,
      racingLive,
      this.tuning.wheelCount === 2 ? 1 : 2,
    );
    if (racingLive) this.race.elapsed = this.run.elapsed;

    this.updatePlayerRevival(pose);
    this.tryFinishPlayer(pose.x);

    for (const bot of this.bots) this.stepBotProgress(bot, racingLive);

    if (this.race.phase === 'settling') {
      const allBotsDone = this.bots.every((bot) => bot.finished || bot.dnf);
      const closeFinish = this.bots.some(
        (bot) =>
          !bot.finished &&
          !bot.dnf &&
          (bot.revival.active || this.race!.config.distance - bot.progress <= RACE_CLOSE_FINISH_METERS),
      );
      if (tickSettle(this.race, PHYSICS_DT, allBotsDone, closeFinish)) {
        for (const bot of this.bots) {
          if (!bot.finished) bot.dnf = true;
        }
        this.run.ended = true;
        this.run.reason = this.race.playerFinished ? 'finish' : 'crash';
      }
    }

    this.hint =
      this.race.phase === 'countdown'
        ? 'Hold the line. The race starts after the countdown.'
        : this.race.playerRevival.active
          ? `Revival in ${this.race.playerRevival.remaining.toFixed(1)} s`
          : this.race.playerFinished
            ? 'Finished. Waiting for the remaining racers.'
            : '';

    this.audio.engine(
      this.vehicle.controller.currentVehicleSpeed(),
      this.throttleApplied,
      racingLive,
      averageSlip(this.vehicle),
      this.brakeApplied,
      this.surface,
    );
  }

  private driveActor(vehicle: VehicleHandles, laneZ: number, throttle: number, brake: number, frozen: boolean): void {
    const pose = readPose(vehicle);
    const surface = this.surfaceGrip(pose.x);
    if (vehicle === this.vehicle && this.surface !== surface.id) {
      this.surface = surface.id;
      this.view?.particles.setColor(SURFACES[this.surface].particle);
    }
    if (frozen) {
      vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      vehicle.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      applyDrive(vehicle, 0, 0, PHYSICS_DT, surface.grip, surface.rolling);
    } else {
      applyDrive(vehicle, throttle, brake, PHYSICS_DT, surface.grip, surface.rolling);
    }
    constrainPlanar(vehicle, laneZ);
  }

  private updatePlayerRevival(pose: VehiclePose): void {
    if (!this.race || !this.run || !this.vehicle) return;
    if (this.race.playerFinished) return;
    const ready = tickRevival(this.race.playerRevival, PHYSICS_DT);
    if (ready) {
      this.respawnActor(this.vehicle, RACE_PLAYER_LANE_Z, this.run.distance, this.run.fuel);
      completeRevival(this.race.playerRevival);
      noteRushRevival(this.rush, this.run.distance);
      this.snapRaceCamera();
      return;
    }
    if (this.race.playerRevival.active) {
      this.recoverFallenRacer(this.vehicle, RACE_PLAYER_LANE_Z, this.run.distance, this.run.fuel, true);
      return;
    }
    if (this.race.phase !== 'running' && this.race.phase !== 'settling') return;
    const reason = detectRevivalReason({
      x: pose.x,
      y: pose.y,
      z: pose.z,
      upY: upYFromPose(pose),
      speed: this.vehicle.controller.currentVehicleSpeed(),
      grounded: isGrounded(this.vehicle),
      throttle: this.throttleApplied,
      brake: this.brakeApplied,
      fuelEmpty: this.run.fuel.fuel <= 0,
      progress: this.run.distance,
      dt: PHYSICS_DT,
      seed: this.seed,
      biome: this.biome,
      mode: this.mode,
      state: this.race.playerRevival,
    });
    if (reason) {
      beginRevival(this.race.playerRevival, reason);
      if (reason === 'crash' || reason === 'invalid') {
        this.recoverFallenRacer(this.vehicle, RACE_PLAYER_LANE_Z, this.run.distance, this.run.fuel, true);
      }
    }
  }

  private stepBotProgress(bot: BotActor, racingLive: boolean): void {
    if (!this.race || bot.finished || bot.dnf) return;
    const pose = bot.currPose;
    if (racingLive && !bot.revival.active) {
      const nearby = collectNearby(
        this.pickups.map((pickup) => ({ ...pickup, collected: bot.collectedIds.has(pickup.id) })),
        pose.x,
        pose.y,
        bot.collectedIds,
      );
      if (nearby.fuel) addFuel(bot.fuel, nearby.fuel);
      consumeFuel(bot.fuel, bot.throttle, PHYSICS_DT, this.tuning.fuelBurnRate, bot.vehicle.controller.currentVehicleSpeed());
    }
    bot.progress = updateTrackProgress(bot.progress, pose.x);
    const ready = tickRevival(bot.revival, PHYSICS_DT);
    if (ready) {
      this.respawnActor(bot.vehicle, bot.laneZ, bot.progress, bot.fuel);
      completeRevival(bot.revival);
      bot.currPose = readPose(bot.vehicle);
      return;
    }
    if (bot.revival.active) {
      this.recoverFallenRacer(bot.vehicle, bot.laneZ, bot.progress, bot.fuel, false);
      bot.currPose = readPose(bot.vehicle);
      return;
    }
    if (racingLive) {
      const reason = detectRevivalReason({
        x: pose.x,
        y: pose.y,
        z: pose.z,
        upY: upYFromPose(pose),
        speed: bot.vehicle.controller.currentVehicleSpeed(),
        grounded: isGrounded(bot.vehicle),
        throttle: bot.throttle,
        brake: bot.brake,
        fuelEmpty: bot.fuel.fuel <= 0,
        progress: bot.progress,
        dt: PHYSICS_DT,
        seed: this.seed,
        biome: this.biome,
        mode: this.mode,
        state: bot.revival,
      });
      if (reason) {
        beginRevival(bot.revival, reason);
        if (reason === 'crash' || reason === 'invalid') {
          this.recoverFallenRacer(bot.vehicle, bot.laneZ, bot.progress, bot.fuel, false);
          bot.currPose = readPose(bot.vehicle);
        }
      }
    }
    const finishTime = interpolateFinishTime(bot.prevX, pose.x, this.race.config.distance, this.race.elapsed, PHYSICS_DT);
    bot.prevX = pose.x;
    if (racingLive && finishTime != null && !bot.finished) {
      bot.finished = true;
      bot.finishTime = finishTime;
    }
  }

  private tryFinishPlayer(x: number): void {
    if (!this.race || !this.run || this.race.playerFinished) return;
    if (this.race.phase !== 'running' && this.race.phase !== 'settling') {
      this.playerPrevX = x;
      return;
    }
    const finishTime = interpolateFinishTime(this.playerPrevX, x, this.race.config.distance, this.race.elapsed, PHYSICS_DT);
    this.playerPrevX = x;
    if (finishTime != null) markPlayerFinish(this.race, finishTime);
  }

  private respawnActor(vehicle: VehicleHandles, laneZ: number, progress: number, fuel: FuelState): void {
    const x = safeRespawnX(progress, this.seed, this.biome, this.mode);
    const y = safeRespawnY(
      x,
      this.seed,
      this.biome,
      this.mode,
      this.tuning.archetype === 'monster',
      this.tuning.wheelCount === 2,
    );
    resetVehicle(vehicle, x, y, laneZ);
    constrainPlanar(vehicle, laneZ);
    if (fuel.fuel < RACE_FUEL_FLOOR) fuel.fuel = Math.min(fuel.capacity, RACE_FUEL_FLOOR);
  }

  private recoverFallenRacer(
    vehicle: VehicleHandles,
    laneZ: number,
    progress: number,
    fuel: FuelState,
    snapCamera: boolean,
  ): boolean {
    const pose = readPose(vehicle);
    const terrainY = heightAt(pose.x, this.seed, this.biome, this.mode);
    if (!poseIsInvalid(pose.x, pose.y, pose.z) && !racerBelowTrack(pose.y, terrainY)) return false;
    this.respawnActor(vehicle, laneZ, progress, fuel);
    if (snapCamera) this.snapRaceCamera();
    return true;
  }

  private snapRaceCamera(): void {
    if (!this.vehicle || !this.follow) return;
    const pose = readPose(this.vehicle);
    this.follow.snap(pose.x, pose.y, heightAt(pose.x, this.seed, this.biome, this.mode));
  }

  private finishRace(): void {
    if (!this.run || !this.race || this.settled) return;
    this.settled = true;
    const standings = finalizeStandings(this.currentStandings()).map((row, index) => ({ ...row, place: index + 1 }));
    const player = standings.find((row) => row.isPlayer);
    const award = raceAward(this.race.config, player?.place ?? standings.length, Boolean(player?.finished), standings.length);
    const key = raceRecordKey({
      ...this.race.config,
      biome: this.biome,
      vehicleId: this.save.selectedVehicle,
    });
    const previousBest = this.save.raceStats.bestTimes[key] ?? null;
    const beforeAchievements = new Set(this.save.achievements);
    const settled = settleRace(
      this.save,
      this.run.runId,
      award,
      { ...this.race.config, biome: this.biome, vehicleId: this.save.selectedVehicle },
      standings,
      this.race.playerFinishTime,
      this.race.playerRevival.count,
      {
        flips: this.run.flips,
        cleanLandings: this.run.cleanLandings,
        stuntChains: this.run.stuntChains,
        coinsCollected: this.run.coins,
        fuelLeft: this.run.fuel.fuel,
        flowPeak: this.run.flow.peak,
        airtime: this.run.airtime,
        weather: this.weatherLabel,
        weatherEffect: this.weatherEffect,
      },
    );
    const newBest = Boolean(
      player?.finished &&
        this.race.playerFinishTime != null &&
        (previousBest == null || this.race.playerFinishTime + 0.001 < previousBest),
    );
    const result: RunResult = {
      runId: this.run.runId,
      reason: player?.finished ? 'finish' : 'crash',
      distance: this.run.distance,
      coinsCollected: this.run.coins,
      airtimeBonus: 0,
      flipBonus: 0,
      distanceBonus: 0,
      landingBonus: 0,
      stuntBonus: 0,
      flowBonus: 0,
      careerBonus: 0,
      rotationBonus: 0,
      weeklyBonus: 0,
      totalAward: award,
      bestDistance: this.save.bestDistance,
      bestTime: settled.raceStats.bestTimes[key] ?? previousBest,
      newBest,
      elapsed: this.race.playerFinishTime ?? this.race.elapsed,
      flowPeak: this.run.flow.peak,
      medal: 'none',
      mode: 'race',
      biome: this.biome,
      cleanLandings: this.run.cleanLandings,
      flips: this.run.flips,
      stuntChains: this.run.stuntChains,
      fuelLeft: this.run.fuel.fuel,
      newAchievements: settled.achievements.filter((id) => !beforeAchievements.has(id)),
      challengeId: null,
      challengeComplete: false,
      practice: false,
      objectiveProgress: player?.finished ? `Place ${player.place} / ${standings.length}` : 'Did not finish',
      racePlace: player?.place,
      raceField: standings.length,
      raceDifficulty: this.race.config.difficulty,
      raceDistance: this.race.config.distance,
      raceRevivals: this.race.playerRevival.count,
      raceStandings: standings,
      raceBestTime: settled.raceStats.bestTimes[key] ?? previousBest,
      raceNewBest: newBest,
    };
    this.save = settled;
    this.events.onRunEnd(result);
    this.pause();
  }

  private clearWorld(): void {
    this.clearActors();
    if (this.world) {
      for (const chunk of this.physicsChunks.values()) this.world.removeRigidBody(chunk.body);
      for (const entry of this.obstacleBodies.values()) this.world.removeRigidBody(entry.body);
    }
    this.physicsChunks.clear();
    this.obstacleBodies.clear();
    this.courseSignature = '';
    this.raceCourse = null;
    this.pickups = [];
    this.obstacles = [];
    this.view?.clearCourse();
  }

  private vehicleExtras(): { accessory: SaveData['cosmetics']['accessory']; headlights: boolean } {
    return { accessory: this.save.cosmetics.accessory, headlights: this.headlightsOn() };
  }

  private headlightsOn(): boolean {
    const time = resolveTimeOfDay(this.save.timeOfDay, this.seed);
    return atmosphereFor(this.biome, time, this.save.headlights).headlights;
  }

  private applyAtmosphere(): void {
    const time = resolveTimeOfDay(this.save.timeOfDay, this.seed);
    this.view?.setAtmosphere(time);
  }
}

function rosterPersonality(id: string): 'aggressive' | 'consistent' | 'risk' {
  return BOT_ROSTER.find((item) => item.id === id)?.personality ?? 'consistent';
}

export function chunkLength(): number {
  return CHUNK_LENGTH;
}

export { surfaceAt };
