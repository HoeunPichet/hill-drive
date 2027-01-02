import type { BiomeId, ModeId, SaveData, VehicleId } from '../../shared/types';
import { courseSeedFrom } from '../joy/seeds';
import { unchartedOf } from './state';

export type ContractId =
  | 'fuel-crisis'
  | 'giant-leap'
  | 'perfect-driver'
  | 'mountain-rescue'
  | 'fragile-cargo'
  | 'storm-escape'
  | 'collector'
  | 'against-all-odds'
  | 'night-expedition'
  | 'survivor';

export type ContractGoal = 'fuel' | 'leap' | 'landings' | 'finish' | 'cargo' | 'weather' | 'coins' | 'stock' | 'night' | 'survive';

export interface ContractDef {
  id: ContractId;
  title: string;
  blurb: string;
  instructions: string;
  mode: ModeId;
  biome: BiomeId;
  seed: number;
  coins: number;
  goal: ContractGoal;
  need: number;
  /** Prototype contracts ship first. Later ones stay hidden until playtesting accepts the first three. */
  released: boolean;
  vehicleId?: VehicleId;
  night?: boolean;
  /** Share of the tank at the start line. Fuel Crisis uses a short tank. */
  startFuelRatio?: number;
  skipFuelPickups?: boolean;
  forceWeather?: 'gust' | 'haze';
  cargoNeed?: number;
  stock?: boolean;
  /** Seconds to the gate. */
  timeLimit?: number;
}

export interface ContractProof {
  finished: boolean;
  fuelLeft: number;
  fuelCapacity: number;
  cleanLandings: number;
  peakAir: number;
  coins: number;
  distance: number;
  elapsed: number;
  hardLandings: number;
  cargo: number;
  vehicleId: VehicleId;
  biome: BiomeId;
  mode: ModeId;
  weather: string;
  night: boolean;
}

export const CONTRACT_COIN_CAP = 240;

export const CONTRACTS: ContractDef[] = [
  {
    id: 'fuel-crisis',
    title: 'Fuel Crisis',
    blurb: 'Reach the gate with the tank still alive.',
    instructions: 'Start with a short tank and no fuel cans. Coast the flats and finish with at least 12 fuel.',
    mode: 'challenge',
    biome: 'countryside',
    seed: 15011,
    coins: 140,
    goal: 'fuel',
    need: 12,
    released: true,
    startFuelRatio: 0.56,
    skipFuelPickups: true,
  },
  {
    id: 'giant-leap',
    title: 'Giant Leap',
    blurb: 'Find air, then bring it home.',
    instructions: 'Stay airborne for at least 0.7 s in one jump. Rush into the ramp helps, then finish the course.',
    mode: 'challenge',
    biome: 'countryside',
    seed: 15029,
    coins: 160,
    goal: 'leap',
    need: 0.7,
    released: true,
  },
  {
    id: 'perfect-driver',
    title: 'Perfect Driver',
    blurb: 'Clean landings, then the gate.',
    instructions: 'Finish with at least three clean landings. Jump, then put every wheel down together with the nose along the slope. Tap Brake in the air to lower the nose.',
    mode: 'challenge',
    biome: 'countryside',
    seed: 15047,
    coins: 170,
    goal: 'landings',
    need: 3,
    released: true,
  },
  {
    id: 'mountain-rescue',
    title: 'Mountain Rescue',
    blurb: 'Get the ridge done before the weather turns.',
    instructions: 'Finish the snow course in the haze with cargo at 70 or better.',
    mode: 'challenge',
    biome: 'snow',
    seed: 15061,
    coins: 180,
    goal: 'weather',
    need: 1,
    released: true,
    forceWeather: 'haze',
    cargoNeed: 70,
  },
  {
    id: 'fragile-cargo',
    title: 'Fragile Cargo',
    blurb: 'The crate hates hard landings.',
    instructions: 'Finish with cargo integrity of at least 85. One hard landing fails the job.',
    mode: 'challenge',
    biome: 'desert',
    seed: 15073,
    coins: 190,
    goal: 'cargo',
    need: 85,
    released: true,
  },
  {
    id: 'storm-escape',
    title: 'Storm Escape',
    blurb: 'Drive through the weather, not around the finish.',
    instructions: 'Finish a course that shows gusts or haze.',
    mode: 'challenge',
    biome: 'jungle',
    seed: 15089,
    coins: 170,
    goal: 'weather',
    need: 1,
    released: true,
    forceWeather: 'haze',
  },
  {
    id: 'collector',
    title: 'Collector',
    blurb: 'The ridge is paying in coins.',
    instructions: 'Collect at least 30 coins and finish within 23.5 s.',
    mode: 'challenge',
    biome: 'countryside',
    seed: 15101,
    coins: 130,
    goal: 'coins',
    need: 30,
    released: true,
    timeLimit: 23.5,
  },
  {
    id: 'against-all-odds',
    title: 'Against All Odds',
    blurb: 'The starter jeep, no excuses.',
    instructions: 'Finish the Hill Challenge within 23.5 s in a stock Trail Jeep, with no upgrades.',
    mode: 'challenge',
    biome: 'countryside',
    seed: 15113,
    coins: 150,
    goal: 'stock',
    need: 1,
    released: true,
    vehicleId: 'ridge-runner',
    stock: true,
    timeLimit: 23.5,
  },
  {
    id: 'night-expedition',
    title: 'Night Expedition',
    blurb: 'Headlights on. Gate still counts.',
    instructions: 'Finish the Hill Challenge at night.',
    mode: 'challenge',
    biome: 'countryside',
    seed: 15127,
    coins: 160,
    goal: 'night',
    need: 1,
    released: true,
    night: true,
  },
  {
    id: 'survivor',
    title: 'Survivor',
    blurb: 'Stay on the ridge until the tank says otherwise.',
    instructions: 'Drive 1,500 m in Endless Adventure. Save fuel on the flats.',
    mode: 'adventure',
    biome: 'countryside',
    seed: 15139,
    coins: 190,
    goal: 'survive',
    need: 1500,
    released: true,
  },
];

