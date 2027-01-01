import { VEHICLES } from '../../shared/config';
import type { BiomeId, CareerTier, ModeId, VehicleId } from '../../shared/types';
import { CAREER_CHALLENGES } from '../progression/career';

export type EnvelopeTier = CareerTier | 'adventure' | 'practice';

export interface TerrainEnvelope {
  tier: EnvelopeTier;
  vehicleId: VehicleId;
  maxGrade: number;
  maxStep: number;
  maxCurvature: number;
  minTransition: number;
  maxObstacleRise: number;
  minLanding: number;
  minGrip: number;
  fuelGap: number;
}

const CAREER_SEED_TIER = new Map(CAREER_CHALLENGES.map((item) => [item.seed, item.tier]));

function clearance(vehicleId: VehicleId): number {
  const vehicle = VEHICLES[vehicleId];
  return vehicle.wheelRadius + vehicle.suspensionRest;
}

export function envelopeFor(vehicleId: VehicleId, tier: EnvelopeTier): TerrainEnvelope {
  const vehicle = VEHICLES[vehicleId];
  const ride = clearance(vehicleId);
  const gradeScale = tier === 'practice' ? 0.62 : tier === 'introductory' ? 0.7 : tier === 'intermediate' ? 0.78 : 0.86;
  const climb = Math.min(0.9, 0.42 + vehicle.engineForce / 1400 + vehicle.frictionSlip / 40);
  return {
    tier,
    vehicleId,
    maxGrade: Math.min(climb, gradeScale + (vehicle.archetype === 'crawler' || vehicle.archetype === 'monster' ? 0.04 : 0)),
    maxStep: Math.min(vehicle.wheelRadius * 0.42, vehicle.maxSuspensionTravel + 0.04),
    maxCurvature: 0.62 + vehicle.maxSuspensionTravel * 0.4,
    minTransition: 3.2 + vehicle.halfExtents.x,
    maxObstacleRise: Math.min(0.26, vehicle.wheelRadius * 0.7),
    minLanding: 4.5 + vehicle.halfExtents.x * 2,
    minGrip: vehicle.archetype === 'buggy' || vehicle.archetype === 'rally' || vehicle.archetype === 'modern' || vehicle.archetype === 'bike' ? 0.58 : 0.55,
    fuelGap: Math.max(72, vehicle.fuelCapacity / Math.max(1.6, vehicle.fuelBurnRate) * 8),
  };
}

export function starterEnvelope(tier: EnvelopeTier = 'introductory'): TerrainEnvelope {
  return envelopeFor('ridge-runner', tier);
}

export function rallyEnvelope(tier: EnvelopeTier = 'introductory'): TerrainEnvelope {
  return envelopeFor('rally-car', tier);
}

export function dirtBikeEnvelope(tier: EnvelopeTier = 'introductory'): TerrainEnvelope {
  return envelopeFor('dirt-bike', tier);
}

export function modernRallyEnvelope(tier: EnvelopeTier = 'introductory'): TerrainEnvelope {
  return envelopeFor('modern-rally', tier);
}

export function tierForCourse(seed: number, mode: ModeId): EnvelopeTier {
  if (mode === 'practice') return 'practice';
  return CAREER_SEED_TIER.get(seed) ?? 'adventure';
}

export function courseEnvelope(seed: number, mode: ModeId, biome: BiomeId): TerrainEnvelope {
  const tier = tierForCourse(seed, mode);
  const starter = starterEnvelope(tier);
  const rally = rallyEnvelope(tier);
  const bike = dirtBikeEnvelope(tier);
  const modern = modernRallyEnvelope(tier);
  const biomeTighten = biome === 'snow' || biome === 'desert' || biome === 'jungle' ? 0.04 : 0;
  return {
    ...starter,
    maxGrade: Math.min(0.3, starter.maxGrade, rally.maxGrade + 0.04, bike.maxGrade + 0.02, modern.maxGrade + 0.04) - biomeTighten,
    maxStep: Math.min(starter.maxStep, rally.maxStep, bike.maxStep, modern.maxStep),
    maxObstacleRise: Math.min(starter.maxObstacleRise, rally.maxObstacleRise, bike.maxObstacleRise, modern.maxObstacleRise),
    minGrip: Math.max(starter.minGrip, rally.minGrip, bike.minGrip, modern.minGrip),
  };
}

export const BLOCKER_FIXTURE = {
  id: 'near-vertical-blocker',
  label: 'Representative near-vertical step fixture. The original 384 m stall seed is covered by the countryside ramp regression.',
  rise: 1.35,
  run: 0.45,
};
