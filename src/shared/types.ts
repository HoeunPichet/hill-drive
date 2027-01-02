export type ScreenId =
  | 'boot'
  | 'menu'
  | 'play'
  | 'special'
  | 'maps'
  | 'career'
  | 'passport'
  | 'records'
  | 'race'
  | 'championship'
  | 'festival'
  | 'expedition'
  | 'contracts'
  | 'lab'
  | 'mastery'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'results'
  | 'garage'
  | 'settings'
  | 'error';

export type QualityPreset = 'low' | 'medium' | 'high';

export type VehicleId =
  | 'ridge-runner'
  | 'summit-buggy'
  | 'peak-hauler'
  | 'rally-car'
  | 'monster-truck'
  | 'dirt-bike'
  | 'adventure-bike'
  | 'modern-rally'
  | 'adventure-suv'
  | 'performance-pickup'
  | 'electric-offroader';

export type UpgradeId = 'engine' | 'grip' | 'suspension' | 'brakes' | 'fuel';

export type BiomeId = 'countryside' | 'desert' | 'snow' | 'jungle' | 'volcanic';

export type ModeId = 'adventure' | 'challenge' | 'time-trial' | 'practice' | 'race';

export type RaceDifficulty = 'easy' | 'medium' | 'hard';

export type PaintId = 'stock' | 'ember' | 'tide' | 'moss' | 'sand' | 'night' | 'ridge' | 'dusk' | 'volt'
  | 'drover' | 'mirage' | 'glacier' | 'thorn' | 'cinder' | 'aurum';

export type WheelStyleId = 'stock' | 'rally' | 'heavy' | 'knobby';

export type AccessoryId = 'none' | 'rack' | 'spare' | 'banner' | 'totem';

export type HelmetId = 'trail' | 'ember' | 'night';

export type OutfitId = 'ranger' | 'rally' | 'dusk';

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export type TimeOfDaySetting = TimeOfDay | 'seeded';

export type ControlLayout = 'standard' | 'arrows';

export type Medal = 'none' | 'bronze' | 'silver' | 'gold';

export type RunEndReason = 'fuel' | 'rollover' | 'crash' | 'finish';

export type VehicleArchetype =
  | 'jeep'
  | 'buggy'
  | 'crawler'
  | 'rally'
  | 'monster'
  | 'bike'
  | 'adventure-bike'
  | 'modern'
  | 'suv'
  | 'pickup'
  | 'electric';

export type TuningPreset = 'balanced' | 'climbing' | 'speed';

export type SurfaceId = 'grass' | 'sand' | 'ice' | 'mud' | 'rock';

export type CareerTier = 'introductory' | 'intermediate' | 'advanced';

export type CareerObjective = 'finish' | 'distance' | 'landings' | 'fuel' | 'time';

export interface UpgradeLevels {
  engine: number;
  grip: number;
  suspension: number;
  brakes: number;
  fuel: number;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  effectsVolume: number;
  mute: boolean;
  quality: QualityPreset;
  adaptiveQuality: boolean;
  cameraShake: boolean;
  /** Phone vibration and gamepad rumble on landings, wrecks and Rush. */
  vibration: boolean;
  reducedMotion: boolean;
  controlLayout: ControlLayout;
  /** How quickly and how far the wheel turns, 0.6 to 1.4. */
  steerSensitivity: number;
  /** A released wheel follows the road by itself. */
  steerAssist: boolean;
  touchScale: number;
  tutorialSeen: boolean;
  tutorialSkipped: boolean;
}

export interface CosmeticState {
  /** Paint of every vehicle that has no paint of its own. */
  paint: PaintId;
  vehiclePaints: Partial<Record<VehicleId, PaintId>>;
  wheels: WheelStyleId;
  accessory: AccessoryId;
  unlockedPaints: PaintId[];
  unlockedWheels: WheelStyleId[];
  unlockedAccessories: AccessoryId[];
}

export interface DriverState {
  helmet: HelmetId;
  outfit: OutfitId;
  unlockedHelmets: HelmetId[];
  unlockedOutfits: OutfitId[];
}

export interface ChampionshipEvent {
  id: string;
  name: string;
  biome: BiomeId;
  distance: number;
  seedSalt: number;
}

export interface ChampionshipRacer {
  id: string;
  name: string;
  points: number;
  wins: number;
  finishTimeSum: number;
  completed: number;
  dnf: number;
}