const BY_ID = new Map(CONTRACTS.map((item) => [item.id, item]));

export function contractById(id: string | null | undefined): ContractDef | null {
  if (!id) return null;
  return BY_ID.get(id as ContractId) ?? null;
}

export function releasedContracts(): ContractDef[] {
  return CONTRACTS.filter((item) => item.released);
}

export function contractSeed(def: ContractDef): number {
  return courseSeedFrom(def.seed, def.biome, def.mode);
}

export function contractEligible(save: SaveData, def: ContractDef, vehicleId: VehicleId): { ok: true } | { ok: false; error: string } {
  if (!save.unlockedBiomes.includes(def.biome) && def.biome !== 'countryside') {
    return { ok: false, error: `Unlock ${def.biome} before taking this contract.` };
  }
  if (!save.unlockedVehicles.includes(vehicleId)) return { ok: false, error: 'Unlock that vehicle first.' };
  if (def.vehicleId && def.vehicleId !== vehicleId) return { ok: false, error: 'This contract needs the listed vehicle.' };
  return { ok: true };
}

export interface ContractStatus {
  have: number;
  need: number;
  label: string;
  cleared: boolean;
}

export function contractProgress(def: ContractDef, proof: ContractProof): ContractStatus {
  const status = goalStatus(def, proof);
  if (def.timeLimit == null) return status;
  return {
    ...status,
    label: `${status.label} · ${proof.elapsed.toFixed(1)} of ${def.timeLimit} s`,
    cleared: status.cleared && proof.elapsed <= def.timeLimit,
  };
}

