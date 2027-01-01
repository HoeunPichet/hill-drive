import type { BiomeId, ModeId, PaintId, SaveData, VehicleId } from '../../shared/types';
import { VEHICLES } from '../../shared/config';
import { unchartedOf } from './state';

export type MasteryKind = 'stunts' | 'climb' | 'precision' | 'efficiency' | 'cargo' | 'jumps' | 'finish';

export interface MasteryDef {
  id: string;
  vehicleId: VehicleId;
  title: string;
  blurb: string;
  kind: MasteryKind;
  mode: ModeId;
  biome: BiomeId;
  seed: number;
  need: number;
  paint: PaintId;
  trophy: string;
}

export interface MasteryProof {
  finished: boolean;
  stuntChains: number;
  cleanLandings: number;
  peakAir: number;
  fuelLeft: number;
  fuelCapacity: number;
  cargo: number;
  elapsed: number;
  vehicleId: VehicleId;
  biome: BiomeId;
  mode: ModeId;
}

export const MASTERY_CHALLENGES: MasteryDef[] = [
  { id: 'bike-stunts', vehicleId: 'dirt-bike', title: 'Ridge stunts', blurb: 'Land two clean jumps on the dirt bike.', kind: 'stunts', mode: 'challenge', biome: 'countryside', seed: 15211, need: 2, paint: 'dusk', trophy: 'mastery-bike' },
  { id: 'adventure-bike-stunts', vehicleId: 'adventure-bike', title: 'Trail stunts', blurb: 'Land two clean jumps on the adventure bike.', kind: 'stunts', mode: 'challenge', biome: 'countryside', seed: 15223, need: 2, paint: 'dusk', trophy: 'mastery-adventure-bike' },
  { id: 'crawler-climb', vehicleId: 'peak-hauler', title: 'Snow climb', blurb: 'Finish a snow Hill Challenge in the Rock Crawler.', kind: 'climb', mode: 'challenge', biome: 'snow', seed: 15239, need: 1, paint: 'ridge', trophy: 'mastery-crawler' },
  { id: 'rally-precision', vehicleId: 'rally-car', title: 'Rally clock', blurb: 'Finish the Time Trial in 28 s or less.', kind: 'precision', mode: 'time-trial', biome: 'countryside', seed: 15251, need: 28, paint: 'ridge', trophy: 'mastery-rally' },
  { id: 'modern-rally-precision', vehicleId: 'modern-rally', title: 'Hatch clock', blurb: 'Finish the Time Trial in 29 s or less.', kind: 'precision', mode: 'time-trial', biome: 'countryside', seed: 15263, need: 29, paint: 'ridge', trophy: 'mastery-hatch' },
  { id: 'electric-efficiency', vehicleId: 'electric-offroader', title: 'Quiet tank', blurb: 'Finish with at least half the tank.', kind: 'efficiency', mode: 'challenge', biome: 'countryside', seed: 15277, need: 0.5, paint: 'volt', trophy: 'mastery-electric' },
  { id: 'hauler-cargo', vehicleId: 'monster-truck', title: 'Crate run', blurb: 'Finish with cargo integrity of at least 70.', kind: 'cargo', mode: 'challenge', biome: 'desert', seed: 15289, need: 70, paint: 'ridge', trophy: 'mastery-hauler' },
  { id: 'pickup-cargo', vehicleId: 'performance-pickup', title: 'Bed load', blurb: 'Finish with cargo integrity of at least 70.', kind: 'cargo', mode: 'challenge', biome: 'desert', seed: 15301, need: 70, paint: 'ridge', trophy: 'mastery-pickup' },
  { id: 'buggy-jumps', vehicleId: 'summit-buggy', title: 'Dune air', blurb: 'Land a jump of at least 0.45 s.', kind: 'jumps', mode: 'challenge', biome: 'desert', seed: 15313, need: 0.45, paint: 'dusk', trophy: 'mastery-buggy' },
  { id: 'jeep-finish', vehicleId: 'ridge-runner', title: 'First craft', blurb: 'Finish a Hill Challenge in the Trail Jeep.', kind: 'finish', mode: 'challenge', biome: 'countryside', seed: 15329, need: 1, paint: 'ridge', trophy: 'mastery-jeep' },
  { id: 'suv-finish', vehicleId: 'adventure-suv', title: 'Range gate', blurb: 'Finish a Hill Challenge in the Range SUV.', kind: 'finish', mode: 'challenge', biome: 'countryside', seed: 15341, need: 1, paint: 'volt', trophy: 'mastery-suv' },
];