export interface ChampionshipStandingRow {
  id: string;
  name: string;
  place: number;
  finishTime: number | null;
  finished: boolean;
  dnf: boolean;
}

export interface ChampionshipResult {
  eventId: string;
  runId: string;
  standings: ChampionshipStandingRow[];
}

export interface ChampionshipState {
  status: 'idle' | 'active' | 'complete';
  seriesId: string;
  eventIndex: number;
  vehicleId: VehicleId;
  difficulty: RaceDifficulty;
  events: ChampionshipEvent[];
  results: ChampionshipResult[];
  standings: ChampionshipRacer[];
  settledRunIds: string[];
  trophyAwarded: boolean;
}

export interface ModeRecord {
  bestDistance: number;
  bestTime: number | null;
  medal: Medal;
}

export interface CareerProgress {
  completed: string[];
  medals: Record<string, Medal>;
  best: Record<string, { distance: number; time: number | null }>;
  claimed: string[];
}

export interface VehicleMastery {
  runs: number;
  finishes: number;
  bestDistance: number;
}

export interface LocalStats {
  bestFlips: number;
  bestCleanLandings: number;
  bestStuntChains: number;
  /** Highest Flow and most coins of one run, so the achievements for them can show progress. */
  bestFlow: number;
  bestCoins: number;
  totalRuns: number;
}

export interface RaceConfig {
  difficulty: RaceDifficulty;
  distance: number;
  opponents: number;
  biome: BiomeId;
  vehicleId: VehicleId;
}

export interface LastPlay {
  mode: ModeId;
  biome: BiomeId;
  vehicleId: VehicleId;
}

export interface RacePreset {
  id: string;
  name: string;
  config: RaceConfig;
}

export interface RaceStats {
  races: number;
  wins: number;
  losses: number;
  podiums: number;
  lastPlace: number;
  lastRevivals: number;
  bestTimes: Record<string, number>;
}

export interface RaceHudRacer {
  id: string;
  name: string;
  mark: string;
  progress: number;
  remaining: number;
  finished: boolean;
  reviving: boolean;
  rushing: boolean;
  isPlayer: boolean;
}

export interface RaceStandingResult {
  id: string;
  name: string;
  mark: string;
  place: number;
  finishTime: number | null;
  finished: boolean;
  dnf: boolean;
  revivals: number;
  isPlayer: boolean;
  progress: number;
}

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  pitch: number;
  /** Place across the road, in runs that are steered. Older ghosts have none and drive in the middle. */
  z?: number;
}

export interface GhostRecording {
  version: number;
  generatorVersion: number;
  seed: number;
  biome: BiomeId;
  mode: ModeId;
  vehicleId: VehicleId;
  tuning: TuningPreset;
  samples: GhostSample[];
}

export interface SaveData {
  version: number;
  currency: number;
  upgrades: UpgradeLevels;
  unlockedVehicles: VehicleId[];
  selectedVehicle: VehicleId;
  bestDistance: number;
  settings: GameSettings;
  lastSettledRunId: string | null;
  selectedBiome: BiomeId;
  selectedMode: ModeId;
  unlockedBiomes: BiomeId[];
  cosmetics: CosmeticState;
  records: Record<string, ModeRecord>;
  achievements: string[];
  tuningPreset: TuningPreset;
  selectedChallenge: string | null;
  career: CareerProgress;
  mastery: Record<string, VehicleMastery>;
  ghosts: Record<string, GhostRecording>;
  selectedRotationDate: string | null;
  rotationClaimed: string[];
  selectedWeeklyKey: string | null;
  weeklyClaimed: string[];
  stats: LocalStats;
  customChallenges: CustomChallenge[];
  selectedCustomId: string | null;
  raceConfig: RaceConfig;
  raceStats: RaceStats;
  lastPlay: LastPlay | null;
  lastRaceSeed: number | null;
  racePresets: RacePreset[];
  championship: ChampionshipState;
  driver: DriverState;
  timeOfDay: TimeOfDaySetting;
  headlights: boolean;
  trophies: string[];
  joy: import('../game/joy/state').JoyState;
  uncharted: import('../game/uncharted/state').UnchartedState;
  legends: import('../game/legends/state').LegendsState;
}

export interface CustomChallenge {
  id: string;
  name: string;
  biome: BiomeId;
  mode: ModeId;
  seed: number;
}

