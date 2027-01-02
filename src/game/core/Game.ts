import type RAPIER from '@dimforge/rapier3d-compat';
import {
  CHUNK_LENGTH,
  DEFAULT_SEED,
  HUD_HZ,
  PHYSICS_DT,
  TRACK_HALF_WIDTH,
  MEDAL_COINS,
  ROTATION_REWARD,
  WEEKLY_REWARD,
  DEFAULT_UPGRADES,
  VEHICLES,
  VEHICLE_PERSONALITY,
  applyUpgrades,
  GRAVITY,
  paintFor,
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
import { createAudioEngine, ENGINE_VOICES, type AudioEngine } from '../audio/sfx';
import { collectNearby, pickupsForChunk, type Pickup } from '../gameplay/pickups';
import { noteRunBests, repeatPay, settleRun } from '../gameplay/economy';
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
import { BOT_PROFILES, BOT_RUSH_DELAY, type BotProfile, createBotMemory, decideBot, decideBotRush, observeLanding, observeTerrain, pacedProfile, racePace, type BotMemory } from '../race/bots';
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
import { betterMedal, isSteered, medalForTime, medalTimes, MODES } from '../modes/modes';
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
import { WorldView, type CourseMark } from '../rendering/worldView';
import { BIOMES, recordKey } from '../terrain/biomes';
import { activeChunkIndicesForSpan, chunksCoveringDistance, courseChunkSignature, isChunkCountBounded } from '../terrain/chunks';
import { buildSideRoad, onSideRoad, roadHeightAt, roadSlopeAt, SIDE_HALF_WIDTH, sideRoadShare, sideRoadZ, type SideRoad } from '../terrain/sideRoad';
import { buildChunkMesh } from '../terrain/mesh';
import { spawnObstacleBody, stepFerryBody } from '../physics/obstacleBody';
import { BANK_Z, WIDE_HALF, bouldersBetween, corridorAt, placeAcross, type Boulder } from '../terrain/corridor';
import { contactStep, createSteered, freeLine, steerStep, vergeAt, type Steered, type SteerPlace } from '../physics/steered';
import { DRAFT_ENGINE, DRAFT_TOP, type Entangled, type Hit } from '../physics/contact';
import { resetLateral, rollAngle, spinAngle } from '../physics/steering';
import { createLineMemory, lineStyle, steerRival, type LineMemory, type LineStyle } from '../race/lines';
import { hash2 } from '../terrain/rng';
import { crushable, ferryHeight, obstacleIsFair, obstacleSignature, type Obstacle } from '../terrain/obstacles';
import { advanceTutorial, createTutorialState, tutorialPrompt, type TutorialState } from '../progression/tutorial';
import { SURFACES, boundedGrip, surfaceAt, surfaceProfile } from '../terrain/surfaces';
import { weatherAt, type WeatherId } from '../terrain/weather';
import { contractById, contractProgress, contractRunCounts, settleContract, type ContractProof } from '../uncharted/contracts';
import { masteryById, masteryProgress, settleMastery, type MasteryProof } from '../uncharted/mastery';
import { GRAVITY_PRESETS, labIsStandardPhysics, labRecordKey, settleLabRun } from '../uncharted/lab';
import {
  buildRoute, CACHE_SPEED, coinArc, FORK_NOTICE, forkAt, JUNCTION_DISTANCE, onRoute, openCaches, ROUTE_COLORS, ROUTE_PREVIEWS, ROUTE_ROADS, FORK_LENGTH, junctionRoad, RIDGE_HELD, ROUTE_RISKY_GRIP, routePay, routePreview,
  type ActiveRoute,
} from '../uncharted/routes';
import { bossById, createDuel, duelHud, gatesWon, GATE_RUSH, settleBoss, stepDuel, type BossDef, type DuelState } from '../specials/bosses';
import { createElimination, CUT_WARNING, eliminationHud, eliminationPlace, settleElimination, stepElimination, type EliminationRacer, type EliminationState } from '../specials/elimination';
import {
  botWantsPower, createPowers, MAGNET_REACH, multiplierBonus, pickPower, POWER_UPS, powerActive, powerDrive, powersOnWreck, powerUpsForChunk, RACE_POWER_UPS, SHIELD_ROLL, SOLO_POWER_UPS, SPARE_COINS,
  stepPowers, timeScale, usePower, type PowerState, type PowerUpKind,
} from '../specials/powerups';
import { createSolo, followPedal, type SoloRules } from '../specials/solo';
import type { SpecialHud, SpecialResult, SpecialRun } from '../specials/types';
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
import { themeById, themeFor, type RidgeTheme } from '../joy/themes';
import { clipAt, clipSeconds, createTrack, offerClip, recordTrack, type Replay } from '../legends/replay';
import { addPostcard, bestMoment, makePostcard, postcardScore } from '../legends/postcards';
import { conditionCoins, HARD_LANDING_WEAR, packFuel, packSpeed, scoutCoins, settleStage } from '../legends/expedition';
import { planHoldsRush, planProfile, rivalryOf, settleRivalries } from '../legends/rivalry';
import { findSecret, secretOn, type PlacedSecret } from '../legends/secrets';
import { THEMES_REMEMBERED, withLegends, type ExpeditionPack, type RivalPlan } from '../legends/state';
import { carries, FALCON_SPEED } from '../legends/workshop';
import { createHaptics } from '../input/haptics';
import { coachReport, createCoachLog, logCoach } from '../uncharted/coach';
import { ENCOUNTER_RUSH, createGoalTracker, chaseFront, goalHud, goalPace, rivalSprintTime, stepGoals, type GoalTracker } from '../joy/goals';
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
import { CLOSE_FINISH_SECONDS, closestRival, raceRivalLine, recordRivalStories, rivalTalk, type TalkCue } from '../joy/rivals';
import { settleJoyRewards } from '../joy/rewards';
import { festivalComplete, festivalRunClears, markFestivalClear, recordFestivalScore, type FestivalActivity } from '../joy/festival';
import { localDateKey } from '../progression/rotation';
import { EXPEDITION_EXPLORE_GOALS, EXPEDITION_STAGES, completeExpeditionStage, expeditionRunCounts, type ExpeditionRun } from '../joy/expedition';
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
import { careerGold, careerStartRush, careerTimed, challengeById, evaluateChallenge } from '../progression/career';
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

/** Seconds after a revival in which nobody can touch a racer. */
const CONTACT_GUARD = 1.4;
/** Share of the half width from which a place on the road counts as an answer at a fork. */
const FORK_SIDE = 0.45;
const ON_ROAD = { grip: 1, rolling: 1 };
const NO_STONES: readonly Boulder[] = [];

interface BotActor {
  id: string;
  name: string;
  mark: string;
  paint: PaintId;
  /** Its place across the road and everything steering needs. */
  steered: Steered;
  line: LineMemory;
  style: LineStyle;
  profile: BotProfile;
  personality: 'aggressive' | 'consistent' | 'risk';
  plan: RivalPlan;
  rushDelay: number;
  powers: PowerState;
  /** Cut from an elimination race. Its vehicle is off the road. */
  out: boolean;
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
  /** A mode with rules of its own. */
  special?: SpecialRun | null;
  /** Practice with ramps, because two lessons need a jump and the plain practice road has none worth the name. */
  academy?: boolean;
  /** One against one with this rival. */
  duel?: string | null;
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
  /** Collider lines and wheel marks. `?debug=1&clean=1` keeps the live run state and leaves the picture alone. */
  private readonly showLines: boolean;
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
  private talkAfter = 0;
  private talkTurn = 0;
  private finalCalled = false;
  private crushed = new Set<string>();
  private lastRacePlace = 0;
  private jumps: Obstacle[] = [];
  private goals: GoalTracker = createGoalTracker();
  private joy: JoyContext = {};
  private route: ActiveRoute | null = null;
  /** Hard landings at the start of the ridge line that is being driven, or null outside one. */
  private ridgeFrom: number | null = null;
  /** The one junction of an expedition stage has been answered. */
  private routePicked = false;
  private forkIndex = 0;
  private nextRoads: { index: number; roads: SideRoad[] } | null = null;
  /** The two side roads of the last fork stay in view while the player drives past or along them. */
  private passedRoads: SideRoad[] = [];
  private chaseX: number | null = null;
  /** State an expedition vehicle brought from the last stage. */
  private pack: ExpeditionPack | null = null;
  private secrets: PlacedSecret[] = [];
  private secretsFound: string[] = [];
  private coach = createCoachLog();
  private haptics = createHaptics();
  /** Number of the last roadside post that went by. */
  private postIndex = 0;
  private coachHard = 0;
  /** Chunks whose ground still has the height of the trail after the vehicle left it. */
  private staleChunks: number[] = [];
  /** Best run on this course before the one that is being settled. */
  private coachPrevious: GhostSample[] | null = null;
  private track = createTrack();
  private replay: Replay | null = null;
  /** Theme of a free ridge, or null where the course has a job of its own. */
  private theme: RidgeTheme | null = null;
  private forkOpen = false;
  /** Rules of a solo mode such as Cargo Delivery, or null for the standard modes. */
  private solo: SoloRules | null = null;
  private soloRevival: RevivalState = createRevivalState();
  private powers: PowerState = createPowers(false);
  private boss: BossDef | null = null;
  private duel: DuelState | null = null;
  private elimination: EliminationState | null = null;
  /** Ramps that belong to the course. A risky route adds its own to them for a while. */
  private courseJumps: Obstacle[] = [];
  private junctionOpen = false;
  private weatherForce: WeatherId | null = null;
  private ghostDelta = '';
  private weatherSeen = 'Clear';
  private courseOk = true;
  private finishMoment = false;
  private race: RaceSession | null = null;
  private bots: BotActor[] = [];
  /** A run on the wide road with a steering wheel. Classic Hill Climb keeps the one line of the original game. */
  private steered = false;
  private wheel: Steered | null = null;
  private stones: Boulder[] = [];
  private lineJumps: { startX: number; z: number; hz: number }[] = [];
  private tangled: Entangled = new Map();
  private readonly solved: Steered[] = [];
  private placeHere: SteerPlace | null = null;
  private thrown = new Set<string>();
  private contacts = 0;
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
    this.showLines = this.showDebug && !new URLSearchParams(window.location.search).has('clean');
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
    this.view.setCalm(this.save.settings.reducedMotion);
    this.haptics.setEnabled(this.save.settings.vibration);
    this.vehicleView = new VehicleView(this.tuning, this.save.cosmetics.paint, this.save.cosmetics.wheels, this.liveQuality, this.vehicleExtras());
    this.vehicleView.setDebug(this.showLines);
    this.view.setDebug(this.showLines);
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
    this.view?.setCalm(save.settings.reducedMotion);
    this.haptics.setEnabled(save.settings.vibration);
    this.controls?.setLayout(save.settings.controlLayout);
  }

  /** What the next run was started for. Every start sets it, so an old activity can never claim a later run. */
  setJoyContext(context: JoyContext): void {
    this.joy = context;
  }

  setTouch(throttle: boolean, brake: boolean): void {
    this.controls?.setTouch(throttle, brake);
  }

  setTouchSteer(steer: number): void {
    this.controls?.setTouchSteer(steer);
  }

  setTouchRush(held: boolean): void {
    this.controls?.setTouchRush(held);
  }

  setTouchAbility(held: boolean): void {
    this.controls?.setTouchAbility(held);
  }

  setTouchItem(held: boolean): void {
    this.controls?.setTouchItem(held);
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
    delete (window as Window & { __SR_ITEM?: unknown }).__SR_ITEM;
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
      this.solo = null;
    } else {
      this.solo = this.joy.special ? createSolo(this.save, this.joy.special) : null;
      this.resolveCourse(this.save);
    }
    const solo = this.solo;
    this.boss = this.pendingRace && this.joy.special?.kind === 'boss' ? bossById(this.joy.special.id) : null;
    this.duel = this.boss ? createDuel(this.pendingRace!.distance) : null;
    this.elimination = this.pendingRace && this.joy.special?.kind === 'elimination' ? createElimination() : null;
    this.runVehicleId = this.save.selectedVehicle;
    this.tuning = this.resolveTuning();
    if (this.vehicleView) {
      this.view.scene.remove(this.vehicleView.group);
      this.vehicleView.dispose();
    }
    this.vehicleView = new VehicleView(this.tuning, paintFor(this.save, this.runVehicleId), this.save.cosmetics.wheels, this.liveQuality, this.vehicleExtras());
    this.vehicleView.setDebug(this.showLines);
    this.view.setDebug(this.showLines);
    this.view.scene.add(this.vehicleView.group);
    this.view.setBiome(this.biome);
    this.view.setMode(this.mode);
    this.steered = isSteered(this.mode, { career: this.challenge != null, custom: this.custom != null, academy: Boolean(this.joy.academy), special: this.solo?.kind });
    this.view.setWide(this.steered);
    this.controls?.setSteered(this.steered);
    this.applyAtmosphere();
    this.audio.setBiome(this.biome);
    this.audio.setVoice(ENGINE_VOICES[this.tuning.archetype]);
    this.throttleApplied = 0;
    this.brakeApplied = 0;

    const startX = 6;
    const startY = this.ground(startX) + 1.35 + (this.tuning.archetype === 'monster' ? 0.2 : this.tuning.wheelCount === 2 ? 0.18 : 0);
    const racing = this.mode === 'race' && this.pendingRace;
    const playerLane = racing ? RACE_PLAYER_LANE_Z : 0;
    this.stones = [];
    this.lineJumps = [];
    this.tangled.clear();
    this.thrown.clear();
    this.contacts = 0;
    this.vehicle = spawnVehicle(this.rapier, this.world, this.tuning, startX, startY, playerLane, Boolean(racing));
    constrainPlanar(this.vehicle, playerLane);
    this.wheel = this.steered ? createSteered('player', this.vehicle, this.tuning, playerLane) : null;
    const lab = this.joy.lab;
    const finish = racing
      ? this.pendingRace!.distance
      : solo
        ? solo.finish
        : lab && lab.distance > 0
        ? lab.distance
        : (this.challenge?.finishDistance ?? MODES[this.mode].finishDistance);
    this.route = null;
    this.ridgeFrom = null;
    this.routePicked = false;
    this.forkIndex = 0;
    this.nextRoads = null;
    this.passedRoads = [];
    this.forkOpen = false;
    this.junctionOpen = false;
    this.soloRevival = createRevivalState();
    const items = Boolean(solo?.powerUps || lab?.powerUps || this.elimination);
    this.powers = createPowers(items);
    this.ghostDelta = '';
    this.weatherSeen = 'Clear';
    const contractWeather = contractById(this.joy.contractId)?.forceWeather ?? null;
    this.weatherForce = this.boss?.rule.weather ?? (lab && lab.weather !== 'seeded' ? lab.weather : contractWeather);
    if (this.world) {
      const gravity = solo?.gravity ?? this.boss?.rule.gravity ?? (lab ? GRAVITY_PRESETS[lab.gravity].value : GRAVITY);
      this.world.gravity = { x: 0, y: gravity, z: 0 };
    }
    const fuelCapacity = racing ? raceFuelCapacity(this.tuning.fuelCapacity, this.pendingRace!.distance) : this.tuning.fuelCapacity * (solo?.fuel ?? 1);
    this.run = createRun(crypto.randomUUID(), this.seed, fuelCapacity, this.biome, this.mode, finish);
    const startContract = contractById(this.joy.contractId);
    if (startContract?.startFuelRatio) {
      this.run.fuel.fuel = Math.max(8, this.run.fuel.capacity * startContract.startFuelRatio);
    }
    this.pack = this.joy.expedition ? this.save.legends.pack : null;
    if (this.pack && !racing) this.run.fuel.fuel = this.run.fuel.capacity * packFuel(this.pack);
    this.rush = createRush(rushEnabledForMode(this.mode), this.boss?.rule.startRush ?? careerStartRush(this.challenge));
    this.ability = createAbility(this.runVehicleId, abilityEnabledForMode(this.mode));
    const ramps = Boolean(this.joy.contractId || this.joy.masteryId || this.joy.academy || lab);
    const free = this.mode === 'adventure' && !solo && !ramps && !this.challenge && !this.custom;
    this.theme = free ? (this.joy.festival?.theme ? themeById(this.joy.festival.theme) : themeFor(this.seed, this.biome)) : null;
    this.chaseX = null;
    this.encounters = solo
      ? []
      : encountersForCourse(this.seed, this.biome, this.mode, {
          distance: finish,
          fixedCourse: Boolean(this.challenge || this.custom || lab),
          allowJumps: ramps,
          strict: Boolean(this.boss),
          theme: this.theme ?? undefined,
        });
    this.courseJumps = solo ? solo.ramps : jumpsFromEncounters(this.encounters, this.seed, this.mode, ramps);
    if (this.steered) this.courseJumps = this.courseJumps.map((jump) => placeAcross(jump, this.seed, this.biome));
    this.jumps = this.courseJumps;
    this.goals = createGoalTracker();
    this.courseEvents = lab && !lab.hazards ? [] : hazardEventsFromEncounters(this.encounters);
    this.moments = createMomentTracker();
    this.talkAfter = 0;
    this.talkTurn = this.seed % 7;
    this.finalCalled = false;
    this.crushed.clear();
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
    this.secretsFound = [];
    this.coach = createCoachLog();
    this.coachHard = 0;
    this.staleChunks = [];
    this.track = createTrack();
    this.replay = null;
    this.simTime = 0;
    this.tutorial = createTutorialState();
    this.ghostVisible = false;
    this.hint = this.tutorialHint(0, 0);
    this.syncChunks(startX);
    if (this.showDebug) {
      (window as Window & { __SR_DROP?: () => void; __SR_RUSH?: () => void }).__SR_DROP = () => {
        if (!this.vehicle) return;
        const pose = readPose(this.vehicle);
        const y = this.ground(pose.x) - 3.2;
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
      (window as Window & { __SR_ITEM?: (kind: PowerUpKind) => void }).__SR_ITEM = (kind) => {
        if (this.powers.enabled) this.powers.held = kind;
      };
    }
    this.view.setEvents(this.courseEvents, this.seed, this.biome, this.mode);
    this.view.setGoals(this.encounters, this.seed, this.biome, this.mode);
    this.view.setFinish(finish, this.seed, this.biome, this.mode, racing ? 4.15 : 1.6);
    this.markCourse();
    this.vehicleView.setCargo(solo?.marks().crates ?? null);
    this.prevPose = readPose(this.vehicle);
    this.currPose = this.prevPose;
    this.prevWheels = readWheelVisuals(this.vehicle);
    this.currWheels = this.prevWheels;
    this.follow.setRaceView(Boolean(racing));
    this.follow.setChase(this.steered);
    this.aimCamera(startX);
    this.follow.snap(startX, startY, this.ground(startX));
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
    if (this.theme && this.theme.id !== 'open') {
      this.momentLabel = `${this.theme.name}. ${this.theme.blurb}`;
      this.momentUntil = 4.5;
    }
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

    const { steps, alpha, frameDt } = consumeTimestep(this.timestep, now, timeScale(this.powers));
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

    const replayed = this.stepReplay(frameDt);
    const pose = replayed ?? (this.currPose && this.prevPose ? interpolatePose(this.prevPose, this.currPose, alpha) : this.currPose);
    const wheels =
      this.currWheels && this.prevWheels ? interpolateWheels(this.prevWheels, this.currWheels, alpha) : this.currWheels ?? undefined;
    const playerLean = this.tuning.wheelCount === 2 ? Math.max(-0.16, Math.min(0.16, (this.throttleApplied - this.brakeApplied) * 0.12)) : 0;
    const off = pose ? this.laneAt(pose.x) : 0;
    const lane = this.wheel && pose ? pose.z + off : off;
    const own = this.wheel && !replayed ? this.wheel.racer.lateral : null;
    const turn = (pose ? -Math.atan2(this.laneAt(pose.x + 1.5) - this.laneAt(pose.x - 1.5), 3) : 0) - (own ? own.heading + spinAngle(own) : 0);
    const bike = this.tuning.wheelCount === 2;
    if (pose && this.vehicleView) {
      this.vehicleView.sync(off ? { ...pose, z: pose.z + off } : pose, this.vehicle, wheels, playerLean, turn, own ? rollAngle(own, bike) : 0);
    }
    for (const bot of this.bots) {
      const botPose = interpolatePose(bot.prevPose, bot.currPose, alpha);
      const botWheels = interpolateWheels(bot.prevWheels, bot.currWheels, alpha);
      const botLean = this.tuning.wheelCount === 2 ? Math.max(-0.16, Math.min(0.16, (bot.throttle - bot.brake) * 0.12)) : 0;
      const side = bot.steered.racer.lateral;
      bot.view.sync(botPose, bot.vehicle, botWheels, botLean, -side.heading - spinAngle(side), rollAngle(side, bike));
    }
    const camPose = pose ?? readPose(this.vehicle);
    const vx = this.replay ? this.tuning.maxSpeed * 0.6 : this.vehicle.body.linvel().x;
    const aheadY = this.ground(camPose.x + this.follow.lookAheadFor(vx));
    // The chase view stands on the hill behind, so that hill counts as its floor too.
    const floorY = this.steered ? Math.max(this.ground(camPose.x), this.ground(Math.max(0, camPose.x - this.follow.behind)) - 0.6) : this.ground(camPose.x);
    this.follow.setLane(lane);
    if (this.steered) this.aimCamera(camPose.x);
    if (this.photoMode) this.follow.applyPhoto(camPose.x, camPose.y, this.photoYaw, this.photoPitch, this.photoZoom);
    else this.follow.update(camPose.x, camPose.y, vx, Math.max(frameDt, PHYSICS_DT), aheadY, floorY, vx / this.tuning.maxSpeed);
    this.view.followSun(camPose.x, Math.max(camPose.y, floorY), lane);
    this.view.syncPickups(this.pickups, now / 1000);
    this.view.syncObstacles(this.obstacles);
    this.view.syncMarker(pose && this.bots.length > 0 ? { x: pose.x, y: pose.y, z: lane } : null, this.simTime);
    this.view.syncStones(this.stones, this.seed, this.biome, this.mode);
    this.view.syncFront(this.chaseX, this.seed, this.biome, this.mode, this.simTime);
    this.syncGhostVisual();
    this.view.particles.update(Math.max(frameDt, PHYSICS_DT));
    this.view.refreshExtras();
    this.view.speedLines.update(camPose.x, Math.max(floorY, camPose.y - 3), vx, vx / this.tuning.maxSpeed, Math.max(frameDt, PHYSICS_DT), !this.photoMode && !this.save.settings.reducedMotion);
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
    const routeGrip = player && this.routeAt(x) === 'risky' ? ROUTE_RISKY_GRIP : 1;
    const grip = boundedGrip(profile.grip * BIOMES[this.biome].grip * weather.gripMul) * eventGripScale(this.courseEvents, x) * routeGrip;
    return { grip, rolling: profile.rolling * weather.rollingMul, id: profile.id };
  }

  private stepPhysics(): void {
    if (!this.world || !this.vehicle || !this.run || !this.rapier || !this.controls) return;
    if (this.race) {
      this.stepRacePhysics();
      return;
    }
    if (tickRevival(this.soloRevival, PHYSICS_DT)) this.reviveSolo(false);
    const reviving = this.soloRevival.active;
    const input = this.controls.snapshot();
    this.throttleApplied = followPedal(this.throttleApplied, reviving ? 0 : input.throttle, 15, PHYSICS_DT, this.solo?.pedal);
    this.brakeApplied = followPedal(this.brakeApplied, reviving ? 0 : input.brake, 18, PHYSICS_DT);
    if (reviving) {
      this.vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      this.vehicle.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
    stepPowers(this.powers, PHYSICS_DT);
    if (!reviving) this.tickItem();
    const boost = powerDrive(this.powers);
    const load = this.solo?.drive ?? (this.pack ? { top: packSpeed(this.pack), engine: 1, air: 1 } : undefined);
    const poseNow = readPose(this.vehicle);
    const surface = this.surfaceGrip(poseNow.x, true);
    if (this.surface !== surface.id) {
      this.surface = surface.id;
      this.view?.particles.setColor(SURFACES[this.surface].particle);
    }
    const abilityMods = abilityDriveMods(this.ability, this.groundSlope(poseNow.x, 0.5), isGrounded(this.vehicle));
    const wheel = this.wheel;
    const verge = wheel ? vergeAt(wheel, this.place()) : ON_ROAD;
    const grip = surface.grip * verge.grip;
    const side = wheel?.racer.lateral;
    applyDrive(this.vehicle, side && side.spin > 0 ? 0 : this.throttleApplied, this.brakeApplied, PHYSICS_DT, grip * (1 - (side?.slide ?? 0) * 0.3), surface.rolling * verge.rolling, {
      engine: rushEngineScale(this.rush) * abilityMods.engine * boost.engine * (load?.engine ?? 1),
      top: rushTopScale(this.rush) * boost.top * (load?.top ?? 1),
      air: rushAirScale(this.rush) * abilityMods.air * (load?.air ?? 1),
      grip: abilityMods.grip,
      wheelie: abilityMods.wheelie,
      fuelled: this.run.fuel.fuel > 0,
    });
    if (wheel && !reviving) this.steerPlayer(wheel, this.steerWanted(input.steer), grip * (abilityMods.grip ?? 1));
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
    if (wheel) {
      this.solved[0] = wheel;
      this.noteHits(contactStep(this.solved, { place: this.place(), stones: reviving ? NO_STONES : this.stones, jumps: this.jumps, collide: false }, this.tangled, PHYSICS_DT));
    } else constrainPlanar(this.vehicle);
    clampVehicleSpeed(this.vehicle, rushSpeedCap(this.tuning.maxSpeed * (abilityMods.speed ?? 1) * boost.top * (load?.top ?? 1) + 3.2, this.rush));
    reacquireWheelContact(this.vehicle, this.ground(readPose(this.vehicle).x));
    const settledPose = readPose(this.vehicle);
    const nearGround = settledPose.y - this.ground(settledPose.x) < 1.15;
    const recovering =
      !reviving &&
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
      this.landingFeel(pose, impact, touchdown?.perfect ?? false);
    }
    if (!grounded) this.lastLandVy = vy;
    this.kickDust(this.vehicle, pose, this.throttleApplied);
    this.wasGrounded = grounded;
    noteAirVelocity(this.run, vy);

    const reach = powerActive(this.powers, 'magnet') ? MAGNET_REACH : undefined;
    const nearby = reviving ? NOTHING_NEAR : collectNearby(this.pickups, pose.x, pose.y, this.run.collectedIds, true, reach, this.wheel ? pose.z + this.laneAt(pose.x) : null);
    if (nearby.coins || nearby.fuel) {
      applyPickupRewards(this.run, nearby.coins * routePay(this.routeAt(pose.x)).coins + multiplierBonus(this.powers, nearby.coins), nearby.fuel);
      this.audio.pickup(nearby.fuel ? 'fuel' : 'coin');
    }
    if (nearby.item) this.takeItem(nearby.item);
    this.refreshGround();
    this.tickForks(pose.x, travelSpeed(this.vehicle));
    this.tickSecrets(pose.x, pose.y);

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
      this.solo?.burnsFuel === false ? 0 : this.tuning.fuelBurnRate,
      wheels,
      vy,
      this.tuning.wheelCount === 2 ? 1 : 2,
      { flying: isFlying(this.vehicle) && !reviving, touchdown },
      wheelspin(this.vehicle),
    );
    const wrecked = this.catchWreck();
    if (this.run.ended && (this.run.reason === 'rollover' || this.run.reason === 'crash')) this.wreckFeel(pose, true);
    this.crush(this.vehicle, pose, true);
    if (this.solo) this.stepSolo(pose, grounded, touchdown, wrecked);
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
    logCoach(this.coach, {
      dt: PHYSICS_DT, distance: pose.x - 6, throttle: this.throttleApplied, brake: this.brakeApplied, grounded,
      slip: wheelspin(this.vehicle), hard: this.run.hardLandings > this.coachHard, climbing: false,
    });
    this.coachHard = this.run.hardLandings;
    this.trackPose(pose);
    this.hint = this.solo ? '' : this.tutorialHint(
      this.run.distance,
      this.run.fuel.fuel / this.run.fuel.capacity,
      input,
      grounded,
      pitchFromPose(pose),
      Boolean(nearby.coins || nearby.fuel),
    );
    // Modes with their own rules have their own panel for what matters in them.
    if (!this.hint && !this.forkOpen && !this.solo) {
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
      isGrounded(this.vehicle),
    );
    if (this.currPose) this.passPosts(this.currPose.x, travelSpeed(this.vehicle));

    if (import.meta.env.DEV || this.showDebug) {
      (window as Window & { __SR?: unknown }).__SR = this.debugPayload(pose, grounded, input.throttle);
    }
  }

  /** Keeps the last seconds of the run, so the best moment can be shown again. */
  private trackPose(pose: VehiclePose): void {
    if (!this.run) return;
    recordTrack(this.track, PHYSICS_DT, { x: pose.x, y: pose.y, qz: pose.qz, qw: pose.qw, ground: this.ground(pose.x), lane: this.laneAt(pose.x) + pose.z });
    const best = bestMoment(finalMoments(this.moments));
    if (best) offerClip(this.track, best, postcardScore(best), this.route, this.run.ended);
  }

  /** Shows the best moment of the finished run in the world it happened in. Returns false when there is nothing to show. */
  playReplay(): boolean {
    const clip = this.track.clip;
    if (!clip || !this.settled || !this.view || clip.points.length < 8) return false;
    this.route = clip.route;
    this.chunkContent.clear();
    this.activeChunks = '';
    this.syncChunks(clip.points[0]!.x);
    this.markCourse();
    this.replay = { clip, time: 0 };
    this.follow?.setLane(clip.points[0]!.lane);
    this.follow?.snap(clip.points[0]!.x, clip.points[0]!.y, clip.points[0]!.ground);
    return true;
  }

  stopReplay(): void {
    this.replay = null;
  }

  private stepReplay(dt: number): VehiclePose | null {
    if (!this.replay || !this.view) return null;
    const { clip } = this.replay;
    // Slower around the moment itself.
    const near = Math.abs(this.replay.time - clip.peak) < 0.7;
    this.replay.time += dt * (near && !this.save.settings.reducedMotion ? 0.45 : 0.9);
    if (this.replay.time > clipSeconds(clip) + 0.4) {
      this.replay.time = 0;
      const first = clip.points[0]!;
      this.follow?.setLane(first.lane);
      this.follow?.snap(first.x, first.y, first.ground);
    }
    const at = clipAt(clip, this.replay.time);
    this.syncChunks(at.x);
    return { x: at.x, y: at.y, z: 0, qx: 0, qy: 0, qz: at.qz, qw: at.qw };
  }

  /** A landing looks and sounds like what it was: a hard one throws up dirt, a perfect one rings. */
  private landingFeel(pose: VehiclePose, impact: number, perfect: boolean): void {
    this.audio.land(impact);
    this.follow?.addLanding(impact);
    if (impact > 2.5) this.haptics.pulse(Math.min(1, impact / 11), 90);
    const dust = Math.round(Math.min(18, 3 + impact * 1.5) * (this.liveQuality === 'low' ? 0.5 : 1));
    this.puff(pose.x, pose.y - 0.3, dust, 1.2 + impact * 0.22, pose.z);
    // The counter moves later in this step, so this landing is the next in the row.
    if (perfect) this.audio.perfect((this.run?.perfectStreak ?? 0) + 1);
  }

  private wreckFeel(pose: VehiclePose, own: boolean): void {
    this.puff(pose.x, pose.y, this.liveQuality === 'low' ? 8 : 20, 4.5, pose.z);
    if (!own) return;
    this.audio.crash();
    this.follow?.addLanding(12);
    this.haptics.pulse(1, 260);
  }

  /** The Monster Truck flattens what other vehicles climb over. */
  private crush(vehicle: VehicleHandles, pose: VehiclePose, own: boolean): void {
    if (this.tuning.archetype !== 'monster' || !this.world || !isGrounded(vehicle)) return;
    const hit = this.obstacles.find((item) => !this.crushed.has(item.id) && (!this.steered || Math.abs(item.z - pose.z) < item.hz + 0.8) && crushable(item, pose.x, travelSpeed(vehicle)));
    if (!hit) return;
    this.crushed.add(hit.id);
    const entry = this.obstacleBodies.get(hit.id);
    if (entry) this.world.removeRigidBody(entry.body);
    this.obstacleBodies.delete(hit.id);
    this.obstacles = this.obstacles.filter((item) => item !== hit);
    this.puff(hit.x, hit.y + 0.2, this.liveQuality === 'low' ? 6 : 14, 3.4, pose.z);
    if (!own) return;
    this.audio.crunch();
    this.showMoment(hit.kind === 'log' ? 'Crunch! Log flattened' : 'Crunch! Rock to gravel');
  }

  /** Rivals talk during the race, one at a time and never over other news. Bosses have lines of their own. */
  private rivalSays(bot: BotActor | undefined, cue: TalkCue): void {
    if (!bot || this.boss || this.simTime < this.talkAfter || this.momentLabel) return;
    const line = rivalTalk(bot.id, bot.name, cue, this.talkTurn);
    if (!line) return;
    this.talkTurn += 1;
    this.talkAfter = this.simTime + RIVAL_TALK_GAP;
    this.showMoment(line);
  }

  /** The rival closest to the player on the road. */
  private nearestRival(reach: number): BotActor | undefined {
    const at = this.run?.distance ?? 0;
    let best: BotActor | undefined;
    for (const bot of this.bots) {
      const gap = Math.abs(bot.progress - at);
      if (bot.out || bot.finished || gap > reach) continue;
      if (!best || gap < Math.abs(best.progress - at)) best = bot;
    }
    return best;
  }

  private tickFinalStretch(): void {
    if (!this.race || !this.run || this.finalCalled || this.elimination || this.race.playerFinished) return;
    const left = this.race.config.distance - this.run.distance;
    if (left > FINAL_STRETCH) return;
    this.finalCalled = true;
    const rival = this.nearestRival(FINAL_STRETCH_GAP);
    if (!rival) return;
    this.audio.ready();
    this.talkAfter = 0;
    if (!this.momentLabel) this.rivalSays(rival, 'final');
  }

  /** Wheel dust under power or slip. Every racer uses it, so a race looks as alive as a solo run. */
  private kickDust(vehicle: VehicleHandles, pose: VehiclePose, throttle: number): void {
    if (!this.view || !isGrounded(vehicle)) return;
    const speed = Math.abs(travelSpeed(vehicle));
    const driving = throttle > 0.4 && speed > 6;
    if (!driving && wheelspin(vehicle) < 0.1) return;
    // One puff every third step per racer keeps the shared pool from recycling live dust.
    const fast = speed > this.tuning.maxSpeed * 0.75;
    if (Math.round(this.simTime / PHYSICS_DT) % (fast && vehicle === this.vehicle ? 2 : 3) !== 0) return;
    this.puff(pose.x - 0.7, pose.y - 0.35, 1, fast ? 1.5 : 0.7, pose.z);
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
    for (const index of active) {
      if (!this.physicsChunks.has(index)) this.physicsChunks.set(index, { index, body: this.layGround(index) });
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
      const pickups = this.solo?.pickups === false ? [] : pickupsForChunk(index, this.seed, this.biome, this.mode).filter(
        (pickup) => (this.mode !== 'race' || pickup.kind === 'fuel') && !(skipFuel && pickup.kind === 'fuel'),
      );
      const from = index * CHUNK_LENGTH;
      if (this.powers.enabled) {
        pickups.push(...powerUpsForChunk(from, from + CHUNK_LENGTH, this.seed, this.biome, this.mode, this.race ? RACE_POWER_UPS : SOLO_POWER_UPS, this.solo?.itemSeed));
      }
      const road = this.route?.road;
      const offTrail = (x: number) => road != null && x > road.startX + 12 && x < road.endX - 8;
      for (let i = pickups.length - 1; i >= 0; i -= 1) if (offTrail(pickups[i]!.x)) pickups.splice(i, 1);
      const arc = (x: number) => this.jumps.find((jump) => x > jump.x - jump.hx && x < jump.x + jump.hx + 12)?.z ?? 0;
      for (const pickup of pickups) {
        pickup.collected = collected?.has(pickup.id) ?? false;
        const lift = jumpLiftAt(this.jumps, pickup.x);
        pickup.y += lift;
        if (this.steered) pickup.z = this.pickupLine(pickup.x, lift);
      }
      // A route knows its own heights, so its coins stay on the line of the jump.
      for (const pickup of this.route?.pickups ?? []) {
        if (pickup.x >= from && pickup.x < from + CHUNK_LENGTH) pickups.push(pickup);
      }
      if (this.mode === 'adventure' && !this.solo) {
        for (const jump of this.courseJumps) {
          if (!jump.launch || jump.x < from || jump.x >= from + CHUNK_LENGTH || offTrail(jump.x)) continue;
          for (const coin of coinArc(jump, (at) => this.ground(at))) pickups.push({ ...coin, z: arc(coin.x), collected: collected?.has(coin.id) ?? false });
        }
      }
      const cleared = this.solo?.obstacles === false;
      const safe = this.route?.choice === 'safe' ? this.route : null;
      const obstacles = courseObstacles(index, this.seed, this.biome, this.mode, this.jumps).filter(
        (obstacle) =>
          (!offTrail(obstacle.x) || this.route!.ramps.some((ramp) => ramp.id === obstacle.id)) &&
          (obstacle.kind === 'jump' ||
          (!cleared && !(safe && obstacle.solid && onRoute(safe, obstacle.x)) && obstacleIsFair(obstacle, this.seed, this.biome, this.mode))),
      );
      this.chunkContent.set(index, { pickups, obstacles: this.steered ? obstacles.map((item) => (item.kind === 'jump' ? item : placeAcross(item, this.seed, this.biome))) : obstacles });
    }
    this.pickups = active.flatMap((index) => this.chunkContent.get(index)!.pickups);
    this.obstacles = active.flatMap((index) => this.chunkContent.get(index)!.obstacles).filter((item) => !this.crushed.has(item.id));
    if (this.steered) this.rebuildLines(active[0]! * CHUNK_LENGTH, (active[active.length - 1]! + 1) * CHUNK_LENGTH);
  }

  /** Stones, and the jumps rivals plan their line around. Both move with the loaded part of the course. */
  private rebuildLines(from: number, to: number): void {
    const solid = this.obstacles.filter((item) => item.solid);
    const finish = this.run?.finishDistance ?? null;
    const blocked = (x: number) =>
      (finish != null && Math.abs(x - finish - 6) < 16) ||
      this.jumps.some((jump) => x > jump.x - jump.hx - 12 && x < jump.x + jump.hx + 22) ||
      solid.some((item) => Math.abs(item.x - x) < item.hx + 8) ||
      this.courseEvents.some((event) => x > event.startX - 8 && x < event.endX + 4) ||
      // Where roads part, the eye has enough to do. Side roads are narrow and have their own work.
      (this.forksHere() && Math.abs(x - forkAt(this.forkIndex)) < 40) ||
      (this.route?.road != null && x > this.route.road.startX - 6 && x < this.route.road.endX + 6);
    this.stones = bouldersBetween(Math.max(60, from), to, this.seed, this.biome, this.groundHere, blocked);
    this.lineJumps = solid.filter((item) => item.kind === 'jump' || item.kind === 'ramp').map((item) => ({ startX: item.x - item.hx, z: item.z, hz: item.hz }));
  }

  /** What lies on a jump stays in its line. Everything else is spread over the road in short rows worth steering for. */
  private pickupLine(x: number, lift: number): number {
    if (lift > 0) {
      const jump = this.jumps.find((item) => Math.abs(x - item.x) <= item.hx);
      if (jump) return jump.z;
    }
    const { center, half } = corridorAt(x, this.seed, this.biome);
    return center + (hash2(Math.floor(x / 20), this.seed + 3083) * 2 - 1) * (half - 1.4);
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
      // Leaving a live elimination race counts as going out, or a win streak could never end.
      if (this.elimination && this.race.phase !== 'countdown') this.finishSpecialRace(false);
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
      if (this.boss || this.elimination) this.finishSpecialRace();
      else this.finishRace();
      return;
    }
    if (this.solo) {
      this.finishSolo(notify);
      return;
    }
    this.settled = true;
    const score = finalizeRun(this.run);
    const finished = this.run.reason === 'finish';
    const key = recordKey(this.biome, this.mode, this.runVehicleId, this.courseScope());
    const previousRecord = this.save.records[key];
    const labPrevious = this.joy.lab ? this.save.uncharted.labRecords[labRecordKey(this.joy.lab, this.runVehicleId)] : null;
    const previousBest = labPrevious?.bestDistance ?? previousRecord?.bestDistance ?? 0;
    const previousBestTime = labPrevious ? labPrevious.bestTime : (previousRecord?.bestTime ?? null);
    const beforeAchievements = new Set(this.save.achievements);
    const practice = this.mode === 'practice';
    const isolated = Boolean(this.joy.lab);
    const goldTime = this.challenge ? careerGold(this.challenge, this.tuning) : undefined;
    const challengeOutcome = this.challenge
      ? evaluateChallenge(this.challenge, {
          gold: goldTime,
          hardLandings: this.run.hardLandings,
          finished,
          distance: this.run.distance,
          elapsed: this.run.elapsed,
          cleanLandings: this.run.cleanLandings,
          fuelLeft: this.run.fuel.fuel,
        })
      : null;
    const medal = challengeOutcome ? challengeOutcome.medal : finished ? medalForTime(this.mode, this.run.elapsed, medalTimes(this.mode, this.biome, this.runVehicleId)) : 'none';
    const medalBonus = practice || isolated || !finished ? 0 : MEDAL_COINS[medal];
    // A timed course is about the clock, so only a finish can beat its best.
    const newBest = practice
      ? false
      : this.mode === 'adventure'
        ? this.run.distance > previousBest + 0.5
        : finished && (previousBestTime == null || this.run.elapsed + 0.001 < previousBestTime);
    const contract = contractById(this.joy.contractId);
    const pay = repeatPay(practice || isolated ? 0 : score.totalAward + medalBonus, {
      previous: previousRecord,
      fixedCourse: this.mode !== 'adventure' || this.courseScope() != null,
      // Getting further counts as better until the course has been finished once.
      improved: newBest || (previousBestTime == null && this.run.distance > previousBest + 0.5) || (previousRecord != null && betterMedal(previousRecord.medal, medal) !== previousRecord.medal),
      failedJob: contract != null && !contractRunCounts(contract, this.activityProof(finished)),
    });
    const award = pay.award;
    // Read before the ghost of this run replaces the one it is compared with.
    const splits = this.finishSplits(finished);
    this.coachPrevious = this.run.finishDistance == null ? null : (this.save.ghosts[this.ghostStorageKey()]?.samples ?? null);
    const settled = settleRun(this.save, this.run.runId, award, this.run.distance, {
      biome: this.biome,
      mode: this.mode,
      elapsed: this.run.elapsed,
      medal,
      vehicleId: this.runVehicleId,
      courseSeed: this.courseScope(),
      cleanLandings: this.run.cleanLandings,
      hardLandings: this.run.hardLandings,
      careerGold: goldTime,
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
      repeatCut: pay.cut || undefined,
      goldNeedsSoft: this.challenge != null && careerTimed(this.challenge) && goldTime != null && this.run.elapsed <= goldTime && this.run.hardLandings > 0 ? this.run.hardLandings : undefined,
      medalLimits: this.challenge && goldTime != null && careerTimed(this.challenge) ? { gold: goldTime, silver: this.challenge.silver, bronze: this.challenge.bronze } : this.challenge || isolated ? undefined : (medalTimes(this.mode, this.biome, this.runVehicleId) ?? undefined),
      splits,
      careerBonus,
      rotationBonus,
      weeklyBonus,
      totalAward: practice ? 0 : award + careerBonus + rotationBonus + weeklyBonus,
      // Practice keeps no record of its own, so it names the longest drive. Everything else names this map and vehicle.
      bestDistance: practice ? this.save.bestDistance : Math.max(previousBest, this.run.distance),
      longestElsewhere: practice || this.save.bestDistance <= Math.max(previousBest, this.run.distance) + 0.5 ? undefined : this.save.bestDistance,
      bestTime:
        practice || this.mode === 'adventure'
          ? null
          : finished
            ? previousBestTime == null
              ? this.run.elapsed
              : Math.min(previousBestTime, this.run.elapsed)
            : previousBestTime,
      newBest,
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
      maxSpeed: goalPace(this.tuning),
      throttle: this.throttleApplied,
      cleanLandings: this.run.cleanLandings,
      slip: wheelspin(this.vehicle),
      hardLandings: this.run.hardLandings,
      air: this.run.airborne ? this.run.airTimer : 0,
    });
    this.tickChase();
    if (!outcome) return;
    this.audio.goal(outcome.cleared, outcome.streak);
    if (!outcome.cleared) return;
    awardRushGoal(this.rush, ENCOUNTER_RUSH);
    if (this.race) return;
    this.run.goalCoins += Math.round(outcome.coins * routePay(this.routeAt(this.currPose.x)).goals);
    if (outcome.fuel > 0) addFuel(this.run.fuel, outcome.fuel);
    const streak = noteGoalStreak(this.moments, outcome.streak, this.run.distance);
    if (streak) this.showMoment(streak.label);
  }

  /** What rolls down behind the vehicle during a chase. It only looks heavy: being caught ends the goal, not the run. */
  private tickChase(): void {
    const encounter = this.encounters[this.goals.index];
    const on = this.goals.active && encounter?.kind === 'chase';
    this.chaseX = on ? chaseFront(this.goals, encounter, goalPace(this.tuning)) : null;
    if (this.chaseX != null && this.currPose && Math.round(this.simTime / PHYSICS_DT) % 16 === 0) {
      const closeness = 1 - Math.min(1, Math.max(0, this.currPose.x - this.chaseX) / 26);
      this.audio.rumble(closeness);
      if (closeness > 0.45) this.haptics.pulse(closeness * 0.5, 70);
    }
    if (this.chaseX != null && Math.round(this.simTime / PHYSICS_DT) % 5 === 0) this.puff(this.chaseX, this.ground(this.chaseX) + 0.5, 1, 2.4);
  }

  /** The posts beside the road are heard as they go by once the vehicle is quick. */
  private passPosts(x: number, speed: number): void {
    const post = Math.floor((x - 3) / 12);
    if (post === this.postIndex) return;
    this.postIndex = post;
    const pace = speed / this.tuning.maxSpeed;
    if (pace > 0.62) this.audio.whoosh(Math.min(1, (pace - 0.62) / 0.5));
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
    const standing = this.race ? finalizeStandings(this.currentStandings()).findIndex((row) => row.isPlayer) + 1 : null;
    const run = { mode: this.mode, biome: this.biome, finished, goalsCleared: this.goals.cleared, elapsed: this.race?.playerFinishTime ?? this.run?.elapsed ?? 0, place: standing };
    const extra: Partial<RunResult> = {};
    // Career, daily, weekly, and local courses are their own activity, whatever was open before them.
    const own = !this.challenge && !this.custom;
    const { festival, expedition } = this.joy;
    if (festival && own) {
      const dateKey = festival.id.slice(0, 10);
      const coins = next.currency;
      if (festivalRunClears(festival, run)) next = markFestivalClear(next, festival.id, dateKey);
      const scored = recordFestivalScore(next, festival, run);
      next = scored.save;
      extra.festivalMedal = { medal: scored.medal, better: scored.better };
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
      if (cleared) {
        const route = EXPEDITION_STAGES[expedition.stageIndex]?.routes.find((item) => item.id === expedition.routeId);
        next = { ...next, currency: next.currency + scoutCoins(next.legends.pack, route?.coins ?? 0) };
        next = completeExpeditionStage(next);
      }
      next = settleStage(next, {
        mode: this.mode, cleared, explored: expedition.routeId === 'explore',
        fuelShare: this.run ? this.run.fuel.fuel / this.run.fuel.capacity : 0,
        hardLandings: this.run?.hardLandings ?? 0,
        wrecks: (this.race?.playerRevival.count ?? 0) + (this.run?.reason === 'crash' || this.run?.reason === 'rollover' ? 1 : 0),
        finds: this.secretsFound.length + [...(this.run?.collectedIds ?? [])].filter((id) => id.startsWith('rx-')).length,
      });
      if (next.joy.expedition.completed && cleared) next = { ...next, currency: next.currency + conditionCoins(next.legends.pack) };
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
    for (const id of this.secretsFound) {
      const found = findSecret(next, id);
      next = found.save;
      if (found.first) (extra.secretsFound ??= []).push(id);
    }
    if (this.theme && this.run && own && !festival) {
      const before = next.legends.themeBests[this.theme.id] ?? 0;
      const distance = Math.round(this.run.distance);
      next = withLegends(next, {
        recentThemes: [this.theme.id, ...next.legends.recentThemes.filter((id) => id !== this.theme!.id)].slice(0, THEMES_REMEMBERED),
        themeBests: distance > before ? { ...next.legends.themeBests, [this.theme.id]: distance } : next.legends.themeBests,
      });
      extra.theme = { id: this.theme.id, name: this.theme.name, best: Math.max(before, distance), newBest: before > 0 && distance > before };
    }
    if (this.run && this.track.clip) {
      const { clip } = this.track;
      const card = makePostcard(clip.moment, clip.points, { id: `${this.run.runId}-${clip.moment.kind}`, biome: this.biome, vehicleId: this.runVehicleId, date: localDateKey() });
      if (card) {
        const kept = addPostcard(next, card);
        next = kept.save;
        if (kept.added) extra.postcard = card.id;
      }
      // The rivals are not part of the recording, so a race keeps the postcard and has no replay.
      if (!this.race) extra.replay = { label: clip.moment.label };
    }
    if (this.run && !this.race && !this.solo) {
      extra.coach = coachReport(this.coach, { finished, reason: this.run.reason ?? 'crash', distance: this.run.distance, samples: this.ghostRecorder.samples, previous: this.coachPrevious }) ?? undefined;
    }
    next = settleJoyRewards(next);
    return {
      save: next,
      result: { ...extra, activity, newJoyRewards: next.joy.grantedRewards.filter((id) => !before.includes(id)) },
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
    this.routePicked = true;
    this.junctionOpen = false;
    const spot = this.junctionSpot();
    this.passedRoads = spot ? this.roadsAt(-1, spot.startX, spot.endX) : [];
    this.takeRoute(choice, spot?.startX ?? this.currPose?.x ?? 6 + JUNCTION_DISTANCE, this.passedRoads.find((road) => road.kind === ROUTE_ROADS[choice]) ?? null);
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
    if (!wasActive && this.rush.active) {
      this.audio.rush();
      this.haptics.pulse(0.45, 120);
    }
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
      goalPace(this.tuning),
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
      special: this.specialHud(),
      power: this.powers.enabled ? { held: this.powers.held, active: this.powers.active.map((item) => ({ kind: item.kind, share: Math.max(0, item.remaining / POWER_UPS[item.kind].duration) })) } : null,
      fork: this.forkOpen && this.currPose ? { metres: Math.max(0, Math.ceil(forkAt(this.forkIndex) - this.currPose.x)), hidden: this.hiddenAhead() } : null,
      theme: this.theme?.name ?? '',
      wear: this.pack ? Math.min(1, this.pack.wear + this.run.hardLandings * HARD_LANDING_WEAR) : null,
      replay: this.replay != null,
      route: this.currPose ? this.routeAt(this.currPose.x) : null,
      junctionOpen: this.junctionOpen,
      targetMet: this.targetLabel(),
      mode: this.mode,
      biome: this.biome,
      surface: this.surface,
      steered: this.steered,
      drafting: (this.wheel?.draft ?? 0) > 0.25,
      weather: this.weatherLabel,
      weatherEffect: this.currPose && this.routeAt(this.currPose.x) === 'risky' ? (this.weatherEffect ? `${this.weatherEffect} · Ridge line` : 'Ridge line · looser grip') : this.weatherEffect,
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
      raceRevival: this.race?.playerRevival.active ? this.race.playerRevival.remaining : this.soloRevival.active ? this.soloRevival.remaining : 0,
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
      if (bot.out) continue;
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
      terrain: this.ground(pose.x),
      slope: this.groundSlope(pose.x, 0.5),
      chunk: Math.floor(pose.x / CHUNK_LENGTH),
      surface: this.surface,
      clearance: pose.y - this.ground(pose.x),
      grounded,
      pitch: 2 * Math.atan2(pose.qz, pose.qw),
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
      solo: this.solo?.kind ?? null,
      marks: this.solo ? this.solo.marks().caches.map((cache) => `${cache.x.toFixed(1)}${cache.high ? 'h' : ''}${cache.found || cache.known ? 'x' : ''}`).join(',') : '',
      score: this.specialHud()?.score ?? null,
      wrecks: this.soloRevival.count,
      route: this.route ? `${this.route.choice}@${this.route.startX}` : null,
      jumps: this.jumps.map((jump) => Number(jump.x.toFixed(1))).join(','),
      course: this.courseSignature,
      road: this.wheel ? { ...this.roadHere(pose.x), ahead: this.roadHere(pose.x + 18).center } : null,
      field: this.wheel ? [this.wheel, ...this.bots.map((bot) => bot.steered)].map(({ racer, draft }) => ({ id: racer.id, x: racer.x, z: racer.lateral.z, vx: racer.vx, heading: racer.lateral.heading, upset: racer.lateral.upset, spin: racer.lateral.spin, guard: racer.lateral.guard, draft })) : null,
      stones: this.stones.filter((stone) => Math.abs(stone.x - pose.x) < 60),
      lineJumps: this.lineJumps.filter((jump) => Math.abs(jump.startX - pose.x) < 60),
      contactCount: this.contacts,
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
      terrain: this.ground(this.currPose.x),
      slope: this.groundSlope(this.currPose.x, 0.5),
      chunk: Math.floor(this.currPose.x / CHUNK_LENGTH),
      biome: this.biome,
      mode: this.mode,
      surface: this.surface,
      clearance: this.currPose.y - this.ground(this.currPose.x),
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
    if (this.solo) return this.solo.hud(this.run?.distance ?? 0, this.run?.elapsed ?? 0).title;
    if (this.boss) return `${this.boss.name} · ${this.boss.rule.name}`;
    if (this.elimination) return `Elimination · ${this.race?.config.difficulty ?? ''}`;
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
    return this.solo || this.challenge || this.custom || this.joy.lab || this.joy.contractId || this.joy.masteryId || (this.mode !== 'adventure' && this.joy.courseSeed != null)
      ? this.seed
      : null;
  }

  private resolveCourse(save: SaveData): void {
    if (this.solo) {
      this.custom = null;
      this.challenge = null;
      ({ biome: this.biome, mode: this.mode, seed: this.seed } = this.solo);
      return;
    }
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
    input?: { throttle: number; brake: number; steer: number },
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
          ...(this.steered ? { steer: input.steer } : {}),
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
    if (distance < 18) return this.steered ? 'Gas to climb, brake to slow down, and steer along the road.' : 'Hold Gas to climb. Brake slows you and can reverse.';
    if (fuelRatio < 0.45) return 'Watch the fuel can. Collect red cans to keep going.';
    if (distance > 40 && distance < 70) return 'Ease off before a landing to keep the vehicle upright.';
    return '';
  }

  private tickJunction(): void {
    if (!this.run || this.race || this.routePicked || this.junctionOpen) return;
    if (!this.joy.junction) return;
    if (this.mode === 'race' || this.run.distance < JUNCTION_DISTANCE) return;
    this.junctionOpen = true;
    this.pause();
  }

  /** Height of the road the player is on. Everything about the vehicle reads this, never the trail alone. */
  private ground(x: number): number {
    return roadHeightAt(x, this.seed, this.biome, this.mode, this.route?.road ?? null);
  }

  private groundSlope(x: number, dx: number): number {
    return roadSlopeAt(x, this.seed, dx, this.biome, this.mode, this.route?.road ?? null);
  }

  private aimCamera(x: number): void {
    this.follow?.setBend(this.roadHere(x + 24).center + this.laneAt(x + 24));
  }

  private place(): SteerPlace {
    const here = this.placeHere;
    if (here && here.seed === this.seed && here.biome === this.biome) return here;
    this.placeHere = { seed: this.seed, biome: this.biome, ground: this.groundHere, lane: (x) => this.roadHere(x) };
    return this.placeHere;
  }

  /** The road under the vehicle, measured from its own line. The trail narrows into a side road where the two part. */
  private roadHere(x: number): { center: number; half: number; bank: number } {
    const trail = corridorAt(x, this.seed, this.biome);
    const road = this.route?.road;
    if (!road || !onSideRoad(road, x)) return { ...trail, bank: BANK_Z };
    const share = sideRoadShare(road, x);
    const mix = (a: number, b: number) => a + (b - a) * share;
    return { center: mix(trail.center, 0), half: mix(trail.half, SIDE_HALF_WIDTH), bank: mix(BANK_Z, SIDE_HALF_WIDTH + 0.5) };
  }

  private readonly groundHere = (x: number): number => this.ground(x);

  /** Physics stays on the line Z = 0. Only the picture moves over to the other road. */
  private laneAt(x: number): number {
    return sideRoadZ(this.route?.road ?? null, x);
  }

  private puff(x: number, y: number, count: number, power?: number, z = 0): void {
    this.view?.particles.burst(x, y, count, power, z + this.laneAt(x));
  }

  /** Free Endless Adventure forks without stopping. Everything with a job or a clock keeps its one road. */
  private forksHere(): boolean {
    const { lab, contractId, masteryId, festival, expedition, junction, academy } = this.joy;
    return this.mode === 'adventure' && !this.race && !this.solo && !this.challenge && !this.custom && !(lab || contractId || masteryId || festival || expedition || junction || academy);
  }

  chooseFork(choice: RouteChoice): void {
    if (!this.forkOpen || !this.run || this.run.ended) return;
    const startX = forkAt(this.forkIndex);
    this.passedRoads = this.forkRoads(this.forkIndex);
    this.forkIndex += 1;
    this.forkOpen = false;
    this.takeRoute(choice, startX, this.passedRoads.find((road) => road.kind === ROUTE_ROADS[choice]) ?? null);
  }

  private routeAt(x: number): RouteChoice | null {
    return this.route && onRoute(this.route, x) ? this.route.choice : null;
  }

  private takeRoute(choice: RouteChoice, startX: number, road: SideRoad | null = null): void {
    this.route = buildRoute(choice, startX, this.seed, this.biome, this.mode, [...this.encounters, ...this.courseJumps.map((jump) => ({ startX: jump.x - jump.hx, endX: jump.x + jump.hx }))], road);
    this.ridgeFrom = choice === 'risky' ? this.run!.hardLandings : null;
    this.jumps = [...this.courseJumps, ...this.route.ramps];
    this.showMoment(routePreview(choice).title);
    this.audio.goal(true, choice === 'safe' ? 1 : 2);
    this.run!.road = this.route.road;
    this.dropGoalsOnRoute();
    // Both roads share the height where they part, so the ground under the wheels never changes.
    if (this.route.road) {
      for (const [index, chunk] of this.physicsChunks) {
        if ((index + 1) * CHUNK_LENGTH <= startX || index * CHUNK_LENGTH >= this.route.road.endX) continue;
        this.staleChunks.push(index);
      }
      this.staleChunks.sort((a, b) => a - b);
    }
    this.chunkContent.clear();
    this.activeChunks = '';
    if (this.currPose) this.syncChunks(this.currPose.x);
    this.markCourse();
  }

  /**
   * Lays the ground of a side road one chunk at a time, nearest first. The roads only part after some metres, so the vehicle
   * never reaches a chunk that is still waiting, and no single step has to build them all.
   */
  private refreshGround(): void {
    const index = this.staleChunks.shift();
    const old = index == null ? undefined : this.physicsChunks.get(index);
    if (index == null || !old || !this.world) return;
    this.world.removeRigidBody(old.body);
    this.physicsChunks.set(index, { index, body: this.layGround(index) });
  }

  private layGround(index: number): RAPIER.RigidBody {
    const mesh = buildChunkMesh(index, this.seed, this.biome, this.mode, this.route?.road ?? null, this.steered);
    const body = this.world!.createRigidBody(this.rapier!.RigidBodyDesc.fixed());
    this.world!.createCollider(
      this.rapier!.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, this.rapier!.TriMeshFlags.FIX_INTERNAL_EDGES)
        .setFriction(1.05 * BIOMES[this.biome].grip)
        .setRestitution(0.02),
      body,
    );
    return body;
  }

  /** The goals of the trail stay on the trail. Leaving it is no miss. */
  private dropGoalsOnRoute(): void {
    const road = this.route?.road;
    if (!road || !this.view) return;
    const before = this.encounters.length;
    const kept = this.encounters.filter((item, i) => i <= this.goals.index - (this.goals.active ? 0 : 1) || item.endX <= road.startX || item.startX >= road.endX);
    if (kept.length === before && this.route!.goals.length === 0) return;
    this.encounters = [...kept, ...this.route!.goals].sort((a, b) => a.startX - b.startX);
    this.view.setGoals(this.encounters, this.seed, this.biome, this.mode, road);
  }

  /** Both side roads of the next fork are drawn long before the choice, so the choice can be seen. */
  private sideRoadsAhead(): SideRoad[] {
    const roads = new Set<SideRoad>();
    if (this.route?.road) roads.add(this.route.road);
    for (const road of this.passedRoads) roads.add(road);
    if (this.forksHere()) for (const road of this.forkRoads(this.forkIndex)) roads.add(road);
    const junction = this.routePicked ? null : this.junctionSpot();
    if (junction) for (const road of this.roadsAt(-1, junction.startX, junction.endX)) roads.add(road);
    return [...roads];
  }

  private secretsFoundable(): boolean {
    return this.mode !== 'race' && !this.solo;
  }

  /** What the river stone map marks: the side roads of this fork that hide a place the player has not found. */
  private hiddenAhead(): RouteChoice[] {
    if (!carries(this.save, 'rivermap')) return [];
    return this.forkRoads(this.forkIndex).flatMap((road) => {
      const item = secretOn(road, this.seed, this.biome);
      if (!item || this.save.legends.secrets.includes(item.id)) return [];
      return [road.kind === 'ridge' ? ('risky' as const) : ('explore' as const)];
    });
  }

  private forkRoads(index: number): SideRoad[] {
    const startX = forkAt(index);
    return this.roadsAt(index, startX, startX + FORK_LENGTH);
  }

  private roadsAt(index: number, startX: number, endX: number): SideRoad[] {
    if (this.nextRoads?.index !== index) {
      this.nextRoads = { index, roads: (['ridge', 'old'] as const).map((kind) => buildSideRoad(kind, startX, endX, this.seed, this.biome, this.mode, this.steered ? WIDE_HALF - TRACK_HALF_WIDTH : 0)) };
    }
    return this.nextRoads.roads;
  }

  private junctionSpot(): { startX: number; endX: number } | null {
    if (!this.joy.junction || this.race || this.solo || !this.run) return null;
    return junctionRoad(this.run.finishDistance == null ? null : 6 + this.run.finishDistance);
  }

  private cacheSpeed(): number {
    return carries(this.save, 'falcon') ? FALCON_SPEED : CACHE_SPEED;
  }

  /** Coming close is enough. A place is for looking at, so it asks for no stop and no button. */
  private tickSecrets(x: number, y: number): void {
    const road = this.route?.road;
    if (!road || !this.run) return;
    const found = this.secrets.find((item) => item.road === road.kind && Math.abs(item.x - x) < 5 && onSideRoad(road, item.x) && !this.secretsFound.includes(item.id));
    if (!found) return;
    this.secretsFound.push(found.id);
    const first = !this.save.legends.secrets.includes(found.id);
    this.showMoment(first ? `Found: ${found.name}` : found.name);
    this.momentUntil = this.simTime + 3.4;
    if (!first) return;
    this.audio.goal(true, 3);
    this.puff(x, y + 0.6, 12);
  }

  private tickForks(x: number, speed: number): void {
    if (!this.run || this.run.ended) return;
    const caches = openCaches(this.route, x, speed, this.run.collectedIds, this.cacheSpeed());
    if (caches.coins) {
      this.run.coins += caches.coins;
      this.audio.pickup('item');
      this.showMoment(`Cache found +${caches.coins}`);
      this.puff(x, (this.currPose?.y ?? 0) + 0.4, 10);
    } else if (caches.missed && this.momentLabel === '') this.showMoment(`Too fast. Caches open below ${Math.round(this.cacheSpeed() * 3.6)} km/h`);
    if (this.ridgeFrom != null && this.route && x >= this.route.endX) {
      const held = this.run.hardLandings === this.ridgeFrom;
      this.ridgeFrom = null;
      if (held) this.run.coins += RIDGE_HELD;
      this.showMoment(held ? `Ridge line held +${RIDGE_HELD}` : 'Ridge line done. A hard landing cost the bonus');
      this.audio.goal(held, 2);
    }
    const pick = this.controls?.consumeFork() ?? null;
    if (!this.forksHere()) return;
    const next = forkAt(this.forkIndex);
    if (!this.forkOpen && x >= next - FORK_NOTICE) {
      this.forkOpen = true;
      this.audio.ready();
    }
    if (this.forkOpen && pick != null) this.chooseFork(ROUTE_PREVIEWS[pick]!.id);
    // No answer is an answer: the marked trail is the road everybody can drive.
    // On the wide road the wheel answers too: whoever drives on one side takes the road that leaves there.
    if (this.forkOpen && x >= next) this.chooseFork(this.forkBySteering(x));
  }

  private forkBySteering(x: number): RouteChoice {
    if (!this.wheel) return 'safe';
    const { center, half } = this.roadHere(x);
    const side = (this.wheel.racer.lateral.z - center) / half;
    if (Math.abs(side) < FORK_SIDE) return 'safe';
    return side < 0 ? 'risky' : 'explore';
  }

  private tickItem(): void {
    if (!this.controls?.consumeItem() || !this.run) return;
    const used = usePower(this.powers, { fuel: this.run.fuel, rush: this.rush });
    if (!used) return;
    this.showMoment(POWER_UPS[used].name);
    this.audio.ability();
    if (this.currPose) this.puff(this.currPose.x - 0.8, this.currPose.y, 10, 1, this.currPose.z);
  }

  private takeItem(kind: PowerUpKind): void {
    if (!this.run) return;
    this.audio.pickup('item');
    if (pickPower(this.powers, kind)) this.showMoment(`${POWER_UPS[kind].name} ready`);
    else if (!this.race) {
      this.run.coins += SPARE_COINS;
      this.showMoment(`Slot full +${SPARE_COINS} coins`);
    }
  }

  /** Back on the road and still rolling, which is what a shield pays for. */
  private rollOn(vehicle: VehicleHandles, revival: RevivalState): void {
    completeRevival(revival);
    vehicle.body.setLinvel({ x: SHIELD_ROLL, y: 0, z: 0 }, true);
  }

  private reviveSolo(rolling: boolean): void {
    if (!this.vehicle || !this.run) return;
    const x = readPose(this.vehicle).x;
    const progress = Number.isFinite(x) ? Math.min(this.run.distance, Math.max(0, x - 6)) : this.run.distance;
    this.respawnActor(this.vehicle, progress, this.run.fuel, false);
    if (rolling) this.rollOn(this.vehicle, this.soloRevival);
    else completeRevival(this.soloRevival);
    clearAirState(this.run);
    this.stuckTimer = 0;
    this.snapRaceCamera();
  }

  /**
   * Solo modes with their own rules revive after one second, as a race does. In the standard modes a wreck ends the run,
   * unless a shield takes it. Returns true in the step a revival starts.
   */
  private catchWreck(): boolean {
    if (!this.run || !this.vehicle) return false;
    const wrecked = this.run.ended && (this.run.reason === 'crash' || this.run.reason === 'rollover');
    if (!this.solo && !(wrecked && powerActive(this.powers, 'shield'))) return false;
    if (wrecked) {
      this.run.ended = false;
      this.run.reason = null;
      this.run.rolloverTimer = 0;
    }
    if (this.run.ended || this.soloRevival.active) return false;
    const pose = readPose(this.vehicle);
    const speed = travelSpeed(this.vehicle);
    // Driving back to a find is not a stall.
    if (Math.abs(speed) > 1.5) this.soloRevival.stallTimer = 0;
    const reason =
      (wrecked ? ('crash' as const) : null) ??
      detectRevivalReason({
        x: pose.x, y: pose.y, z: pose.z, upY: upYFromPose(pose), speed, grounded: isGrounded(this.vehicle), resting: isResting(this.vehicle),
        throttle: this.throttleApplied, brake: this.brakeApplied, fuelEmpty: false, progress: pose.x - 6, dt: PHYSICS_DT,
        seed: this.seed, biome: this.biome, mode: this.mode, state: this.soloRevival, road: this.route?.road ?? null,
      });
    if (!reason) return false;
    if (powersOnWreck(this.powers)) {
      this.reviveSolo(true);
      this.showMoment('Shield saved you');
      this.audio.ability();
      return false;
    }
    beginRevival(this.soloRevival, reason);
    clearAirState(this.run);
    this.wreckFeel(pose, true);
    return true;
  }

  private stepSolo(pose: VehiclePose, grounded: boolean, touchdown: Touchdown | null, wreck: boolean): void {
    if (!this.solo || !this.run || !this.vehicle) return;
    const reviving = this.soloRevival.active;
    const event = this.solo.step({
      dt: PHYSICS_DT, x: pose.x, y: pose.y, pitch: pitchFromPose(pose), upY: upYFromPose(pose), speed: travelSpeed(this.vehicle),
      distance: this.run.distance, elapsed: this.run.elapsed, grounded, flying: isFlying(this.vehicle) && !reviving,
      impact: touchdown?.impact ?? null, perfect: touchdown?.perfect ?? false, wreck, reviving,
    });
    if (event.label) this.showMoment(event.label);
    if (event.cue === 'good') this.audio.goal(true, 1);
    else if (event.cue === 'great') this.audio.goal(true, 3);
    else if (event.cue === 'bad') this.audio.loss();
    else if (event.cue === 'beep') this.audio.ping(this.solo.hud(this.run.distance, this.run.elapsed).meter?.value ?? 0);
    if (event.cue === 'great') this.puff(pose.x, pose.y + 0.3, 12);
    if (event.changed) {
      this.markCourse();
      this.vehicleView?.setCargo(this.solo.marks().crates);
    }
    if (event.end && !this.run.ended) {
      this.run.ended = true;
      this.run.reason = event.end;
    }
  }

  /** Everything that stands beside or over the road because of the mode, not because of the terrain. */
  private markCourse(): void {
    if (!this.view) return;
    const marks: CourseMark[] = [];
    if (this.solo) {
      const { zones, caches, gateX } = this.solo.marks();
      for (const zone of zones) marks.push({ kind: 'zone', startX: zone.startX, endX: zone.endX });
      for (const cache of caches) {
        if (cache.found || cache.known) marks.push({ kind: 'chest', x: cache.x });
        // A buried find is the detector's business. Only one that hangs in the air can be seen.
        else if (cache.high) marks.push({ kind: 'relic', x: cache.x, y: cache.y, z: this.jumps.find((jump) => cache.x > jump.x - jump.hx && cache.x < jump.x + jump.hx + 8)?.z });
      }
      if (gateX != null) marks.push({ kind: 'gate', x: gateX, color: 0x4fb4e6, half: 2.6 });
    }
    for (const gate of this.duel?.gates ?? []) {
      marks.push({ kind: 'gate', x: 6 + gate.at, color: gate.winner === 'player' ? 0x63c06a : gate.winner === 'boss' ? 0xd8425a : 0xf0c43a, half: 4.15 });
    }
    if (this.forksHere()) marks.push({ kind: 'fork', x: forkAt(this.forkIndex) });
    if (this.route) marks.push({ kind: 'gate', x: this.route.startX, color: ROUTE_COLORS[this.route.choice], half: 2.6 });
    const roads = this.sideRoadsAhead();
    this.view.setSideRoads(roads);
    this.secrets = this.secretsFoundable() ? roads.flatMap((road) => secretOn(road, this.seed, this.biome) ?? []) : [];
    for (const item of this.secrets) marks.push({ kind: 'secret', x: item.x, shape: item.shape, road: roads.find((road) => road.kind === item.road && onSideRoad(road, item.x))! });
    const best = this.theme ? (this.save.records[recordKey(this.biome, this.mode, this.runVehicleId, null)]?.bestDistance ?? 0) : 0;
    if (best > 120) marks.push({ kind: 'flag', x: 6 + best });
    this.view.setMarks(marks, this.seed, this.biome, this.mode);
  }

  private specialHud(): SpecialHud | null {
    if (!this.run) return null;
    if (this.solo) return this.solo.hud(this.run.distance, this.run.elapsed);
    if (this.boss && this.duel) return duelHud(this.boss, this.duel, this.run.distance - (this.bots[0]?.progress ?? 0));
    if (this.elimination) return eliminationHud(this.elimination, this.eliminationField());
    return null;
  }

  private tickDuel(): void {
    const boss = this.boss;
    const rival = this.bots[0];
    if (!boss || !rival || !this.duel || !this.run) return;
    const gate = stepDuel(this.duel, this.run.distance, rival.progress);
    if (!gate) return;
    const mine = gate.winner === 'player';
    awardRushGoal(mine ? this.rush : rival.rush, boss.rule.gateRush ?? GATE_RUSH);
    this.showMoment(mine ? `Gate ${gate.index + 1} is yours · Rush up` : `${boss.name}: “${boss.ahead}”`);
    if (mine) this.audio.goal(true, gate.index + 1);
    else this.audio.loss();
    this.markCourse();
  }

  private eliminationField(): EliminationRacer[] {
    return [
      { id: 'player', name: 'You', isPlayer: true, progress: this.run?.distance ?? 0, revivals: this.race?.playerRevival.count ?? 0 },
      ...this.bots.map((bot) => ({ id: bot.id, name: bot.name, isPlayer: false, progress: bot.progress, revivals: bot.revival.count })),
    ];
  }

  private tickElimination(): void {
    if (!this.elimination || !this.race || !this.run || this.run.ended) return;
    const before = Math.ceil(this.elimination.left);
    const gone = stepElimination(this.elimination, PHYSICS_DT, this.eliminationField(), this.race.config.distance);
    const left = Math.ceil(this.elimination.left);
    if (!gone && left < before && left <= CUT_WARNING) this.audio.countdown(false);
    for (const bot of this.bots) {
      if (bot.out || !this.elimination.out.includes(bot.id)) continue;
      bot.out = true;
      bot.vehicle.body.setEnabled(false);
      bot.view.group.visible = false;
      this.puff(bot.currPose.x, bot.currPose.y, 14, 1.2, bot.currPose.z);
    }
    if (gone && !gone.isPlayer) {
      this.showMoment(this.elimination.winner ? 'Last one standing' : `${gone.name} is out`);
      this.audio.overtake();
    }
    const playerOut = this.elimination.out.includes('player');
    if (!playerOut && !this.elimination.winner) return;
    this.race.playerDnf = playerOut;
    this.run.ended = true;
    this.run.reason = playerOut ? 'crash' : 'finish';
  }

  private finishSpecialRace(notify = true): void {
    if (!this.run || !this.race || this.settled) return;
    this.settled = true;
    let settled: { save: SaveData; result: SpecialResult } | null = null;
    if (this.boss && this.duel) {
      const standings = finalizeStandings(this.currentStandings());
      const player = standings.find((row) => row.isPlayer);
      settled = settleBoss(this.save, this.run.runId, this.boss, {
        won: Boolean(player?.finished && standings[0]?.isPlayer),
        time: this.race.playerFinishTime,
        gates: gatesWon(this.duel),
        revivals: this.race.playerRevival.count,
      });
    } else if (this.elimination) {
      const names = new Map(this.eliminationField().map((racer) => [racer.id, racer.name]));
      // Left before the end: last of those who are still on the road.
      if (!this.elimination.winner && !this.elimination.out.includes('player')) this.elimination.out.push('player');
      settled = settleElimination(this.save, this.run.runId, this.race.config.difficulty, {
        place: eliminationPlace(this.elimination, 'player', this.bots.length + 1),
        survived: this.run.elapsed,
        distance: this.run.distance,
        left: !notify,
        order: this.elimination.out.map((id) => names.get(id) ?? id),
      });
    }
    if (this.elimination && settled) settled.result.seed = this.seed;
    if (settled) this.closeSpecial(settled, notify);
  }

  private finishSolo(notify: boolean): void {
    if (!this.run || !this.solo || this.settled) return;
    this.settled = true;
    this.closeSpecial(
      this.solo.settle(this.save, this.run.runId, { reason: this.run.reason, distance: this.run.distance, time: this.run.elapsed, coins: this.run.coins, powers: this.powers }),
      notify,
    );
  }

  private runBests(): Parameters<typeof noteRunBests>[1] {
    const run = this.run!;
    return { flips: run.flips, cleanLandings: run.cleanLandings, stuntChains: run.stuntChains, flowPeak: run.flow.peak, coinsCollected: run.coins };
  }

  /** One way out for every mode with its own rules: unlocks, sound, and a result that carries the mode's own card. */
  private closeSpecial(settled: { save: SaveData; result: SpecialResult }, notify: boolean): void {
    if (!this.run) return;
    const before = new Set(this.save.achievements);
    const unlocked = applyAchievementUnlocks(noteRunBests(settled.save, this.runBests())).save;
    // The race setup of a boss or an elimination is not the one the player picked for Bot Race.
    this.save = this.joy.keepRaceConfig ? { ...unlocked, raceConfig: this.joy.keepRaceConfig } : unlocked;
    const { result } = settled;
    this.audio.finish(result.cleared);
    if (notify) {
      this.events.onRunEnd({
        runId: this.run.runId, reason: this.run.reason ?? 'crash', distance: this.run.distance, coinsCollected: this.run.coins,
        airtimeBonus: 0, flipBonus: 0, distanceBonus: 0, landingBonus: 0, stuntBonus: 0, flowBonus: 0, goalBonus: 0, careerBonus: 0, rotationBonus: 0, weeklyBonus: 0,
        totalAward: result.coins, bestDistance: this.save.bestDistance, bestTime: null, newBest: result.newBest, elapsed: this.race?.playerFinishTime ?? this.run.elapsed,
        flowPeak: this.run.flow.peak, medal: result.medal ?? 'none', mode: this.mode, biome: this.biome, cleanLandings: this.run.cleanLandings, flips: this.run.flips,
        stuntChains: this.run.stuntChains, fuelLeft: this.run.fuel.fuel, newAchievements: unlocked.achievements.filter((id) => !before.has(id)), challengeId: null,
        challengeComplete: false, practice: false, objectiveProgress: result.headline, rushes: this.rush.activations, special: result,
      });
    }
    this.pause();
  }

  private tickNearMiss(x: number, y: number): void {
    if (!this.run || this.run.distance < 24) return;
    for (const obstacle of this.obstacles) {
      if (obstacle.kind === 'puddle' || obstacle.kind === 'ferry') continue;
      if (obstacle.kind === 'jump' || obstacle.kind === 'ramp') continue;
      // Driving over a log is not a near miss. Clearing it in the air is.
      if (this.run.airborne && Math.abs(x - obstacle.x) < 0.6 && y - obstacle.y > 1.3) {
        const miss = noteNearMiss(this.moments, this.run.distance, `Cleared the ${obstacle.kind}`);
        if (miss) {
          this.showMoment(miss.label);
          awardRushGoal(this.rush, CLOSE_CALL_RUSH);
        }
        return;
      }
    }
  }

  /** Flying over a rival's roof is the closest call there is. */
  private tickFlyover(pose: VehiclePose): void {
    if (!this.run?.airborne || !this.vehicle || this.run.airTimer < 0.25) return;
    const under = this.bots.find((bot) => !bot.out && !bot.finished && Math.abs(bot.currPose.x - pose.x) < 1.6 && pose.y - bot.currPose.y > FLYOVER_HEIGHT);
    if (!under) return;
    const miss = noteNearMiss(this.moments, this.run.distance, `Flew over ${under.name}`);
    if (!miss) return;
    this.showMoment(miss.label);
    awardRushGoal(this.rush, CLOSE_CALL_RUSH);
    this.audio.overtake();
  }

  private ghostStorageKey(): string {
    const key = ghostKey(this.biome, this.mode, this.runVehicleId, this.seed);
    // The Lab id holds gravity, weather, hazards, and distance. A light-gravity ghost is no measure for a heavy run.
    return this.joy.lab ? `lab:${this.joy.lab.id}:${key}` : key;
  }

  private recordGhost(pose: VehiclePose): void {
    if (!this.run || this.solo || this.mode === 'practice' || this.mode === 'adventure') return;
    recordGhostSample(this.ghostRecorder, PHYSICS_DT, this.ghostSample(pose));
  }

  private ghostSample(pose: VehiclePose): GhostSample {
    const sample = { t: this.run?.elapsed ?? 0, x: pose.x, y: pose.y, pitch: pitchFromPose(pose) };
    return this.wheel ? { ...sample, z: pose.z } : sample;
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
    this.view.syncGhost(sample.x, sample.y, sample.pitch, this.tuning.wheelCount, sample.z ?? (this.steered ? corridorAt(sample.x, this.seed, this.biome).center : 0));
  }

  /** The rival of a sprint goal waits at the first gate, then drives to the far one at the pace to beat. */
  private syncRivalPace(): void {
    if (!this.view || !this.currPose) return;
    const sprint = this.encounters[this.goals.index];
    if (sprint?.kind !== 'rival' || this.currPose.x < sprint.warnX) {
      this.view.setGhost(false);
      return;
    }
    const share = this.goals.active ? this.goals.time / rivalSprintTime(sprint, goalPace(this.tuning)) : 0;
    const x = sprint.startX + (sprint.endX - sprint.startX) * Math.min(1, share);
    const slope = this.groundSlope(x, 1.2);
    this.view.syncGhost(x, this.ground(x) + 0.95, Math.atan(slope), this.tuning.wheelCount, this.steered ? corridorAt(x, this.seed, this.biome).center : 0);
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
      if (bot.out) continue;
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
      this.vehicleView = new VehicleView(this.tuning, paintFor(this.save, this.runVehicleId), this.save.cosmetics.wheels, this.liveQuality, this.vehicleExtras());
      this.vehicleView.setDebug(this.showLines);
      this.vehicleView.setCargo(this.solo?.marks().crates ?? null);
      this.view.scene.add(this.vehicleView.group);
    }
    for (const bot of this.bots) {
      this.view.scene.remove(bot.view.group);
      bot.view.dispose();
      bot.view = new VehicleView(this.tuning, bot.paint, this.save.cosmetics.wheels, this.liveQuality, { lamps: this.headlightsOn() });
      bot.view.setDebug(this.showLines);
      this.view.scene.add(bot.view.group);
    }
  }

  private spawnBots(startX: number, startY: number): void {
    if (!this.rapier || !this.world || !this.view || !this.pendingRace) return;
    this.disposeBots();
    const field = this.boss
      ? [{ id: 'boss-1', name: this.boss.name, mark: this.boss.name[0]!, paint: this.boss.paint, personality: this.boss.personality, laneZ: BOT_ROSTER[0].laneZ }]
      : this.joy.duel ? BOT_ROSTER.filter((item) => item.id === this.joy.duel) : BOT_ROSTER.slice(0, this.pendingRace.opponents);
    for (const roster of field) {
      const vehicle = spawnVehicle(this.rapier, this.world, this.tuning, startX, startY, roster.laneZ, true);
      constrainPlanar(vehicle, roster.laneZ);
      const view = new VehicleView(this.tuning, roster.paint, this.save.cosmetics.wheels, this.liveQuality, { lamps: this.headlightsOn() });
      view.setDebug(this.showLines);
      this.view.scene.add(view.group);
      const pose = readPose(vehicle);
      const wheels = readWheelVisuals(vehicle);
      this.bots.push({
        id: roster.id,
        name: roster.name,
        mark: roster.mark,
        paint: roster.paint,
        steered: createSteered(roster.id, vehicle, this.tuning, roster.laneZ),
        line: createLineMemory(roster.laneZ),
        style: lineStyle(this.boss ? 'hard' : this.pendingRace.difficulty, roster.personality),
        profile: this.boss?.profile ?? applyPersonality(BOT_PROFILES[this.pendingRace.difficulty], roster.personality),
        personality: roster.personality,
        plan: this.boss || this.elimination ? 'steady' : rivalryOf(this.save, roster.id).plan,
        rushDelay: this.boss?.rushDelay ?? BOT_RUSH_DELAY[this.pendingRace.difficulty],
        powers: createPowers(this.powers.enabled),
        out: false,
        vehicle,
        view,
        run: createRun(roster.id, this.seed, this.run?.fuel.capacity ?? this.tuning.fuelCapacity, this.biome, 'race', this.pendingRace.distance),
        rush: createRush(rushEnabledForMode('race'), this.boss?.rule.startRush),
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

    const racing = this.bots.filter((bot) => !bot.out);
    if (racingLive) {
      stepPowers(this.powers, PHYSICS_DT);
      for (const bot of racing) stepPowers(bot.powers, PHYSICS_DT);
      if (!this.race.playerRevival.active && !this.race.playerFinished) this.tickItem();
    }
    const input = this.controls.snapshot();
    const playerLocked = this.race.phase === 'countdown' || this.race.playerRevival.active || this.race.playerFinished;
    const throttleTarget = playerLocked ? 0 : input.throttle;
    const brakeTarget = playerLocked ? 0 : input.brake;
    this.throttleApplied = damp(this.throttleApplied, throttleTarget, 15, PHYSICS_DT);
    this.brakeApplied = damp(this.brakeApplied, brakeTarget, 18, PHYSICS_DT);

    const wheel = this.wheel!;
    const field = [wheel, ...racing.map((bot) => bot.steered)];
    const racers = field.map((item) => item.racer);
    // A wreck, and everybody who is already over the line, is out of the way of the others.
    if (this.race.playerRevival.active || this.race.playerFinished) wheel.racer.lateral.guard = Math.max(wheel.racer.lateral.guard, 0.1);
    for (const bot of racing) if (bot.revival.active || bot.finished) bot.steered.racer.lateral.guard = Math.max(bot.steered.racer.lateral.guard, 0.1);
    this.driveActor(wheel, this.throttleApplied, this.brakeApplied, playerLocked ? 0 : this.steerWanted(input.steer), this.race.playerRevival.active, this.run.fuel, this.rush, this.powers);
    for (const bot of racing) {
      let steer = 0;
      if (!bot.finished && !bot.revival.active && racingLive) {
        const pose = readPose(bot.vehicle);
        // A boss keeps the pace it was tuned for. Everybody else races the player.
        const pace = this.boss || this.race.playerFinished ? 0 : racePace(bot.progress - this.run.distance);
        const share = bot.progress / this.race.config.distance;
        const profile = planProfile(pacedProfile(bot.profile, this.race.config.difficulty, pace), bot.plan, share);
        const terrain = observeTerrain(pose.x, profile.lookAhead, (x) =>
          this.ground(x),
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
            ...observeLanding(pose, bot.vehicle.body.linvel(), bot.vehicle.body.angvel().z, (x) => this.ground(x)),
            ...terrain,
          },
          bot.brain,
          PHYSICS_DT,
          this.seed,
          Number(bot.id.slice(-1)),
          this.simTime,
        );
        const way = steerRival(bot.style, bot.line, {
          self: bot.steered.racer, others: racers.filter((item) => item !== bot.steered.racer && item.lateral.guard <= 0), stones: this.stones, jumps: this.lineJumps,
          seed: this.seed, biome: this.biome, time: this.simTime, botIndex: Number(bot.id.slice(-1)),
        }, PHYSICS_DT);
        steer = way.steer;
        // Somebody is right in front and there is no way round yet: lift a little instead of pushing.
        bot.throttle = decision.throttle * (1 - way.ease * 0.7);
        bot.brake = decision.brake;
        bot.wantsRush = !planHoldsRush(bot.plan, share) && decideBotRush(bot.personality, this.race.config.difficulty, bot.rushReadyFor, {
          grounded: isGrounded(bot.vehicle),
          ...terrain,
        }, bot.rushDelay * (1 - pace * 0.6));
        if (botWantsPower(bot.powers, {
          grounded: isGrounded(bot.vehicle),
          slopeAhead: terrain.slope,
          fuelRatio: bot.run.fuel.fuel / Math.max(1, bot.run.fuel.capacity),
          trailing: bot.place >= racing.length + 1,
        })) usePower(bot.powers, { fuel: bot.run.fuel, rush: bot.rush });
      } else {
        bot.throttle = 0;
        bot.brake = 0;
        bot.wantsRush = false;
      }
      this.driveActor(bot.steered, bot.throttle, bot.brake, steer, bot.revival.active, bot.run.fuel, bot.rush, bot.powers);
    }

    this.simTime += PHYSICS_DT;
    for (const obstacle of this.obstacles) {
      const entry = this.obstacleBodies.get(obstacle.id);
      if (!entry || obstacle.kind !== 'ferry') continue;
      stepFerryBody(entry.body, obstacle, this.simTime);
      obstacle.y = ferryHeight(obstacle, this.simTime);
    }

    this.vehicle.controller.updateVehicle(PHYSICS_DT, this.rapier.QueryFilterFlags.EXCLUDE_DYNAMIC);
    for (const bot of racing) bot.vehicle.controller.updateVehicle(PHYSICS_DT, this.rapier.QueryFilterFlags.EXCLUDE_DYNAMIC);
    this.world.step();
    const touchdown = settleTouchdown(this.vehicle);
    for (const bot of racing) bot.touchdown = settleTouchdown(bot.vehicle);
    this.noteHits(contactStep(field, { place: this.place(), stones: this.stones, jumps: this.jumps, collide: racingLive }, this.tangled, PHYSICS_DT));
    clampVehicleSpeed(this.vehicle, rushSpeedCap(this.tuning.maxSpeed * powerDrive(this.powers).top * (1 + wheel.draft * DRAFT_TOP) + 3.2, this.rush));
    reacquireWheelContact(this.vehicle, this.ground(readPose(this.vehicle).x));
    for (const bot of racing) {
      clampVehicleSpeed(bot.vehicle, rushSpeedCap(this.tuning.maxSpeed * powerDrive(bot.powers).top * (1 + bot.steered.draft * DRAFT_TOP) + 3.2, bot.rush));
      reacquireWheelContact(bot.vehicle, this.ground(readPose(bot.vehicle).x));
    }

    this.prevPose = this.currPose;
    this.currPose = readPose(this.vehicle);
    this.prevWheels = this.currWheels;
    this.currWheels = readWheelVisuals(this.vehicle);
    for (const bot of racing) {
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
      this.landingFeel(pose, impact, touchdown?.perfect ?? false);
    }
    if (!grounded) this.lastLandVy = vy;
    this.wasGrounded = grounded;
    noteAirVelocity(this.run, vy);
    this.kickDust(this.vehicle, pose, this.throttleApplied);
    for (const bot of racing) this.kickDust(bot.vehicle, bot.currPose, bot.throttle);

    if (racingLive && !this.race.playerRevival.active) {
      const nearby = collectNearby(this.pickups, pose.x, pose.y, this.run.collectedIds, true, undefined, pose.z);
      if (nearby.coins || nearby.fuel) {
        applyPickupRewards(this.run, nearby.coins, nearby.fuel);
        this.audio.pickup(nearby.fuel ? 'fuel' : 'coin');
      }
      if (nearby.item) this.takeItem(nearby.item);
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
    for (const bot of racing) this.stepBotProgress(bot, racingLive);
    if (racingLive) this.tickDuel();
    if (racingLive) this.tickElimination();
    if (!this.elimination) this.tryFinishPlayer(pose.x);
    if (racingLive) this.tickPlaces();
    if (racingLive) this.tickFinalStretch();
    if (racingLive && !this.race.playerRevival.active) {
      this.crush(this.vehicle, pose, true);
      this.tickFlyover(pose);
    }
    for (const bot of racing) if (racingLive && !bot.revival.active) this.crush(bot.vehicle, bot.currPose, false);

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
      isGrounded(this.vehicle),
    );
    if (this.currPose) this.passPosts(this.currPose.x, travelSpeed(this.vehicle));
    if (this.currPose && this.race?.phase === 'running' && !this.race.playerRevival.active) this.trackPose(this.currPose);

    if (import.meta.env.DEV || this.showDebug) {
      (window as Window & { __SR?: unknown }).__SR = this.debugPayload(this.currPose ?? readPose(this.vehicle), isGrounded(this.vehicle), this.throttleApplied);
    }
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
        if (settled && before > 0 && place > before && !this.race.playerFinished) {
          this.audio.passed();
          this.rivalSays(this.bots.find((item) => item.id === ranked[i - 1]?.id), 'passes');
        }
        if (!settled || before <= 0 || place >= before || this.race.playerFinished) continue;
        awardRushOvertake(this.rush, this.run.distance, travelSpeed(this.vehicle));
        const moment = noteOvertake(this.moments, place, before, this.run.distance, ranked[i + 1]?.name ?? '');
        if (!moment) continue;
        this.audio.overtake();
        // Now and then the rival answers. The results keep the pass either way.
        this.momentLabel = '';
        this.rivalSays(this.bots.find((item) => item.id === ranked[i + 1]?.id), 'passed');
        if (!this.momentLabel) this.showMoment(moment.label);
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
    steered: Steered,
    throttle: number,
    brake: number,
    steer: number,
    frozen: boolean,
    fuel: FuelState,
    rush: RushState,
    powers: PowerState,
  ): void {
    const { vehicle } = steered;
    const side = steered.racer.lateral;
    const pose = readPose(vehicle);
    const surface = this.surfaceGrip(pose.x, vehicle === this.vehicle);
    const verge = vergeAt(steered, this.place());
    const grip = surface.grip * verge.grip;
    if (vehicle === this.vehicle && this.surface !== surface.id) {
      this.surface = surface.id;
      this.view?.particles.setColor(SURFACES[this.surface].particle);
    }
    if (frozen) {
      vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      vehicle.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      applyDrive(vehicle, 0, 0, PHYSICS_DT, surface.grip, surface.rolling);
      if (side.over > 0) side.over = Math.min(1, side.over + PHYSICS_DT * 3.5);
    } else {
      // Tyres that hold a bend have less left for the pedals.
      applyDrive(vehicle, side.spin > 0 ? 0 : throttle, brake, PHYSICS_DT, grip * (1 - side.slide * 0.3), surface.rolling * verge.rolling, {
        engine: rushEngineScale(rush) * powerDrive(powers).engine * (1 + steered.draft * DRAFT_ENGINE),
        top: rushTopScale(rush) * powerDrive(powers).top * (1 + steered.draft * DRAFT_TOP),
        air: rushAirScale(rush),
        fuelled: fuel.fuel > 0,
      });
      if (vehicle === this.vehicle) this.steerPlayer(steered, steer, grip);
      else steerStep(steered, steer, { place: this.place(), grip, assist: 1, rate: 9 }, PHYSICS_DT);
    }
    constrainPlanar(vehicle, side.z);
  }

  private steerPlayer(steered: Steered, steer: number, grip: number): void {
    const { steerAssist, steerSensitivity } = this.save.settings;
    steerStep(steered, steer, { place: this.place(), grip, assist: steerAssist ? 1 : 0, rate: 9 * steerSensitivity }, PHYSICS_DT);
  }

  private steerWanted(steer: number): number {
    return steer * Math.min(1, 0.35 + 0.65 * this.save.settings.steerSensitivity);
  }

  /** What contact looks, sounds, and feels like. The speeds are already settled. Nobody is ever paid for it. */
  private noteHits(hits: Hit[]): void {
    for (const hit of hits) {
      for (const id of hit.rolled) this.thrown.add(id);
      const own = hit.a === 'player' || hit.b === 'player';
      const at = own ? this.wheel : this.bots.find((bot) => bot.id === hit.a)?.steered;
      if (!at) continue;
      const { x, y, lateral } = at.racer;
      if (own || Math.abs(x - this.wheel!.racer.x) < 30) this.puff(x, y, Math.round(Math.min(12, 2 + hit.speed)), 2 + hit.speed * 0.3, lateral.z);
      if (!own) continue;
      this.contacts += 1;
      this.audio.contact(Math.min(1, hit.speed / 12), hit.kind === 'stone');
      this.follow?.addLanding(hit.speed * 0.9);
      this.haptics.pulse(Math.min(1, hit.speed / 10), 120);
      if (hit.spun.includes('player')) this.showMoment(hit.kind === 'stone' ? 'Hit a boulder!' : 'Spun round!');
    }
  }

  private tookFall(id: string): boolean {
    if (!this.thrown.delete(id)) return false;
    const side = (id === 'player' ? this.wheel : this.bots.find((bot) => bot.id === id)?.steered)?.racer.lateral;
    if (side) side.over = 0.01;
    return true;
  }

  private updatePlayerRevival(pose: VehiclePose): void {
    if (!this.race || !this.run || !this.vehicle) return;
    if (this.race.playerFinished || this.run.ended) return;
    const ready = tickRevival(this.race.playerRevival, PHYSICS_DT);
    if (ready) {
      this.respawnActor(this.vehicle, this.run.distance, this.run.fuel);
      completeRevival(this.race.playerRevival);
      clearAirState(this.run);
      noteRushRevival(this.rush, this.run.distance);
      const recovery = noteRecovery(this.moments, this.run.distance);
      if (recovery) this.showMoment(recovery.label);
      this.snapRaceCamera();
      return;
    }
    if (this.race.playerRevival.active) {
      this.recoverFallenRacer(this.vehicle, this.run.distance, this.run.fuel, true);
      return;
    }
    if (this.race.phase !== 'running' && this.race.phase !== 'settling') return;
    const fell = this.tookFall('player');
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
    }) ?? (fell ? 'rollover' as const : null);
    if (reason && powersOnWreck(this.powers)) {
      this.respawnActor(this.vehicle, this.run.distance, this.run.fuel);
      this.rollOn(this.vehicle, this.race.playerRevival);
      clearAirState(this.run);
      this.showMoment('Shield saved you');
      this.snapRaceCamera();
      return;
    }
    if (reason) {
      beginRevival(this.race.playerRevival, reason);
      clearAirState(this.run);
      if (reason === 'rollover' || reason === 'crash') {
        this.wreckFeel(pose, true);
        this.rivalSays(this.nearestRival(RIVAL_EARSHOT), 'seesWreck');
      }
      if (reason === 'crash' || reason === 'invalid') {
        this.recoverFallenRacer(this.vehicle, this.run.distance, this.run.fuel, true);
      }
    }
  }

  private stepBotProgress(bot: BotActor, racingLive: boolean): void {
    if (!this.race || bot.finished || bot.dnf) return;
    const pose = bot.currPose;
    if (racingLive && !bot.revival.active) {
      const nearby = collectNearby(this.pickups, pose.x, pose.y, bot.collectedIds, false, undefined, pose.z);
      if (nearby.fuel) addFuel(bot.run.fuel, nearby.fuel);
      if (nearby.item) pickPower(bot.powers, nearby.item);
    }
    if (racingLive) this.stepBotRush(bot);
    bot.progress = updateTrackProgress(bot.progress, pose.x);
    const ready = tickRevival(bot.revival, PHYSICS_DT);
    if (ready) {
      this.respawnActor(bot.vehicle, bot.progress, bot.run.fuel);
      completeRevival(bot.revival);
      clearAirState(bot.run);
      noteRushRevival(bot.rush, bot.progress);
      bot.currPose = readPose(bot.vehicle);
      return;
    }
    if (bot.revival.active) {
      this.recoverFallenRacer(bot.vehicle, bot.progress, bot.run.fuel, false);
      bot.currPose = readPose(bot.vehicle);
      return;
    }
    if (racingLive) {
      const fell = this.tookFall(bot.id);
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
      }) ?? (fell ? 'rollover' as const : null);
      if (reason && powersOnWreck(bot.powers)) {
        this.respawnActor(bot.vehicle, bot.progress, bot.run.fuel);
        this.rollOn(bot.vehicle, bot.revival);
        clearAirState(bot.run);
        bot.currPose = readPose(bot.vehicle);
      } else if (reason) {
        beginRevival(bot.revival, reason);
        clearAirState(bot.run);
        if ((reason === 'rollover' || reason === 'crash') && Math.abs(bot.progress - (this.run?.distance ?? 0)) < RIVAL_EARSHOT) {
          this.wreckFeel(pose, false);
          this.rivalSays(bot, 'wrecks');
        }
        if (reason === 'crash' || reason === 'invalid') {
          this.recoverFallenRacer(bot.vehicle, bot.progress, bot.run.fuel, false);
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
      maxSpeed: goalPace(this.tuning),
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

  private respawnActor(vehicle: VehicleHandles, progress: number, fuel: FuelState, refill = true): void {
    let x = safeRespawnX(progress, this.seed, this.biome, this.mode, this.route?.road ?? null);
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
      this.route?.road ?? null,
    );
    const all = [this.wheel, ...this.bots.map((bot) => bot.steered)];
    const own = all.find((item) => item?.vehicle === vehicle) ?? null;
    let z = 0;
    if (own) {
      const others = all.flatMap((item) => (item && item !== own ? [item.racer] : []));
      z = freeLine(x, own.racer.lateral.z, own.racer.handling.halfWidth, others, this.stones, this.place());
      resetLateral(own.racer.lateral, z, CONTACT_GUARD);
      own.wheel = 0;
      own.draft = 0;
    }
    resetVehicle(vehicle, x, y, z);
    constrainPlanar(vehicle, z);
    if (refill && fuel.fuel < RACE_FUEL_FLOOR) fuel.fuel = Math.min(fuel.capacity, RACE_FUEL_FLOOR);
  }

  private recoverFallenRacer(
    vehicle: VehicleHandles,
    progress: number,
    fuel: FuelState,
    snapCamera: boolean,
  ): boolean {
    const pose = readPose(vehicle);
    const terrainY = this.ground(pose.x);
    if (!poseIsInvalid(pose.x, pose.y, pose.z) && !racerBelowTrack(pose.y, terrainY)) return false;
    this.respawnActor(vehicle, progress, fuel);
    if (snapCamera) this.snapRaceCamera();
    return true;
  }

  private snapRaceCamera(): void {
    if (!this.vehicle || !this.follow) return;
    const pose = readPose(this.vehicle);
    this.follow.snap(pose.x, pose.y, this.ground(pose.x));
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
      noteRunBests(this.save, this.runBests()),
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
    const ending = bestMoment(finalMoments(this.moments));
    if (ending) offerClip(this.track, ending, postcardScore(ending), null, true);
    const withStories = recordRivalStories(settled, standings, Boolean(this.joy.rematch));
    const rivalry = settleRivalries(withStories, standings, { rematch: Boolean(this.joy.rematch), duel: this.joy.duel ?? null });
    const joy = this.settleJoyProgress(rivalry.save, Boolean(player?.finished));
    // An activity brings its own race setup. The one the player picked for Bot Race stays theirs.
    this.save = this.joy.keepRaceConfig ? { ...joy.save, raceConfig: this.joy.keepRaceConfig } : joy.save;
    this.audio.finish(player?.place === 1);
    this.events.onRunEnd({
      ...result,
      ...joy.result,
      moments: finalMoments(this.moments),
      rivalNote: raceRivalLine(this.save, standings),
      rivalries: rivalry.changes,
      duel: this.joy.duel ?? undefined,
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
    this.view?.setMarks([], 0, this.biome, this.mode);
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

/** Seconds between two lines from rivals. */
const RIVAL_TALK_GAP = 7;
/** Metres within which a rival sees a wreck, or is seen in one. */
const RIVAL_EARSHOT = 45;
const FINAL_STRETCH = 150;
const FINAL_STRETCH_GAP = 15;
/** Metres between two vehicles that make a jump over a rival. */
const FLYOVER_HEIGHT = 1.5;
/** Rush for a jump over an obstacle or a rival. */
const CLOSE_CALL_RUSH = 10;
const NOTHING_NEAR: ReturnType<typeof collectNearby> = { coins: 0, fuel: 0, item: null };

export function chunkLength(): number {
  return CHUNK_LENGTH;
}

export { surfaceAt };
