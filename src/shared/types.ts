export type ScreenId =
  | 'boot'
  | 'menu'
  | 'maps'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'results'
  | 'garage'
  | 'settings'
  | 'error';

export type QualityPreset = 'low' | 'medium' | 'high';

export type VehicleId = 'ridge-runner' | 'summit-buggy' | 'peak-hauler';

export type UpgradeId = 'engine' | 'grip' | 'suspension' | 'fuel';

export type BiomeId = 'countryside' | 'desert' | 'snow';

export type ModeId = 'adventure' | 'challenge' | 'time-trial';

export type PaintId = 'stock' | 'ember' | 'tide' | 'moss';

export type WheelStyleId = 'stock' | 'rally' | 'heavy';

export type ControlLayout = 'standard' | 'arrows';

export type Medal = 'none' | 'bronze' | 'silver' | 'gold';

export type RunEndReason = 'fuel' | 'rollover' | 'crash' | 'finish';

export type VehicleArchetype = 'jeep' | 'buggy' | 'crawler';

export interface UpgradeLevels {
  engine: number;
  grip: number;
  suspension: number;
  fuel: number;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  effectsVolume: number;
  mute: boolean;
  quality: QualityPreset;
  cameraShake: boolean;
  reducedMotion: boolean;
  controlLayout: ControlLayout;
}

export interface CosmeticState {
  paint: PaintId;
  wheels: WheelStyleId;
  unlockedPaints: PaintId[];
  unlockedWheels: WheelStyleId[];
}

export interface ModeRecord {
  bestDistance: number;
  bestTime: number | null;
  medal: Medal;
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
}

export interface HudSnapshot {
  speedKph: number;
  fuel: number;
  fuelCapacity: number;
  distance: number;
  coins: number;
  currency: number;
  airtime: number;
  flips: number;
  fps: number;
  bestDistance: number;
  elapsed: number;
  stuntLabel: string;
  mode: ModeId;
  biome: BiomeId;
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
  totalAward: number;
  bestDistance: number;
  newBest: boolean;
  elapsed: number;
  medal: Medal;
  mode: ModeId;
  biome: BiomeId;
  cleanLandings: number;
  flips: number;
  newAchievements: string[];
}

export interface InputState {
  throttle: number;
  brake: number;
}

export interface PerfSnapshot {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  chunks: number;
  bodies: number;
}

export interface GameEvents {
  onHud: (hud: HudSnapshot) => void;
  onRunEnd: (result: RunResult) => void;
  onPauseRequest: () => void;
  onPerf?: (perf: PerfSnapshot) => void;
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
