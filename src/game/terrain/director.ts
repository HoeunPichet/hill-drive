import { VEHICLES } from '../../shared/config';
import type { BiomeId, ModeId, VehicleId } from '../../shared/types';
import { courseEnvelope, envelopeFor, type TerrainEnvelope } from './envelopes';
import { validateCourse, type ChunkValidation } from './validate';

export interface VehicleCapability {
  vehicleId: VehicleId;
  clearance: number;
  wheelbase: number;
  approach: number;
  maxStep: number;
  climb: number;
}

export interface DirectedCourse {
  seed: number;
  biome: BiomeId;
  mode: ModeId;
  envelope: TerrainEnvelope;
  capability: VehicleCapability;
  validation: ChunkValidation;
}

export function vehicleCapability(vehicleId: VehicleId): VehicleCapability {
  const vehicle = VEHICLES[vehicleId];
  const envelope = envelopeFor(vehicleId, 'adventure');
  const clearance = vehicle.wheelRadius + vehicle.suspensionRest;
  const wheelbase = Math.max(1.4, vehicle.halfExtents.x * 1.48);
  const approach = Math.atan2(clearance, Math.max(0.4, vehicle.halfExtents.x * 0.55));
  return {
    vehicleId,
    clearance,
    wheelbase,
    approach,
    maxStep: envelope.maxStep,
    climb: envelope.maxGrade,
  };
}

export function minimumCapability(): VehicleCapability {
  const eligible = (['ridge-runner', 'rally-car', 'dirt-bike', 'modern-rally'] as const).map((id) => vehicleCapability(id));
  return eligible.reduce((least, item) => ({
    vehicleId: item.clearance < least.clearance ? item.vehicleId : least.vehicleId,
    clearance: Math.min(least.clearance, item.clearance),
    wheelbase: Math.max(least.wheelbase, item.wheelbase),
    approach: Math.min(least.approach, item.approach),
    maxStep: Math.min(least.maxStep, item.maxStep),
    climb: Math.min(least.climb, item.climb),
  }));
}

export function inspectCourse(seed: number, biome: BiomeId, mode: ModeId, chunks = 16): DirectedCourse {
  return {
    seed,
    biome,
    mode,
    envelope: courseEnvelope(seed, mode, biome),
    capability: minimumCapability(),
    validation: validateCourse(seed, biome, mode, chunks),
  };
}

export function envelopeFitsCapability(envelope: TerrainEnvelope, capability = minimumCapability()): boolean {
  return envelope.maxStep <= capability.maxStep + 0.02 && envelope.maxGrade <= capability.climb + 0.04;
}

export function starterFitsCourse(seed: number, mode: ModeId, biome: BiomeId): boolean {
  const envelope = courseEnvelope(seed, mode, biome);
  return (
    envelopeFitsCapability(envelope, vehicleCapability('ridge-runner')) &&
    envelopeFitsCapability(envelope, vehicleCapability('rally-car')) &&
    envelopeFitsCapability(envelope, vehicleCapability('dirt-bike')) &&
    envelopeFitsCapability(envelope, vehicleCapability('modern-rally'))
  );
}