function goalStatus(def: ContractDef, proof: ContractProof): ContractStatus {
  if (def.goal === 'fuel') {
    const have = proof.finished ? proof.fuelLeft : Math.min(proof.fuelLeft, def.need);
    return { have, need: def.need, label: `${Math.floor(proof.fuelLeft)} fuel left`, cleared: proof.finished && proof.fuelLeft + 1e-6 >= def.need };
  }
  if (def.goal === 'leap') {
    return { have: proof.peakAir, need: def.need, label: `${proof.peakAir.toFixed(2)} s best jump`, cleared: proof.finished && proof.peakAir + 1e-6 >= def.need };
  }
  if (def.goal === 'landings') {
    return { have: proof.cleanLandings, need: def.need, label: `${proof.cleanLandings} clean landings`, cleared: proof.finished && proof.cleanLandings >= def.need };
  }
  if (def.goal === 'cargo') {
    return { have: proof.cargo, need: def.need, label: `Cargo ${Math.round(proof.cargo)}`, cleared: proof.finished && proof.cargo + 1e-6 >= def.need };
  }
  if (def.goal === 'coins') {
    return { have: proof.coins, need: def.need, label: `${proof.coins} coins collected`, cleared: proof.finished && proof.coins >= def.need };
  }
  if (def.goal === 'weather') {
    const seen = proof.weather === 'Gusts' || proof.weather === 'Haze';
    const cargoOk = def.cargoNeed == null || proof.cargo + 1e-6 >= def.cargoNeed;
    const cargoBit = def.cargoNeed == null ? '' : ` · Cargo ${Math.round(proof.cargo)}`;
    return {
      have: seen ? 1 : 0,
      need: 1,
      label: `${seen ? proof.weather : 'Waiting for weather'}${cargoBit}`,
      cleared: proof.finished && seen && cargoOk,
    };
  }
  if (def.goal === 'stock') {
    return { have: proof.vehicleId === 'ridge-runner' ? 1 : 0, need: 1, label: proof.vehicleId === 'ridge-runner' ? 'Trail Jeep' : 'Needs the Trail Jeep', cleared: proof.finished && proof.vehicleId === 'ridge-runner' };
  }
  if (def.goal === 'night') {
    return { have: proof.night ? 1 : 0, need: 1, label: proof.night ? 'Night run' : 'Needs night', cleared: proof.finished && proof.night };
  }
  if (def.goal === 'survive') {
    return { have: proof.distance, need: def.need, label: `${proof.distance.toFixed(0)} of ${def.need} m`, cleared: proof.distance + 1e-6 >= def.need };
  }
  return { have: proof.finished ? 1 : 0, need: 1, label: proof.finished ? 'Finished' : 'Reach the gate', cleared: proof.finished };
}

export function contractRunCounts(def: ContractDef, proof: ContractProof): boolean {
  if (proof.mode !== def.mode || proof.biome !== def.biome) return false;
  if (def.vehicleId && proof.vehicleId !== def.vehicleId) return false;
  return contractProgress(def, proof).cleared;
}

/** Contracts that ask for nothing but the gate are ranked by time. The others by the thing they count. */
function rankedByTime(def: ContractDef): boolean {
  return def.goal === 'finish' || def.goal === 'weather' || def.goal === 'stock' || def.goal === 'night';
}

export function contractBestLabel(save: SaveData, def: ContractDef): string | null {
  const best = unchartedOf(save).contractBest[def.id];
  if (best == null) return null;
  if (rankedByTime(def)) return `${best.toFixed(1)} s`;
  if (def.goal === 'leap') return `${best.toFixed(2)} s jump`;
  const unit = { fuel: 'fuel left', landings: 'clean landings', cargo: 'cargo', coins: 'coins', survive: 'm' }[def.goal as 'fuel'];
  return `${Math.floor(best)} ${unit}`;
}

function withBest(save: SaveData, def: ContractDef, proof: ContractProof): SaveData {
  const state = unchartedOf(save);
  const value = rankedByTime(def) ? proof.elapsed : contractProgress(def, proof).have;
  const before = state.contractBest[def.id];
  if (!(value > 0) || (before != null && (rankedByTime(def) ? value >= before : value <= before))) return save;
  return { ...save, uncharted: { ...state, contractBest: { ...state.contractBest, [def.id]: value } } };
}

/** Pays a contract once. A later matching run cannot farm the purse. */
export function settleContract(save: SaveData, def: ContractDef, proof: ContractProof): { save: SaveData; cleared: boolean; coins: number } {
  const already = unchartedOf(save).contracts.includes(def.id);
  const cleared = contractRunCounts(def, proof);
  if (!cleared) return { save, cleared: false, coins: 0 };
  const ranked = withBest(save, def, proof);
  if (already) return { save: ranked, cleared: true, coins: 0 };
  const state = unchartedOf(ranked);
  const coins = Math.min(CONTRACT_COIN_CAP, Math.max(0, def.coins));
  return {
    save: {
      ...ranked,
      currency: ranked.currency + coins,
      uncharted: { ...state, contracts: [...state.contracts, def.id].slice(-32) },
    },
    cleared: true,
    coins,
  };
}

export function cancelContract(save: SaveData): SaveData {
  return save;
}