export interface HudSnapshot {
  /** This run has a steering wheel. */
  steered: boolean;
  /** Pulled along by the calm air behind somebody. */
  drafting: boolean;
  speedKph: number;
  fuel: number;
  fuelCapacity: number;
  distance: number;
  coins: number;
  currency: number;
  airtime: number;
  flips: number;
  cleanLandings: number;
  fps: number;
  bestDistance: number;
  elapsed: number;
  stuntLabel: string;
  stuntChains: number;
  ghostVisible: boolean;
  ghostDelta: string;
  cargo: number;
  cargoTracked: boolean;
  /** Rules of a special mode, or null in every other run. */
  special: import('../game/specials/types').SpecialHud | null;
  /** Arcade items, or null where there are none. */
  power: { held: import('../game/specials/powerups').PowerUpKind | null; active: { kind: import('../game/specials/powerups').PowerUpKind; share: number }[] } | null;
  /** A route choice that waits while the road goes on. */
  /** An open fork. `hidden` names the roads the river stone map marks. */
  fork: { metres: number; hidden: import('../game/uncharted/state').RouteChoice[] } | null;
  theme: string;
  /** Wear of an expedition vehicle, or null outside an expedition. */
  wear: number | null;
  replay: boolean;
  route: import('../game/uncharted/state').RouteChoice | null;
  contractLabel: string;
  junctionOpen: boolean;
  /** An endless activity has met its target, so the player may stop here. Empty until then. */
  targetMet: string;
  mode: ModeId;
  biome: BiomeId;
  surface: SurfaceId;
  weather: string;
  weatherEffect: string;
  flow: number;
  flowLabel: string;
  rush: number;
  rushReady: boolean;
  rushActive: boolean;
  rushRemaining: number;
  rushLabel: string;
  rushEnabled: boolean;
  abilityEnabled: boolean;
  abilityName: string;
  abilityEnergy: number;
  abilityActive: boolean;
  abilityRemaining: number;
  abilityReady: boolean;
  eventWarning: string;
  momentLabel: string;
  /** The next or current trail goal. */
  goal: import('../game/joy/goals').GoalHud | null;
  /** Seconds to the racer ahead and behind, or null when there is none. */
  gapAhead: number | null;
  gapBehind: number | null;
  personality: string;
  objective: string;
  hint: string;
  quality: QualityPreset;
  /** Metres to the finish gate, or 0 on an endless run. */
  finishDistance: number;
  racePlace: number;
  raceField: number;
  raceRemaining: number;
  raceCountdown: string;
  raceRevival: number;
  racePhase: string;
  raceRacers: RaceHudRacer[];
}

export interface RunResult {
  runId: string;
  reason: RunEndReason;
  distance: number;
  coinsCollected: number;
  airtimeBonus: number;
  flipBonus: number;
  distanceBonus: number;
  landingBonus: number;
  stuntBonus: number;
  flowBonus: number;
  goalBonus: number;
  /** Coins for the medal of a timed finish. */
  medalBonus?: number;
  /** Coins held back because this course was already driven in this vehicle and the run was no better. */
  repeatCut?: number;
  /** Hard landings that kept a fast enough Career run from gold. */
  goldNeedsSoft?: number;
  /** Longest drive anywhere, when it was not on this map with this vehicle. */
  longestElsewhere?: number;
  /** Times to beat on this course in this vehicle. */
  medalLimits?: { gold: number; silver: number; bronze: number };
  /** Clock at each quarter of a timed course, and the gap to the best run before this one. */
  splits?: { share: number; time: number; delta: number | null }[];
  /** Coins of the Summit Cup, paid with the last race of a won series. */
  cupBonus?: number;
  careerBonus: number;
  rotationBonus: number;
  weeklyBonus: number;
  totalAward: number;
  bestDistance: number;
  bestTime: number | null;
  newBest: boolean;
  elapsed: number;
  flowPeak: number;
  medal: Medal;
  mode: ModeId;
  biome: BiomeId;
  cleanLandings: number;
  flips: number;
  stuntChains: number;
  fuelLeft: number;
  cargo?: number;
  cargoTracked?: boolean;
  newAchievements: string[];
  challengeId: string | null;
  challengeComplete: boolean;
  practice: boolean;
  objectiveProgress: string;
  racePlace?: number;
  raceField?: number;
  raceDifficulty?: RaceDifficulty;
  raceDistance?: number;
  raceRevivals?: number;
  raceStandings?: RaceStandingResult[];
  raceBestTime?: number | null;
  raceNewBest?: boolean;
  moments?: import('../game/joy/state').LegendaryMoment[];
  rivalNote?: string;
  encounterKinds?: import('../game/joy/state').EncounterKind[];
  /** Trail goals of this run. */
  goals?: { cleared: number; attempted: number; bestStreak: number };
  rushes?: number;
  /** What this run did for the Festival activity or Expedition stage it was started for. */
  activity?: { kind: 'festival' | 'expedition' | 'contract' | 'mastery' | 'lab'; cleared: boolean; coins: number; finishedAll: boolean; detail?: string };
  newJoyRewards?: string[];
  special?: import('../game/specials/types').SpecialResult;
  /** Theme of a free ridge and the longest drive on any ridge with it. */
  theme?: { id: import('../game/joy/themes').ThemeId; name: string; best: number; newBest: boolean };
  /** Ids of places found for the first time. */
  secretsFound?: string[];
  coach?: import('../game/uncharted/coach').CoachReport;
  /** Set while the best moment of this run can be watched again. */
  replay?: { label: string };
  /** Id of the postcard this run added to the album. */
  postcard?: string;
  rivalries?: import('../game/legends/rivalry').RivalryChange[];
  /** The rival of a one-against-one race. */
  duel?: string;
  festivalMedal?: { medal: Medal; better: boolean };
}