export function masteryForVehicle(vehicleId: VehicleId): MasteryDef[] {
  return MASTERY_CHALLENGES.filter((item) => item.vehicleId === vehicleId);
}

export function masteryById(id: string | null | undefined): MasteryDef | null {
  return MASTERY_CHALLENGES.find((item) => item.id === id) ?? null;
}

export function masteryEligible(save: SaveData, def: MasteryDef): { ok: true } | { ok: false; error: string } {
  if (!save.unlockedVehicles.includes(def.vehicleId)) return { ok: false, error: `Unlock the ${VEHICLES[def.vehicleId].name} first.` };
  if (!save.unlockedBiomes.includes(def.biome) && def.biome !== 'countryside') return { ok: false, error: `Unlock ${def.biome} first.` };
  return { ok: true };
}

export function masteryProgress(def: MasteryDef, proof: MasteryProof): { have: number; need: number; cleared: boolean; label: string } {
  if (proof.vehicleId !== def.vehicleId || proof.mode !== def.mode || proof.biome !== def.biome) {
    return { have: 0, need: def.need, cleared: false, label: 'Wrong vehicle or course' };
  }
  if (def.kind === 'stunts') return { have: proof.cleanLandings, need: def.need, cleared: proof.finished && proof.cleanLandings >= def.need, label: `${proof.cleanLandings} clean landings` };
  if (def.kind === 'precision') return { have: proof.finished ? proof.elapsed : 0, need: def.need, cleared: proof.finished && proof.elapsed > 0 && proof.elapsed <= def.need, label: proof.finished ? `${proof.elapsed.toFixed(2)} s` : 'Finish under the clock' };
  if (def.kind === 'efficiency') {
    const share = proof.fuelCapacity > 0 ? proof.fuelLeft / proof.fuelCapacity : 0;
    return { have: share, need: def.need, cleared: proof.finished && share + 1e-6 >= def.need, label: `${Math.round(share * 100)}% fuel left` };
  }
  if (def.kind === 'cargo') return { have: proof.cargo, need: def.need, cleared: proof.finished && proof.cargo >= def.need, label: `Cargo ${Math.round(proof.cargo)}` };
  if (def.kind === 'jumps') return { have: proof.peakAir, need: def.need, cleared: proof.finished && proof.peakAir + 1e-6 >= def.need, label: `${proof.peakAir.toFixed(2)} s best jump` };
  return { have: proof.finished ? 1 : 0, need: 1, cleared: proof.finished, label: proof.finished ? 'Finished' : 'Reach the gate' };
}

export function settleMastery(save: SaveData, def: MasteryDef, proof: MasteryProof): { save: SaveData; cleared: boolean; paint: PaintId | null } {
  const state = unchartedOf(save);
  const progress = masteryProgress(def, proof);
  if (!progress.cleared) return { save, cleared: false, paint: null };
  if (state.mastery.includes(def.id)) return { save, cleared: true, paint: null };
  const paints = save.cosmetics.unlockedPaints.includes(def.paint) ? save.cosmetics.unlockedPaints : [...save.cosmetics.unlockedPaints, def.paint];
  const trophies = save.trophies.includes(def.trophy) ? save.trophies : [...save.trophies, def.trophy];
  return {
    save: {
      ...save,
      trophies,
      cosmetics: { ...save.cosmetics, unlockedPaints: paints },
      uncharted: {
        ...state,
        mastery: [...state.mastery, def.id],
        rewards: state.rewards.includes(def.paint) ? state.rewards : [...state.rewards, def.paint],
      },
    },
    cleared: true,
    paint: def.paint,
  };
}

export function nextMastery(save: SaveData, vehicleId: VehicleId): MasteryDef | null {
  const done = new Set(unchartedOf(save).mastery);
  return masteryForVehicle(vehicleId).find((item) => !done.has(item.id)) ?? null;
}
