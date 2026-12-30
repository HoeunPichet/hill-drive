export type ScreenId =
  | 'boot'
  | 'menu'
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

export type RunEndReason = 'fuel' | 'rollover' | 'crash';

export interface UpgradeLevels {
  engine: number;
  grip: number;
  suspension: number;
  fuel: number;
}

export interface GameSettings {
  masterVolume: number;
  mute: boolean;
  quality: QualityPreset;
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
}

export interface RunResult {
  runId: string;
  reason: RunEndReason;
  distance: number;
  coinsCollected: number;
  airtimeBonus: number;
  flipBonus: number;
  distanceBonus: number;
  totalAward: number;
  bestDistance: number;
  newBest: boolean;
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
  color: number;
  accent: number;
}