export interface InputState {
  throttle: number;
  brake: number;
  rush: boolean;
  ability: boolean;
  /** -1 left to 1 right. Always 0 in Classic Hill Climb. */
  steer: number;
}

export interface PerfSnapshot {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  chunks: number;
  bodies: number;
  quality: QualityPreset;
}

export interface DebugSnapshot {
  seed: number;
  x: number;
  y: number;
  terrain: number;
  slope: number;
  chunk: number;
  biome: string;
  mode: string;
  surface: string;
  clearance: number;
  speed: number;
  slip: number;
  grounded: number;
  suspension: number[];
  contacts: boolean[];
  weather: string;
  flow: number;
  geometries: number;
  textures: number;
  courseOk: boolean;
  obstacle: string;
  course: string;
  bots: string;
  revival: string;
}

export interface GameEvents {
  onHud: (hud: HudSnapshot) => void;
  onRunEnd: (result: RunResult) => void;
  onPauseRequest: () => void;
  onRestartRequest?: () => void;
  onPerf?: (perf: PerfSnapshot) => void;
  onDebug?: (debug: DebugSnapshot) => void;
  onQuality?: (quality: QualityPreset) => void;
}

export interface VehicleTuning {
  id: VehicleId;
  name: string;
  archetype: VehicleArchetype;
  blurb: string;
  mass: number;
  engineForce: number;
  brakeForce: number;
  reverseForce: number;
  frictionSlip: number;
  suspensionStiffness: number;
  suspensionCompression: number;
  suspensionRelaxation: number;
  suspensionRest: number;
  maxSuspensionTravel: number;
  maxSuspensionForce: number;
  airTorque: number;
  wheelRadius: number;
  halfExtents: { x: number; y: number; z: number };
  comOffsetY: number;
  fuelCapacity: number;
  fuelBurnRate: number;
  unlockCost: number;
  maxSpeed: number;
  color: number;
  accent: number;
  wheelCount: 2 | 4;
  vehicleClass: 'trail' | 'bike' | 'modern';
}

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  blurb: string;
  seedSalt: number;
  maxSlope: number;
  hillAmp: number;
  roughness: number;
  grip: number;
  unlockDistance: number;
  skyTop: number;
  skyBottom: number;
  fog: number;
  grass: [number, number, number];
  dirt: number;
  decorTrunk: number;
  decorLeaf: number;
}

export interface ModeDefinition {
  id: ModeId;
  name: string;
  blurb: string;
  finishDistance: number | null;
  goldTime: number | null;
  silverTime: number | null;
  bronzeTime: number | null;
}

export interface SurfaceProfile {
  id: SurfaceId;
  name: string;
  grip: number;
  rolling: number;
  color: [number, number, number];
  particle: number;
}

export interface CareerChallenge {
  id: string;
  name: string;
  blurb: string;
  tier: CareerTier;
  biome: BiomeId;
  mode: ModeId;
  seed: number;
  finishDistance: number | null;
  objective: CareerObjective;
  target: number;
  bronze: number;
  silver: number;
  gold: number;
  reward: number;
  requires: string | null;
}
