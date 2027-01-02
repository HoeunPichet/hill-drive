import type RAPIER from '@dimforge/rapier3d-compat';
import {
  CHUNK_LENGTH,
  DEFAULT_SEED,
  HUD_HZ,
  PHYSICS_DT,
  MEDAL_COINS,
  ROTATION_REWARD,
  WEEKLY_REWARD,
  DEFAULT_UPGRADES,
  VEHICLES,
  VEHICLE_PERSONALITY,
  applyUpgrades,
  GRAVITY,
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
  VehicleId,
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
import { addFuel, type FuelState } from '../gameplay/fuel';
import {
  applyPickupRewards,
  createRun,
  finalizeRun,
  noteAirVelocity,
  updateRaceRunProgress,
  updateRunProgress,
  clearAirState,
  type RunState,
} from '../gameplay/run';
import {
  BOT_ROSTER,
  RACE_FUEL_FLOOR,
  parseRaceConfig,
  RACE_CLOSE_FINISH_METERS,
  RACE_FAST_FORWARD_MS,
  RACE_FINISH_BEAT,
  RACE_PLAYER_LANE_Z,
  raceFuelCapacity,
  raceRecordKey,
} from '../race/config';
import { BOT_PROFILES, createBotMemory, decideBot, decideBotRush, observeLanding, observeTerrain, type BotMemory } from '../race/bots';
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
import { medalForTime, medalTimes, MODES } from '../modes/modes';
import { createPhysicsWorld, loadRapier, type RapierModule } from '../physics/rapier';
import {
  applyDrive,
  applyStuckRecovery,
  wheelspin,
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
  isFlying,
  isResting,
  settleTouchdown,
  travelSpeed,
  type Touchdown,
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
import { ferryHeight, obstacleIsFair, obstacleSignature, type Obstacle } from '../terrain/obstacles';
import { advanceTutorial, createTutorialState, tutorialPrompt, type TutorialState } from '../progression/tutorial';
import { SURFACES, boundedGrip, surfaceAt, surfaceProfile } from '../terrain/surfaces';
import { weatherAt, type WeatherId } from '../terrain/weather';
import { contractById, contractProgress, contractRunCounts, settleContract, type ContractProof } from '../uncharted/contracts';
import { masteryById, masteryProgress, settleMastery, type MasteryProof } from '../uncharted/mastery';
import { GRAVITY_PRESETS, labIsStandardPhysics, labRecordKey, settleLabRun } from '../uncharted/lab';
import { JUNCTION_DISTANCE, routeDiscoveryCoins, routeFuelGift, routeGoalMultiplier } from '../uncharted/routes';
import { formatSectorDelta, ghostTimeAtDistance, runSplits } from '../uncharted/sectors';
import type { RouteChoice } from '../uncharted/state';
import { inspectCourse, starterFitsCourse } from '../terrain/director';
import { describeRaceCourse, type RaceCourseDescriptor } from '../race/course';
import { eventGripScale, type CourseEvent } from '../events/director';
import {
  courseObstacles,
  encountersForCourse,
  hazardEventsFromEncounters,
  jumpLiftAt,
  jumpsFromEncounters,
  type Encounter,
} from '../joy/director';
import { ENCOUNTER_RUSH, createGoalTracker, goalHud, rivalSprintTime, stepGoals, type GoalTracker } from '../joy/goals';
import {
  createMomentTracker,
  finalMoments,
  OVERTAKE_MIN_DISTANCE,
  noteBigAir,
  noteCleanLanding,
  noteCloseFinish,
  noteNearMiss,
  notePerfectLanding,
  noteSpectacularJump,
  noteGoalStreak,
  noteOvertake,
  noteRecovery,
  noteStuntCombo,
  type MomentTracker,
} from '../joy/moments';
import { resolveAdventureSeed } from '../joy/seeds';
import { CLOSE_FINISH_SECONDS, closestRival, raceRivalLine, recordRivalStories } from '../joy/rivals';
import { settleJoyRewards } from '../joy/rewards';
import { festivalComplete, festivalRunClears, markFestivalClear, type FestivalActivity } from '../joy/festival';
import { EXPEDITION_EXPLORE_GOALS, completeExpeditionStage, expeditionRunCounts, type ExpeditionRun } from '../joy/expedition';
import { updateFlow } from '../gameplay/flow';
import {
  awardRushGoal,
  awardRushOvertake,
  createRush,
  noteRushRevival,
  rushAirScale,
  rushEnabledForMode,
  rushEngineScale,
  rushSpeedCap,
  rushTopScale,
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
import {
  closeGhost,
  createGhostRecorder,
  ghostIsBetter,
  ghostKey,
  interpolateGhost,
  isCompatibleGhost,
  makeGhost,
  recordGhostSample,
  trimGhosts,
  type GhostRecorder,
} from '../progression/ghosts';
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
  /** The same run bookkeeping as the player, so landings and flips charge Rush by the same rules. */
  run: RunState;
  rush: RushState;
  rushReadyFor: number;
  wantsRush: boolean;
  goals: GoalTracker;
  place: number;
  collectedIds: Set<string>;
  progress: number;
  prevX: number;
  finishTime: number | null;
  finished: boolean;
  dnf: boolean;
  revival: RevivalState;
  brain: BotMemory;
  /** Landing of the current step, shared by scoring and Rush. */
  touchdown: Touchdown | null;
  throttle: number;
  brake: number;
  prevPose: VehiclePose;
  currPose: VehiclePose;
  prevWheels: WheelVisual[];
  currWheels: WheelVisual[];
}

/** Share of the screen that pedals and dials take from the bottom of a phone. */
function screenLift(width: number, height: number): number {
  if (height <= 480) return 0.1;
  return width <= 700 ? 0.07 : 0;
}

/** Why a run was started. Only a run that matches it can clear it. */
export interface JoyContext {
  festival?: FestivalActivity | null;
  expedition?: ExpeditionRun | null;
  rematch?: boolean;
  /** Course for a Hill Challenge or Time Trial that is not the standard one. */
  courseSeed?: number | null;
  /** The player's own Bot Race setup, put back after an activity used another one. */
  keepRaceConfig?: RaceConfig | null;
  contractId?: string | null;
  masteryId?: string | null;
  lab?: import('../uncharted/state').LabConfig | null;
  junction?: boolean;
  /** Practice with ramps, because two lessons need a jump and the plain practice road has none worth the name. */
  academy?: boolean;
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
  /** Time in the air of the jump that just ended, or 0. */
  private landedAir = 0;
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
  private ghostRecorder: GhostRecorder = createGhostRecorder();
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
  private encounters: Encounter[] = [];
  private moments: MomentTracker = createMomentTracker();
  private momentLabel = '';
  private momentUntil = 0;
  private lastRacePlace = 0;
  private jumps: Obstacle[] = [];
  private goals: GoalTracker = createGoalTracker();
  private joy: JoyContext = {};
  private routeChoice: RouteChoice | null = null;
  private junctionOpen = false;
  private goalsAtJunction = 0;
  private weatherForce: WeatherId | null = null;
  private ghostDelta = '';
  private weatherSeen = 'Clear';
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
  /** Vehicle and course picked at spawn. The save may change under a paused or settled run. */
  private runVehicleId: VehicleId;
  private readonly chunkContent = new Map<number, { pickups: Pickup[]; obstacles: Obstacle[] }>();
  private activeChunks = '';

  constructor(options: GameOptions) {
    this.canvas = options.canvas;
    this.events = options.events;
    this.save = options.save;
    this.biome = options.save.selectedBiome;
    this.mode = options.save.selectedMode;
    this.runVehicleId = options.save.selectedVehicle;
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
    this.follow.resize(this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight), screenLift(this.canvas.clientWidth, this.canvas.clientHeight));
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
    this.running = true;
    startLifecycle(this.lifecycle);
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Keep the engine on the save the app just stored, so a later settlement or exit never restores an older one. */
  syncSave(save: SaveData): void {
    this.save = save;
  }

  /** Apply settings to the live run. The course, vehicle, and tuning stay as spawned until the next run. */
  applySave(save: SaveData): void {
    const headlights = this.headlightsOn();
    this.save = save;
    this.applyAudioSettings();
    const quality = save.settings.quality;
    if (this.adaptive.manual !== quality || !save.settings.adaptiveQuality) {
      const qualityChanged = this.liveQuality !== quality;
      this.liveQuality = quality;
      this.adaptive = createAdaptive(quality);
      this.view?.setQuality(quality);
      if (qualityChanged) this.rebuildVehicleViews();
    }
    this.applyAtmosphere();
    if (headlights !== this.headlightsOn()) this.rebuildVehicleViews();
    this.follow?.setFeel({
      shake: save.settings.cameraShake,
      reducedMotion: save.settings.reducedMotion,
    });
    this.controls?.setLayout(save.settings.controlLayout);
  }

  /** What the next run was started for. Every start sets it, so an old activity can never claim a later run. */
  setJoyContext(context: JoyContext): void {
    this.joy = context;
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
    // The road fork waits for an answer. Escape and a resumed tab must not drive on behind it.
    if (this.junctionOpen) return;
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

  /** Sound must never hold up a run: a busy or blocked audio device can leave `resume()` pending for good. */
  unlockAudio(): void {
    this.audio.unlock().catch(() => {});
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
    this.runVehicleId = this.save.selectedVehicle;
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
    const lab = this.joy.lab;
    const finish = racing
      ? this.pendingRace!.distance
      : lab && lab.distance > 0
        ? lab.distance
        : (this.challenge?.finishDistance ?? MODES[this.mode].finishDistance);
    this.routeChoice = null;
    this.junctionOpen = false;
    this.goalsAtJunction = 0;
    this.ghostDelta = '';
    this.weatherSeen = 'Clear';
    const contractWeather = contractById(this.joy.contractId)?.forceWeather ?? null;
    this.weatherForce = lab && lab.weather !== 'seeded' ? lab.weather : contractWeather;
    if (this.world) {
      const gravity = lab ? GRAVITY_PRESETS[lab.gravity].value : GRAVITY;
      this.world.gravity = { x: 0, y: gravity, z: 0 };
    }
    const fuelCapacity = racing ? raceFuelCapacity(this.tuning.fuelCapacity, this.pendingRace!.distance) : this.tuning.fuelCapacity;
    this.run = createRun(crypto.randomUUID(), this.seed, fuelCapacity, this.biome, this.mode, finish);
    const startContract = contractById(this.joy.contractId);
    if (startContract?.startFuelRatio) {
      this.run.fuel.fuel = Math.max(8, this.run.fuel.capacity * startContract.startFuelRatio);
    }
    this.rush = createRush(rushEnabledForMode(this.mode));
    this.ability = createAbility(this.runVehicleId, abilityEnabledForMode(this.mode));
    const ramps = Boolean(this.joy.contractId || this.joy.masteryId || this.joy.academy || lab);
    this.encounters = encountersForCourse(this.seed, this.biome, this.mode, {
      distance: finish,
      fixedCourse: Boolean(this.challenge || this.custom || lab),
      allowJumps: ramps,
    });
    this.jumps = jumpsFromEncounters(this.encounters, this.seed, this.mode, ramps);
    this.goals = createGoalTracker();
    this.courseEvents = lab && !lab.hazards ? [] : hazardEventsFromEncounters(this.encounters);
    this.moments = createMomentTracker();
    this.momentLabel = '';
    this.momentUntil = 0;
    this.lastRacePlace = 0;
    this.race = racing ? createRaceSession(this.pendingRace!) : null;
    this.raceCourse = racing
      ? describeRaceCourse(this.seed, this.biome, 'race', this.pendingRace!.distance)
      : null;
    if (this.raceCourse) this.courseSignature = this.raceCourse.signature;
    this.playerPrevX = startX;
    if (racing) this.spawnBots(startX, startY);
    this.settled = false;
    this.ghostRecorder = createGhostRecorder();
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
    this.view.setEvents(this.courseEvents, this.seed, this.biome, this.mode);
    this.view.setGoals(this.encounters, this.seed, this.biome, this.mode);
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
    if (import.meta.env.DEV || this.showDebug) {
      const directed = inspectCourse(this.seed, this.biome, this.mode, chunksCoveringDistance(Math.max(finish ?? 0, 1000)));
      this.courseOk = directed.validation.ok && starterFitsCourse(this.seed, this.mode, this.biome);
    }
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
      // The winner does not wait for the field. The rest of the race is still driven for real, only faster.
      if (this.race?.phase === 'settling' && this.race.settleTimer > RACE_FINISH_BEAT) {
        const until = performance.now() + RACE_FAST_FORWARD_MS;
        while (!this.run.ended && performance.now() < until) this.stepPhysics();
      }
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
    const aheadY = heightAt(camPose.x + this.follow.lookAheadFor(vx), this.seed, this.biome, this.mode);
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

  private surfaceGrip(x: number, player: boolean): { grip: number; rolling: number; id: SurfaceId } {
    const profile = surfaceProfile(x, this.seed, this.biome);
    const weather = weatherAt(x, this.seed, this.biome, this.weatherForce);
    if (player && weather.label !== 'Clear') this.weatherSeen = weather.label;
    if (player) {
      this.weatherLabel = weather.label;
      this.weatherEffect = weather.effect;
    }
    const routeGrip = player && this.routeChoice === 'risky' ? 0.94 : 1;
    const grip = boundedGrip(profile.grip * BIOMES[this.biome].grip * weather.gripMul) * eventGripScale(this.courseEvents, x) * routeGrip;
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
    const surface = this.surfaceGrip(poseNow.x, true);
    if (this.surface !== surface.id) {
      this.surface = surface.id;
      this.view?.particles.setColor(SURFACES[this.surface].particle);
    }
    const abilityMods = abilityDriveMods(this.ability, slopeAt(poseNow.x, this.seed, 0.5, this.biome, this.mode), isGrounded(this.vehicle));
    applyDrive(this.vehicle, this.throttleApplied, this.brakeApplied, PHYSICS_DT, surface.grip, surface.rolling, {
      engine: rushEngineScale(this.rush) * abilityMods.engine,
      top: rushTopScale(this.rush),
      air: rushAirScale(this.rush) * abilityMods.air,
      grip: abilityMods.grip,
      wheelie: abilityMods.wheelie,
      fuelled: this.run.fuel.fuel > 0,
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
    const touchdown = settleTouchdown(this.vehicle);
    constrainPlanar(this.vehicle);
    clampVehicleSpeed(this.vehicle, rushSpeedCap(this.tuning.maxSpeed * (abilityMods.speed ?? 1) + 3.2, this.rush));
    reacquireWheelContact(this.vehicle, heightAt(readPose(this.vehicle).x, this.seed, this.biome, this.mode));
    const settledPose = readPose(this.vehicle);
    const nearGround = settledPose.y - heightAt(settledPose.x, this.seed, this.biome, this.mode) < 1.15;
    const recovering =
      this.mode !== 'race' &&
      this.run.fuel.fuel > 0 &&
      this.throttleApplied > 0.45 &&
      (isGrounded(this.vehicle) || nearGround) &&
      Math.abs(travelSpeed(this.vehicle)) < 0.55 &&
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
    this.kickDust(this.vehicle, pose, this.throttleApplied);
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
      travelSpeed(this.vehicle),
      grounded,
      this.throttleApplied,
      PHYSICS_DT,
      this.tuning.fuelBurnRate,
      wheels,
      vy,
      this.tuning.wheelCount === 2 ? 1 : 2,
      { flying: isFlying(this.vehicle), touchdown },
      wheelspin(this.vehicle),
    );
    const cleanLanding = this.run.cleanLandings > this.lastCleanLandings;
    this.lastCleanLandings = this.run.cleanLandings;
    this.tickJunction();
    this.tickNearMiss(pose.x, pose.y);
    updateFlow(this.run.flow, {
      speed: travelSpeed(this.vehicle),
      grounded,
      flying: isFlying(this.vehicle) && upYFromPose(pose) > 0.2,
      throttle: this.throttleApplied,
      pitch: pitchFromPose(pose),
      distance: this.run.distance,
      cleanLanding,
      slipping: wheelspin(this.vehicle) > 0.12,
      dt: PHYSICS_DT,
    });
    this.landedAir = grounded ? airBefore : 0;
    this.tickRush(grounded, airBefore);
    this.tickAbility();
    this.tickGoals();
    this.tickMoments(cleanLanding);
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
      travelSpeed(this.vehicle),
      this.throttleApplied,
      true,
      wheelspin(this.vehicle) * 8,
      this.brakeApplied,
      this.surface,
    );

    if (import.meta.env.DEV || this.showDebug) {
      (window as Window & { __SR?: unknown }).__SR = this.debugPayload(pose, grounded, input.throttle);
    }
  }

  /** Wheel dust under power or slip. Every racer uses it, so a race looks as alive as a solo run. */
  private kickDust(vehicle: VehicleHandles, pose: VehiclePose, throttle: number): void {
    if (!this.view || !isGrounded(vehicle)) return;
    const speed = Math.abs(travelSpeed(vehicle));
    const driving = throttle > 0.4 && speed > 6;
    if (!driving && wheelspin(vehicle) < 0.1) return;
    // One puff every third step per racer keeps the shared pool from recycling live dust.
    if (Math.round(this.simTime / PHYSICS_DT) % 3 !== 0) return;
    this.view.particles.burst(pose.x - 0.7, pose.y - 0.35, 1, 0.7, pose.z);
  }

  private syncChunks(x: number): void {
    if (!this.rapier || !this.world || !this.view || !this.run) return;
    const span = this.racerSpan(x);
    const active = activeChunkIndicesForSpan(span.min, span.max);
    const signature = this.raceCourse?.signature ?? courseChunkSignature(this.seed, this.biome, this.mode);
    // Course content is a pure function of the chunk, so nothing changes until the active window moves.
    const window = `${signature}|${active[0]}-${active[active.length - 1]}`;
    if (window === this.activeChunks) return;
    this.activeChunks = window;
    if (signature !== this.courseSignature) {
      this.chunkContent.clear();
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
    this.rebuildChunkContent(active, keep);
    this.rebuildObstacles();
    const spanNow = this.racerSpan(x);
    if (!isChunkCountBounded(this.physicsChunks.size, spanNow.max - spanNow.min)) {
      console.warn('Terrain chunk budget exceeded', this.physicsChunks.size);
    }
  }

  private rebuildChunkContent(active: number[], keep: Set<number>): void {
    for (const index of this.chunkContent.keys()) {
      if (!keep.has(index)) this.chunkContent.delete(index);
    }
    const collected = this.run?.collectedIds;
    for (const index of active) {
      if (this.chunkContent.has(index)) continue;
      // Race rewards come from the finishing place, so coins on a race course would promise money nobody gets.
      const skipFuel = Boolean(contractById(this.joy.contractId)?.skipFuelPickups);
      const pickups = pickupsForChunk(index, this.seed, this.biome, this.mode).filter(
        (pickup) => (this.mode !== 'race' || pickup.kind === 'fuel') && !(skipFuel && pickup.kind === 'fuel'),
      );
      for (const pickup of pickups) {
        pickup.collected = collected?.has(pickup.id) ?? false;
        pickup.y += jumpLiftAt(this.jumps, pickup.x);
      }
      const obstacles = courseObstacles(index, this.seed, this.biome, this.mode, this.jumps).filter(
        (obstacle) => obstacle.kind === 'jump' || obstacleIsFair(obstacle, this.seed, this.biome, this.mode),
      );
      this.chunkContent.set(index, { pickups, obstacles });
    }
    this.pickups = active.flatMap((index) => this.chunkContent.get(index)!.pickups);
    this.obstacles = active.flatMap((index) => this.chunkContent.get(index)!.obstacles);
  }

  private rebuildObstacles(): void {
    if (!this.rapier || !this.world) return;
    const next = this.obstacles;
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

  /** Adventure activities have no finish gate, so leaving after the target still needs a results screen. */
  endAdventureForResults(): boolean {
    if (!this.run || this.settled || this.mode !== 'adventure') return false;
    if (!this.run.ended) {
      this.run.ended = true;
      this.run.reason = this.adventureTargetMet() ? 'finish' : 'crash';
    }
    this.finishRun(true);
    return true;
  }

  private adventureTargetMet(): boolean {
    if (!this.run) return false;
    const contract = contractById(this.joy.contractId);
    if (contract) return contractRunCounts(contract, this.activityProof(false));
    if (this.joy.lab) return this.run.distance + 1e-6 >= 320;
    if (this.joy.expedition) return this.goals.cleared >= EXPEDITION_EXPLORE_GOALS;
    if (this.joy.festival?.goals) return this.goals.cleared >= this.joy.festival.goals;
    return false;
  }

  /** Shown the moment an endless activity is won. Courses with a gate end by themselves. */
  private targetLabel(): string {
    if (this.mode !== 'adventure' || !this.run || this.run.ended || !this.adventureTargetMet()) return '';
    if (this.joy.contractId) return 'Contract complete';
    if (this.joy.expedition) return 'Stage cleared';
    if (this.joy.festival) return 'Festival activity cleared';
    return 'Lab course cleared';
  }

  private finishSplits(finished: boolean): RunResult['splits'] {
    if (!this.run || !finished || this.run.finishDistance == null || this.ghostRecorder.samples.length < 4 || !this.currPose) return undefined;
    const samples = closeGhost(this.ghostRecorder, this.ghostSample(this.currPose));
    return runSplits(samples, this.save.ghosts[this.ghostStorageKey()]?.samples ?? null, this.run.finishDistance);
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
    const key = recordKey(this.biome, this.mode, this.runVehicleId, this.courseScope());
    const previousRecord = this.save.records[key];
    const labPrevious = this.joy.lab ? this.save.uncharted.labRecords[labRecordKey(this.joy.lab, this.runVehicleId)] : null;
    const previousBest = labPrevious?.bestDistance ?? previousRecord?.bestDistance ?? 0;
    const nextBest = Math.max(this.save.bestDistance, this.run.distance);
    const previousBestTime = labPrevious ? labPrevious.bestTime : (previousRecord?.bestTime ?? null);
    const beforeAchievements = new Set(this.save.achievements);
    const practice = this.mode === 'practice';
    const isolated = Boolean(this.joy.lab);
    const challengeOutcome = this.challenge
      ? evaluateChallenge(this.challenge, {
          finished,
          distance: this.run.distance,
          elapsed: this.run.elapsed,
          cleanLandings: this.run.cleanLandings,
          fuelLeft: this.run.fuel.fuel,
        })
      : null;
    const medal = challengeOutcome ? challengeOutcome.medal : finished ? medalForTime(this.mode, this.run.elapsed, medalTimes(this.mode, this.biome, this.runVehicleId)) : 'none';
    const medalBonus = practice || isolated || !finished ? 0 : MEDAL_COINS[medal];
    const award = practice || isolated ? 0 : score.totalAward + medalBonus;
    // Read before the ghost of this run replaces the one it is compared with.
    const splits = this.finishSplits(finished);
    const settled = settleRun(this.save, this.run.runId, award, this.run.distance, {
      biome: this.biome,
      mode: this.mode,
      elapsed: this.run.elapsed,
      medal,
      vehicleId: this.runVehicleId,
      courseSeed: this.courseScope(),
      cleanLandings: this.run.cleanLandings,
      flips: this.run.flips,
      finished,
      fuelLeft: this.run.fuel.fuel,
      challengeId: this.challenge?.id ?? null,
      practice,
      isolated,
      rotationDate: this.save.selectedRotationDate,
      weeklyKey: this.save.selectedWeeklyKey,
      stuntChains: this.run.stuntChains,
      coinsCollected: this.run.coins,
      flowPeak: this.run.flow.peak,
      airtime: this.run.airtime,
      weather: this.weatherLabel,
      weatherEffect: this.weatherEffect,
    });
    const withGhost = isolated
      ? this.storeGhost(settled)
      : applyAchievementUnlocks(practice ? settled : this.storeGhost(settled), {
      distance: this.run.distance,
      biome: this.biome,
      vehicleId: this.runVehicleId,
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
      goalBonus: score.goalBonus,
      medalBonus,
      medalLimits: this.challenge || isolated ? undefined : (medalTimes(this.mode, this.biome, this.runVehicleId) ?? undefined),
      splits,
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
      // A timed course is about the clock, so only a finish can beat its best.
      newBest: practice
        ? false
        : this.mode === 'adventure'
          ? this.run.distance > previousBest + 0.5
          : finished && (previousBestTime == null || this.run.elapsed + 0.001 < previousBestTime),
      elapsed: this.run.elapsed,
      flowPeak: this.run.flow.peak,
      medal,
      mode: this.mode,
      biome: this.biome,
      cleanLandings: this.run.cleanLandings,
      flips: this.run.flips,
      stuntChains: this.run.stuntChains,
      fuelLeft: this.run.fuel.fuel,
      cargo: this.run.cargo,
      cargoTracked: this.cargoTracked(),
      newAchievements: withGhost.achievements.filter((id) => !beforeAchievements.has(id)),
      challengeId: this.challenge?.id ?? null,
      challengeComplete: Boolean(challengeOutcome?.complete),
      practice,
      objectiveProgress: this.objectiveProgress(challengeOutcome?.complete ?? false),
      moments: finalMoments(this.moments),
      encounterKinds: this.passedKinds(),
      goals: this.goalSummary(),
      rushes: this.rush.activations,
    };
    const joy = this.settleJoyProgress(withGhost, finished);
    this.save = joy.save;
    if (finished) this.audio.finish(medal !== 'none');
    if (notify) this.events.onRunEnd({ ...result, ...joy.result });
    this.pause();
  }

  private tickMoments(cleanLanding: boolean): void {
    if (!this.run) return;
    // The HUD already names every landing, so a plain one is only kept for the results card.
    if (cleanLanding) {
      noteCleanLanding(this.moments, this.run.cleanLandings, this.run.distance);
      const air = noteBigAir(this.moments, this.landedAir, this.run.distance);
      if (air) this.showMoment(air.label);
      const spectacular = noteSpectacularJump(this.moments, this.landedAir, this.run.distance);
      if (spectacular) this.showMoment(spectacular.label);
      if (this.run.perfectLandings > 0) {
        const perfect = notePerfectLanding(this.moments, this.run.distance);
        if (perfect) this.showMoment(perfect.label);
      }
    }
    const combo = noteStuntCombo(this.moments, this.run.stuntChains, this.run.distance);
    if (combo) this.audio.combo(this.run.stuntChains);
    if (this.momentLabel && this.simTime > this.momentUntil) this.momentLabel = '';
  }

  private showMoment(label: string): void {
    this.momentLabel = label;
    this.momentUntil = this.simTime + 2.2;
  }

  /** Goals of the live run. Coins and Rush are paid at once, and a miss costs nothing. */
  private tickGoals(): void {
    if (!this.run || !this.vehicle || !this.currPose) return;
    const outcome = stepGoals(this.goals, this.encounters, {
      dt: PHYSICS_DT,
      x: this.currPose.x,
      speed: travelSpeed(this.vehicle),
      maxSpeed: this.tuning.maxSpeed,
      throttle: this.throttleApplied,
      cleanLandings: this.run.cleanLandings,
      slip: wheelspin(this.vehicle),
    });
    if (!outcome) return;
    this.audio.goal(outcome.cleared, outcome.streak);
    if (!outcome.cleared) return;
    awardRushGoal(this.rush, ENCOUNTER_RUSH);
    if (this.race) return;
    this.run.goalCoins += Math.round(outcome.coins * routeGoalMultiplier(this.routeChoice));
    if (outcome.fuel > 0) addFuel(this.run.fuel, outcome.fuel);
    const streak = noteGoalStreak(this.moments, outcome.streak, this.run.distance);
    if (streak) this.showMoment(streak.label);
  }

  private passedKinds(): Encounter['kind'][] {
    return this.encounters.slice(0, Math.max(this.goals.index, 3)).map((item) => item.kind);
  }

  private goalSummary(): { cleared: number; attempted: number; bestStreak: number } {
    return { cleared: this.goals.cleared, attempted: this.goals.attempted, bestStreak: this.goals.bestStreak };
  }

  private settleJoyProgress(save: SaveData, finished: boolean): { save: SaveData; result: Partial<RunResult> } {
    const before = save.joy.grantedRewards;
    let activity: RunResult['activity'];
    let next: SaveData = {
      ...save,
      joy: {
        ...save.joy,
        lastMoments: finalMoments(this.moments),
        lastEncounterKinds: this.passedKinds().slice(0, 8),
        // A career or local course is not the free-play ridge.
        lastAdventureSeed: this.mode === 'adventure' && this.courseScope() == null ? this.seed : save.joy.lastAdventureSeed,
      },
    };
    const run = { mode: this.mode, biome: this.biome, finished, goalsCleared: this.goals.cleared };
    // Career, daily, weekly, and local courses are their own activity, whatever was open before them.
    const own = !this.challenge && !this.custom;
    const { festival, expedition } = this.joy;
    if (festival && own) {
      const dateKey = festival.id.slice(0, 10);
      const coins = next.currency;
      if (festivalRunClears(festival, run)) next = markFestivalClear(next, festival.id, dateKey);
      activity = {
        kind: 'festival',
        cleared: festivalRunClears(festival, run),
        coins: next.currency - coins,
        finishedAll: next.currency > coins && festivalComplete(next, dateKey),
      };
    }
    if (expedition && own) {
      const cleared = expeditionRunCounts(next, expedition, run);
      const coins = next.currency;
      if (cleared) next = completeExpeditionStage(next);
      activity = { kind: 'expedition', cleared, coins: next.currency - coins, finishedAll: cleared && next.joy.expedition.completed };
    }
    const proof = this.activityProof(finished);
    const contract = contractById(this.joy.contractId);
    if (contract && own) {
      const settledContract = settleContract(next, contract, proof);
      next = settledContract.save;
      activity = { kind: 'contract', cleared: settledContract.cleared, coins: settledContract.coins, finishedAll: settledContract.cleared, detail: `You had: ${contractProgress(contract, proof).label}. Needed: ${contract.instructions}` };
    }
    const mastery = masteryById(this.joy.masteryId);
    if (mastery && own) {
      const settledMastery = settleMastery(next, mastery, this.masteryProof(finished));
      next = settledMastery.save;
      activity = { kind: 'mastery', cleared: settledMastery.cleared, coins: 0, finishedAll: Boolean(settledMastery.paint), detail: `You had: ${masteryProgress(mastery, this.masteryProof(finished)).label}. Needed: ${mastery.blurb}` };
    }
    if (this.joy.lab && own) {
      const beforeCoins = next.currency;
      const labDistance = this.run?.distance ?? 0;
      const labCleared = finished || (this.mode === 'adventure' && labDistance + 1e-6 >= 320);
      next = settleLabRun(next, this.joy.lab, this.runVehicleId, labDistance, this.run?.elapsed ?? 0, finished);
      activity = { kind: 'lab', cleared: labCleared, coins: next.currency - beforeCoins, finishedAll: labCleared };
    }
    const discovery = routeDiscoveryCoins(this.routeChoice, Math.max(0, this.goals.cleared - this.goalsAtJunction));
    const adventureExplore = this.mode === 'adventure' && this.routeChoice === 'explore';
    if (discovery > 0 && (finished || adventureExplore)) next = { ...next, currency: next.currency + discovery };
    next = settleJoyRewards(next);
    return {
      save: next,
      result: { activity, newJoyRewards: next.joy.grantedRewards.filter((id) => !before.includes(id)) },
    };
  }

  private activityProof(finished: boolean): ContractProof {
    return {
      finished,
      fuelLeft: this.run?.fuel.fuel ?? 0,
      fuelCapacity: this.run?.fuel.capacity ?? 1,
      cleanLandings: this.run?.cleanLandings ?? 0,
      peakAir: Math.max(this.run?.peakAir ?? 0, this.run?.airborne ? this.run.airTimer : 0),
      coins: this.run?.coins ?? 0,
      distance: this.run?.distance ?? 0,
      elapsed: this.run?.elapsed ?? 0,
      hardLandings: this.run?.hardLandings ?? 0,
      cargo: this.run?.cargo ?? 100,
      vehicleId: this.runVehicleId,
      biome: this.biome,
      mode: this.mode,
      weather: this.weatherSeen,
      night: this.save.timeOfDay === 'night' || Boolean(contractById(this.joy.contractId)?.night),
    };
  }

  private masteryProof(finished: boolean): MasteryProof {
    return {
      finished,
      stuntChains: this.run?.stuntChains ?? 0,
      cleanLandings: this.run?.cleanLandings ?? 0,
      peakAir: Math.max(this.run?.peakAir ?? 0, this.run?.airborne ? this.run.airTimer : 0),
      fuelLeft: this.run?.fuel.fuel ?? 0,
      fuelCapacity: this.run?.fuel.capacity ?? 1,
      cargo: this.run?.cargo ?? 100,
      elapsed: this.run?.elapsed ?? 0,
      vehicleId: this.runVehicleId,
      biome: this.biome,
      mode: this.mode,
    };
  }

  chooseJunction(choice: RouteChoice): void {
    if (!this.junctionOpen || !this.run) return;
    this.routeChoice = choice;
    this.junctionOpen = false;
    this.goalsAtJunction = this.goals.cleared;
    const gift = routeFuelGift(choice);
    if (gift > 0) addFuel(this.run.fuel, gift);
    this.resume();
  }

  private tickAbility(): void {
    if (!this.run || !this.vehicle) return;
    const wasActive = this.ability.active;
    updateAbility(this.ability, {
      dt: PHYSICS_DT,
      distance: this.run.distance,
      speed: travelSpeed(this.vehicle),
      throttle: this.throttleApplied,
      activate: this.controls?.consumeAbility() ?? false,
      paused: false,
    });
    if (!wasActive && this.ability.active) this.audio.ability();
  }

  private tickRush(grounded: boolean, landedAirTime: number): void {
    if (!this.run || !this.vehicle) return;
    const wasReady = this.rush.ready;
    const wasActive = this.rush.active;
    updateRush(this.rush, {
      dt: PHYSICS_DT,
      distance: this.run.distance,
      speed: travelSpeed(this.vehicle),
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
    else if (!wasReady && this.rush.ready) this.audio.ready();
  }

  private publishHud(): void {
    if (!this.run || !this.vehicle) return;
    this.audio.setEnergy(this.race || this.rush.active || this.goals.active ? 1 : 0);
    const key = recordKey(this.biome, this.mode, this.runVehicleId, this.courseScope());
    const race = this.raceHud();
    const goal = goalHud(
      this.goals,
      this.encounters,
      readPose(this.vehicle).x,
      travelSpeed(this.vehicle),
      this.tuning.maxSpeed,
      this.mode !== 'race' && this.mode !== 'practice',
    );
    const hud: HudSnapshot = {
      speedKph: Math.abs(travelSpeed(this.vehicle)) * 3.6,
      fuel: this.run.fuel.fuel,
      fuelCapacity: this.run.fuel.capacity,
      distance: this.run.distance,
      coins: this.run.coins,
      currency: this.save.currency,
      airtime: this.run.airtime + (this.run.airborne ? this.run.airTimer : 0),
      flips: this.run.flips,
      cleanLandings: this.run.cleanLandings,
      fps: this.fps,
      bestDistance: this.save.records[key]?.bestDistance ?? 0,
      elapsed: this.race?.playerFinishTime ?? this.run.elapsed,
      stuntLabel: this.run.stuntLabel,
      stuntChains: this.run.stuntChains,
      ghostVisible: this.ghostVisible,
      ghostDelta: this.ghostDelta,
      cargo: this.run.cargo,
      cargoTracked: this.cargoTracked(),
      contractLabel: this.contractHud(),
      junctionOpen: this.junctionOpen,
      targetMet: this.targetLabel(),
      mode: this.mode,
      biome: this.biome,
      surface: this.surface,
      weather: this.weatherLabel,
      weatherEffect: this.routeChoice === 'risky' ? (this.weatherEffect ? `${this.weatherEffect} · Ridge line` : 'Ridge line · looser grip') : this.weatherEffect,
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
      eventWarning: this.goals.active || !goal || goal.phase !== 'ahead' ? '' : (this.encounters[this.goals.index]?.warning ?? ''),
      goal,
      gapAhead: race.gapAhead,
      gapBehind: race.gapBehind,
      momentLabel: this.momentLabel,
      personality: VEHICLE_PERSONALITY[this.runVehicleId],
      objective: this.objectiveLabel(),
      hint: this.hint,
      quality: this.liveQuality,
      finishDistance: this.race?.config.distance ?? this.run.finishDistance ?? 0,
      racePlace: race.place,
      raceField: race.field,
      raceRemaining: this.race ? Math.max(0, this.race.config.distance - this.run.distance) : 0,
      raceCountdown: this.race ? countdownLabel(this.race) : '',
      raceRevival: this.race?.playerRevival.active ? this.race.playerRevival.remaining : 0,
      racePhase: this.race?.phase ?? '',
      raceRacers: race.racers,
    };
    this.events.onHud(hud);
  }

  private raceHud(): { place: number; field: number; racers: RaceHudRacer[]; gapAhead: number | null; gapBehind: number | null } {
    if (!this.race || !this.run || !this.vehicle) return { place: 0, field: 0, racers: [], gapAhead: null, gapBehind: null };
    const ranked = rankRacers(this.currentStandings());
    const racers: RaceHudRacer[] = ranked.map((row) => ({
      id: row.id,
      name: row.name,
      mark: row.mark,
      progress: row.progress,
      remaining: Math.max(0, this.race!.config.distance - row.progress),
      finished: row.finished,
      reviving: row.isPlayer ? this.race!.playerRevival.active : Boolean(this.bots.find((bot) => bot.id === row.id)?.revival.active),
      rushing: row.isPlayer ? this.rush.active : Boolean(this.bots.find((bot) => bot.id === row.id)?.rush.active),
      isPlayer: row.isPlayer,
    }));
    const index = ranked.findIndex((row) => row.isPlayer);
    // A gap in seconds only means something while both racers are still moving.
    const pace = Math.max(6, Math.abs(travelSpeed(this.vehicle)));
    const gapTo = (row: RankedRacer | undefined) =>
      !row || row.finished || this.race!.playerFinished ? null : Math.abs(row.progress - this.run!.distance) / pace;
    return {
      place: Math.max(1, index + 1),
      field: ranked.length,
      racers,
      gapAhead: gapTo(ranked[index - 1]),
      gapBehind: gapTo(ranked[index + 1]),
    };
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
      speed: (this.vehicle ? travelSpeed(this.vehicle) : 0),
      slip: this.vehicle ? wheelspin(this.vehicle) : 0,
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
      peakAir: this.run?.peakAir ?? 0,
      airTimer: this.run?.airTimer ?? 0,
      cleanLandings: this.run?.cleanLandings ?? 0,
      jumps: this.jumps.map((jump) => Number(jump.x.toFixed(1))).join(','),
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
      speed: travelSpeed(this.vehicle),
      slip: wheelspin(this.vehicle),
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

  /** What is still missing for the challenge, updated while driving. */
  private challengeProgress(): string {
    if (!this.challenge || !this.run) return '';
    const { objective, target } = this.challenge;
    if (objective === 'finish' || objective === 'time') return '';
    const { complete } = evaluateChallenge(this.challenge, {
      finished: false,
      distance: this.run.distance,
      elapsed: this.run.elapsed,
      cleanLandings: this.run.cleanLandings,
      fuelLeft: this.run.fuel.fuel,
    });
    if (complete) return ' · done, keep going for a better medal';
    if (objective === 'distance') return ` · ${this.run.distance.toFixed(0)} of ${target} m`;
    if (objective === 'landings') return ` · ${this.run.cleanLandings} of ${target} clean landings`;
    return ` · keep ${target} fuel`;
  }

  private objectiveLabel(): string {
    if (this.mode === 'practice') return 'Practice · no rewards';
    if (this.mode === 'race' && this.race) {
      return `${this.race.config.difficulty} · ${this.race.config.distance.toFixed(0)} m`;
    }
    if (this.save.selectedWeeklyKey && this.challenge) return `Weekly · ${this.challenge.name}${this.challengeProgress()}`;
    if (this.save.selectedRotationDate && this.challenge) return `Daily · ${this.challenge.name}${this.challengeProgress()}`;
    if (this.challenge) return `${this.challenge.name}${this.challengeProgress()}`;
    if (this.joy.lab) return `Summit Lab · ${this.joy.lab.name}${labIsStandardPhysics(this.joy.lab) ? '' : ' · experimental'}`;
    if (this.joy.contractId) {
      const contract = contractById(this.joy.contractId);
      if (contract) return `${contract.title} · ${contractProgress(contract, this.activityProof(false)).label}`;
    }
    if (this.joy.masteryId) {
      const mastery = masteryById(this.joy.masteryId);
      if (mastery) return `${mastery.title} · ${masteryProgress(mastery, this.masteryProof(false)).label}`;
    }
    if (this.custom) return `Local · ${this.custom.name}`;
    if (this.run?.finishDistance != null) return `Finish ${this.run.finishDistance.toFixed(0)} m`;
    if (this.mode === 'adventure' && this.run) {
      const wanted = this.joy.festival?.goals;
      if (wanted) return `Goal hunt · ${Math.min(wanted, this.goals.cleared)} of ${wanted} goals`;
      if (this.joy.expedition) return `Goal hunt · ${Math.min(EXPEDITION_EXPLORE_GOALS, this.goals.cleared)} of ${EXPEDITION_EXPLORE_GOALS} goals`;
      const best = this.save.records[recordKey(this.biome, this.mode, this.runVehicleId)]?.bestDistance ?? 0;
      if (best > 50 && this.run.distance < best) return `${Math.ceil(best - this.run.distance)} m to your best`;
      return best > 50 ? 'New best distance' : 'Drive as far as you can';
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

  /** Career, daily, weekly, and local courses keep their own records, apart from the free-play course. */
  private courseScope(): number | null {
    return this.challenge || this.custom || this.joy.lab || this.joy.contractId || this.joy.masteryId || (this.mode !== 'adventure' && this.joy.courseSeed != null)
      ? this.seed
      : null;
  }

  private resolveCourse(save: SaveData): void {
    const lab = this.joy.lab;
    const contract = contractById(this.joy.contractId);
    const mastery = masteryById(this.joy.masteryId);
    this.custom = lab || contract || mastery ? null : save.customChallenges.find((item) => item.id === save.selectedCustomId) ?? null;
    this.challenge = this.custom || lab || contract || mastery ? null : challengeById(save.selectedChallenge);
    this.biome = lab?.biome ?? contract?.biome ?? mastery?.biome ?? this.custom?.biome ?? this.challenge?.biome ?? save.selectedBiome;
    this.mode = lab?.mode ?? contract?.mode ?? mastery?.mode ?? this.custom?.mode ?? this.challenge?.mode ?? save.selectedMode;
    this.seed = lab
      ? lab.seed
      : contract
        ? contract.seed
        : mastery
          ? mastery.seed
          : this.custom
            ? this.custom.seed
            : this.mode === 'adventure' && !this.challenge
              ? resolveAdventureSeed(this.biome, this.save.joy.lastAdventureSeed)
              : !this.challenge && this.joy.courseSeed != null
                ? this.joy.courseSeed
                : courseSeed(DEFAULT_SEED, this.biome, this.mode, this.challenge?.seed);
  }

  private contractHud(): string {
    const contract = contractById(this.joy.contractId);
    if (!contract || !this.run) return '';
    const progress = contractProgress(contract, this.activityProof(this.run.reason === 'finish'));
    return `${contract.title}: ${progress.label}`;
  }

  private resolveTuning(): VehicleTuning {
    const stockContract = Boolean(contractById(this.joy.contractId)?.stock);
    const upgrades = this.challenge?.id === 'intro-dunes' || stockContract ? DEFAULT_UPGRADES : this.save.upgrades;
    return applyUpgrades(VEHICLES[this.runVehicleId], upgrades, this.save.tuningPreset);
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
          speed: Math.abs(travelSpeed(this.vehicle)),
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

  private tickJunction(): void {
    if (!this.run || this.race || this.routeChoice || this.junctionOpen) return;
    if (!this.joy.junction) return;
    if (this.mode === 'race' || this.run.distance < JUNCTION_DISTANCE) return;
    this.junctionOpen = true;
    this.pause();
  }

  private tickNearMiss(x: number, y: number): void {
    if (!this.run || this.run.distance < 24) return;
    for (const obstacle of this.obstacles) {
      if (obstacle.kind === 'puddle' || obstacle.kind === 'ferry') continue;
      if (Math.abs(x - obstacle.x) < 1.35 && Math.abs(y - obstacle.y) < 1.7) {
        const miss = noteNearMiss(this.moments, this.run.distance);
        if (miss) this.showMoment(miss.label);
        return;
      }
    }
  }

  private ghostStorageKey(): string {
    const key = ghostKey(this.biome, this.mode, this.runVehicleId, this.seed);
    // The Lab id holds gravity, weather, hazards, and distance. A light-gravity ghost is no measure for a heavy run.
    return this.joy.lab ? `lab:${this.joy.lab.id}:${key}` : key;
  }

  private recordGhost(pose: VehiclePose): void {
    if (!this.run || this.mode === 'practice' || this.mode === 'adventure') return;
    recordGhostSample(this.ghostRecorder, PHYSICS_DT, this.ghostSample(pose));
  }

  private ghostSample(pose: VehiclePose): GhostSample {
    return { t: this.run?.elapsed ?? 0, x: pose.x, y: pose.y, pitch: pitchFromPose(pose) };
  }

  private storeGhost(save: SaveData): SaveData {
    if (!this.run || !this.currPose || this.ghostRecorder.samples.length < 4) return save;
    const key = this.ghostStorageKey();
    const samples = closeGhost(this.ghostRecorder, this.ghostSample(this.currPose));
    if (!ghostIsBetter(save.ghosts[key]?.samples, samples, this.run.finishDistance)) return save;
    const ghosts = trimGhosts({
      ...save.ghosts,
      [key]: makeGhost(
        {
          seed: this.seed,
          biome: this.biome,
          mode: this.mode,
          vehicleId: this.runVehicleId,
          tuning: save.tuningPreset,
        },
        samples,
      ),
    });
    return { ...save, ghosts };
  }

  private syncGhostVisual(): void {
    if (!this.view || !this.run) return;
    if (this.mode === 'adventure') {
      this.syncRivalPace();
      return;
    }
    if (this.mode === 'practice') {
      this.view.setGhost(false);
      return;
    }
    const key = this.ghostStorageKey();
    const ghost = this.save.ghosts[key];
    const compatible = isCompatibleGhost(ghost, {
      seed: this.seed,
      biome: this.biome,
      mode: this.mode,
      vehicleId: this.runVehicleId,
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
      this.ghostDelta = '';
      this.view.setGhost(false);
      return;
    }
    this.ghostVisible = true;
    const ghostTime = ghostTimeAtDistance(ghost.samples, this.run.distance);
    this.ghostDelta = ghostTime == null ? '' : formatSectorDelta(this.run.elapsed - ghostTime);
    this.view.syncGhost(sample.x, sample.y, sample.pitch, this.tuning.wheelCount);
  }

  /** The rival of a sprint goal waits at the first gate, then drives to the far one at the pace to beat. */
  private syncRivalPace(): void {
    if (!this.view || !this.currPose) return;
    const sprint = this.encounters[this.goals.index];
    if (sprint?.kind !== 'rival' || this.currPose.x < sprint.warnX) {
      this.view.setGhost(false);
      return;
    }
    const share = this.goals.active ? this.goals.time / rivalSprintTime(sprint, this.tuning.maxSpeed) : 0;
    const x = sprint.startX + (sprint.endX - sprint.startX) * Math.min(1, share);
    const slope = slopeAt(x, this.seed, 1.2, this.biome, this.mode);
    this.view.syncGhost(x, heightAt(x, this.seed, this.biome, this.mode) + 0.95, Math.atan(slope), this.tuning.wheelCount);
  }

  private resize = (): void => {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.view?.resize(width, height);
    this.follow?.resize(width / Math.max(1, height), screenLift(width, height));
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
      bot.view = new VehicleView(this.tuning, bot.paint, this.save.cosmetics.wheels, this.liveQuality, { lamps: this.headlightsOn() });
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
      const view = new VehicleView(this.tuning, roster.paint, this.save.cosmetics.wheels, this.liveQuality, { lamps: this.headlightsOn() });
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
        run: createRun(roster.id, this.seed, this.run?.fuel.capacity ?? this.tuning.fuelCapacity, this.biome, 'race', this.pendingRace.distance),
        rush: createRush(rushEnabledForMode('race')),
        rushReadyFor: 0,
        wantsRush: false,
        goals: createGoalTracker(),
        place: 0,
        collectedIds: new Set(),
        progress: 0,
        prevX: startX,
        finishTime: null,
        finished: false,
        dnf: false,
        revival: createRevivalState(),
        brain: createBotMemory(),
        touchdown: null,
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
    if (this.race.phase === 'countdown') {
      const shown = countdownLabel(this.race);
      tickCountdown(this.race, PHYSICS_DT);
      const label = countdownLabel(this.race);
      if (this.race.phase !== 'countdown') this.audio.countdown(true);
      else if (label !== shown || this.simTime === 0) this.audio.countdown(false);
    }

    const input = this.controls.snapshot();
    const playerLocked = this.race.phase === 'countdown' || this.race.playerRevival.active || this.race.playerFinished;
    const throttleTarget = playerLocked ? 0 : input.throttle;
    const brakeTarget = playerLocked ? 0 : input.brake;
    this.throttleApplied = damp(this.throttleApplied, throttleTarget, 15, PHYSICS_DT);
    this.brakeApplied = damp(this.brakeApplied, brakeTarget, 18, PHYSICS_DT);

    this.driveActor(this.vehicle, RACE_PLAYER_LANE_Z, this.throttleApplied, this.brakeApplied, this.race.playerRevival.active, this.run.fuel, this.rush);
    for (const bot of this.bots) {
      if (!bot.finished && !bot.revival.active && racingLive) {
        const pose = readPose(bot.vehicle);
        const profile = applyPersonality(BOT_PROFILES[this.race.config.difficulty], rosterPersonality(bot.id));
        const terrain = observeTerrain(pose.x, profile.lookAhead, (x) =>
          heightAt(x, this.seed, this.biome, this.mode),
        );
        const decision = decideBot(
          profile,
          {
            x: pose.x,
            speed: travelSpeed(bot.vehicle),
            pitch: pitchFromPose(pose),
            grounded: isGrounded(bot.vehicle),
            upY: upYFromPose(pose),
            fuelRatio: bot.run.fuel.fuel / Math.max(1, bot.run.fuel.capacity),
            slip: wheelspin(bot.vehicle),
            ...observeLanding(pose, bot.vehicle.body.linvel(), bot.vehicle.body.angvel().z, (x) => heightAt(x, this.seed, this.biome, this.mode)),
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
        bot.wantsRush = decideBotRush(rosterPersonality(bot.id), this.race.config.difficulty, bot.rushReadyFor, {
          grounded: isGrounded(bot.vehicle),
          ...terrain,
        });
      } else {
        bot.throttle = 0;
        bot.brake = 0;
        bot.wantsRush = false;
      }
      this.driveActor(bot.vehicle, bot.laneZ, bot.throttle, bot.brake, bot.revival.active, bot.run.fuel, bot.rush);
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
    const touchdown = settleTouchdown(this.vehicle);
    for (const bot of this.bots) bot.touchdown = settleTouchdown(bot.vehicle);
    constrainPlanar(this.vehicle, RACE_PLAYER_LANE_Z);
    clampVehicleSpeed(this.vehicle, rushSpeedCap(this.tuning.maxSpeed + 3.2, this.rush));
    reacquireWheelContact(this.vehicle, heightAt(readPose(this.vehicle).x, this.seed, this.biome, this.mode));
    for (const bot of this.bots) {
      constrainPlanar(bot.vehicle, bot.laneZ);
      clampVehicleSpeed(bot.vehicle, rushSpeedCap(this.tuning.maxSpeed + 3.2, bot.rush));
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
    this.kickDust(this.vehicle, pose, this.throttleApplied);
    for (const bot of this.bots) this.kickDust(bot.vehicle, bot.currPose, bot.throttle);

    if (racingLive && !this.race.playerRevival.active) {
      const nearby = collectNearby(this.pickups, pose.x, pose.y, this.run.collectedIds);
      if (nearby.coins || nearby.fuel) {
        applyPickupRewards(this.run, nearby.coins, nearby.fuel);
        this.audio.pickup(nearby.fuel ? 'fuel' : 'coin');
      }
    }

    const airBefore = this.run.airborne ? this.run.airTimer : 0;
    updateRaceRunProgress(
      this.run,
      pose.x,
      pitchFromPose(pose),
      upYFromPose(pose),
      travelSpeed(this.vehicle),
      grounded,
      racingLive ? this.throttleApplied : 0,
      PHYSICS_DT,
      this.tuning.fuelBurnRate,
      wheels,
      vy,
      racingLive,
      this.tuning.wheelCount === 2 ? 1 : 2,
      { flying: isFlying(this.vehicle) && !this.race.playerRevival.active, touchdown },
      wheelspin(this.vehicle),
    );
    if (racingLive) this.race.elapsed = this.run.elapsed;
    this.landedAir = grounded ? airBefore : 0;
    this.tickMoments(this.run.cleanLandings > this.lastCleanLandings);
    this.lastCleanLandings = this.run.cleanLandings;
    if (racingLive && !this.race.playerFinished && !this.race.playerRevival.active) {
      this.tickRush(grounded, airBefore);
      this.tickGoals();
    }

    this.updatePlayerRevival(pose);
    this.tryFinishPlayer(pose.x);

    for (const bot of this.bots) this.stepBotProgress(bot, racingLive);
    if (racingLive) this.tickPlaces();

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
            ? 'Finished.'
            : '';

    this.audio.engine(
      travelSpeed(this.vehicle),
      this.throttleApplied,
      racingLive,
      wheelspin(this.vehicle) * 8,
      this.brakeApplied,
      this.surface,
    );
  }

  /** Place changes charge Rush for whoever made the pass, rival or player. */
  private tickPlaces(): void {
    if (!this.race || !this.run || !this.vehicle) return;
    const ranked = rankRacers(this.currentStandings());
    const settled = this.run.distance > OVERTAKE_MIN_DISTANCE;
    for (let i = 0; i < ranked.length; i += 1) {
      const row = ranked[i]!;
      const place = i + 1;
      if (row.isPlayer) {
        const before = this.lastRacePlace;
        this.lastRacePlace = place;
        if (!settled || before <= 0 || place >= before || this.race.playerFinished) continue;
        awardRushOvertake(this.rush, this.run.distance, travelSpeed(this.vehicle));
        const moment = noteOvertake(this.moments, place, before, this.run.distance, ranked[i + 1]?.name ?? '');
        if (!moment) continue;
        this.showMoment(moment.label);
        this.audio.overtake();
        continue;
      }
      const bot = this.bots.find((item) => item.id === row.id);
      if (!bot) continue;
      if (settled && bot.place > 0 && place < bot.place && !bot.finished) {
        awardRushOvertake(bot.rush, bot.progress, travelSpeed(bot.vehicle));
      }
      bot.place = place;
    }
  }

  private driveActor(
    vehicle: VehicleHandles,
    laneZ: number,
    throttle: number,
    brake: number,
    frozen: boolean,
    fuel: FuelState,
    rush: RushState,
  ): void {
    const pose = readPose(vehicle);
    const surface = this.surfaceGrip(pose.x, vehicle === this.vehicle);
    if (vehicle === this.vehicle && this.surface !== surface.id) {
      this.surface = surface.id;
      this.view?.particles.setColor(SURFACES[this.surface].particle);
    }
    if (frozen) {
      vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      vehicle.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      applyDrive(vehicle, 0, 0, PHYSICS_DT, surface.grip, surface.rolling);
    } else {
      applyDrive(vehicle, throttle, brake, PHYSICS_DT, surface.grip, surface.rolling, {
        engine: rushEngineScale(rush),
        top: rushTopScale(rush),
        air: rushAirScale(rush),
        fuelled: fuel.fuel > 0,
      });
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
      clearAirState(this.run);
      noteRushRevival(this.rush, this.run.distance);
      const recovery = noteRecovery(this.moments, this.run.distance);
      if (recovery) this.showMoment(recovery.label);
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
      speed: travelSpeed(this.vehicle),
      grounded: isGrounded(this.vehicle),
      resting: isResting(this.vehicle),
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
      clearAirState(this.run);
      if (reason === 'crash' || reason === 'invalid') {
        this.recoverFallenRacer(this.vehicle, RACE_PLAYER_LANE_Z, this.run.distance, this.run.fuel, true);
      }
    }
  }

  private stepBotProgress(bot: BotActor, racingLive: boolean): void {
    if (!this.race || bot.finished || bot.dnf) return;
    const pose = bot.currPose;
    if (racingLive && !bot.revival.active) {
      const nearby = collectNearby(this.pickups, pose.x, pose.y, bot.collectedIds, false);
      if (nearby.fuel) addFuel(bot.run.fuel, nearby.fuel);
    }
    if (racingLive) this.stepBotRush(bot);
    bot.progress = updateTrackProgress(bot.progress, pose.x);
    const ready = tickRevival(bot.revival, PHYSICS_DT);
    if (ready) {
      this.respawnActor(bot.vehicle, bot.laneZ, bot.progress, bot.run.fuel);
      completeRevival(bot.revival);
      clearAirState(bot.run);
      noteRushRevival(bot.rush, bot.progress);
      bot.currPose = readPose(bot.vehicle);
      return;
    }
    if (bot.revival.active) {
      this.recoverFallenRacer(bot.vehicle, bot.laneZ, bot.progress, bot.run.fuel, false);
      bot.currPose = readPose(bot.vehicle);
      return;
    }
    if (racingLive) {
      const reason = detectRevivalReason({
        x: pose.x,
        y: pose.y,
        z: pose.z,
        upY: upYFromPose(pose),
        speed: travelSpeed(bot.vehicle),
        grounded: isGrounded(bot.vehicle),
        resting: isResting(bot.vehicle),
        throttle: bot.throttle,
        brake: bot.brake,
        fuelEmpty: bot.run.fuel.fuel <= 0,
        progress: bot.progress,
        dt: PHYSICS_DT,
        seed: this.seed,
        biome: this.biome,
        mode: this.mode,
        state: bot.revival,
      });
      if (reason) {
        beginRevival(bot.revival, reason);
        clearAirState(bot.run);
        if (reason === 'crash' || reason === 'invalid') {
          this.recoverFallenRacer(bot.vehicle, bot.laneZ, bot.progress, bot.run.fuel, false);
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

  /** Landings, goals, and the Rush meter of one rival, by the same functions the player uses. */
  private stepBotRush(bot: BotActor): void {
    const pose = bot.currPose;
    const { vehicle, run } = bot;
    const speed = travelSpeed(vehicle);
    const grounded = isGrounded(vehicle);
    const airBefore = run.airborne ? run.airTimer : 0;
    const vy = vehicle.body.linvel().y;
    noteAirVelocity(run, vy);
    updateRaceRunProgress(
      run,
      pose.x,
      pitchFromPose(pose),
      upYFromPose(pose),
      speed,
      grounded,
      bot.throttle,
      PHYSICS_DT,
      this.tuning.fuelBurnRate,
      groundedCount(vehicle),
      vy,
      true,
      this.tuning.wheelCount === 2 ? 1 : 2,
      { flying: isFlying(vehicle), touchdown: bot.touchdown },
      wheelspin(vehicle),
    );
    if (bot.revival.active) return;
    bot.rushReadyFor = bot.rush.ready ? bot.rushReadyFor + PHYSICS_DT : 0;
    updateRush(bot.rush, {
      dt: PHYSICS_DT,
      distance: run.distance,
      speed,
      grounded,
      throttle: bot.throttle,
      cleanLandings: run.cleanLandings,
      flips: run.flips,
      landedAirTime: airBefore,
      activate: bot.wantsRush,
      paused: false,
    });
    const outcome = stepGoals(bot.goals, this.encounters, {
      dt: PHYSICS_DT,
      x: pose.x,
      speed,
      maxSpeed: this.tuning.maxSpeed,
      throttle: bot.throttle,
      cleanLandings: run.cleanLandings,
      slip: wheelspin(vehicle),
    });
    if (outcome?.cleared) awardRushGoal(bot.rush, ENCOUNTER_RUSH);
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
    let x = safeRespawnX(progress, this.seed, this.biome, this.mode);
    // A jump is not part of the terrain samples, so a racer who fell on one comes back in front of it.
    const jump = this.jumps.find((item) => Math.abs(x - item.x) < item.hx + 2.2);
    if (jump) x = jump.x - jump.hx - 9;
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
      vehicleId: this.runVehicleId,
    });
    const previousBest = this.save.raceStats.bestTimes[key] ?? null;
    const beforeAchievements = new Set(this.save.achievements);
    const settled = settleRace(
      this.save,
      this.run.runId,
      award,
      { ...this.race.config, biome: this.biome, vehicleId: this.runVehicleId },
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
      goalBonus: 0,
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
      encounterKinds: this.passedKinds(),
      goals: this.goalSummary(),
      rushes: this.rush.activations,
    };
    const closest = closestRival(standings);
    if (closest?.gap != null && closest.gap <= CLOSE_FINISH_SECONDS) {
      noteCloseFinish(this.moments, closest.gap, this.run.distance, closest.row.name);
    }
    const withStories = recordRivalStories(settled, standings, Boolean(this.joy.rematch));
    const joy = this.settleJoyProgress(withStories, Boolean(player?.finished));
    // An activity brings its own race setup. The one the player picked for Bot Race stays theirs.
    this.save = this.joy.keepRaceConfig ? { ...joy.save, raceConfig: this.joy.keepRaceConfig } : joy.save;
    this.audio.finish(player?.place === 1);
    this.events.onRunEnd({
      ...result,
      ...joy.result,
      moments: finalMoments(this.moments),
      rivalNote: raceRivalLine(this.save, standings),
    });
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
    this.chunkContent.clear();
    this.activeChunks = '';
    this.view?.clearCourse();
  }

  private vehicleExtras(): { accessory: SaveData['cosmetics']['accessory']; headlights: boolean } {
    return { accessory: this.save.cosmetics.accessory, headlights: this.headlightsOn() };
  }

  private runTimeOfDay(): ReturnType<typeof resolveTimeOfDay> {
    if (contractById(this.joy.contractId)?.night) return 'night';
    return resolveTimeOfDay(this.save.timeOfDay, this.seed);
  }

  private cargoTracked(): boolean {
    const contract = contractById(this.joy.contractId);
    const mastery = masteryById(this.joy.masteryId);
    return Boolean(contract?.goal === 'cargo' || contract?.cargoNeed != null || mastery?.kind === 'cargo');
  }

  private headlightsOn(): boolean {
    const time = this.runTimeOfDay();
    const wanted = this.save.headlights || Boolean(contractById(this.joy.contractId)?.night);
    return atmosphereFor(this.biome, time, wanted).headlights;
  }

  private applyAtmosphere(): void {
    this.view?.setAtmosphere(this.runTimeOfDay());
  }
}

function rosterPersonality(id: string): 'aggressive' | 'consistent' | 'risk' {
  return BOT_ROSTER.find((item) => item.id === id)?.personality ?? 'consistent';
}

export function chunkLength(): number {
  return CHUNK_LENGTH;
}

export { surfaceAt };
