import { GHOST_MAX_RECORDS, GHOST_MAX_SAMPLES, GHOST_VERSION } from '../../shared/config';
import type { BiomeId, GhostRecording, GhostSample, ModeId, TuningPreset, VehicleId } from '../../shared/types';
import { GENERATOR_VERSION } from '../terrain/biomes';

export function ghostKey(biome: BiomeId, mode: ModeId, vehicle: VehicleId, seed: number): string {
  return `${biome}:${mode}:${vehicle}:${seed}:g${GENERATOR_VERSION}`;
}

export function isCompatibleGhost(ghost: GhostRecording | undefined, expect: Omit<GhostRecording, 'samples' | 'version' | 'generatorVersion'>): ghost is GhostRecording {
  if (!ghost) return false;
  if (ghost.version !== GHOST_VERSION || ghost.generatorVersion !== GENERATOR_VERSION) return false;
  return (
    ghost.seed === expect.seed &&
    ghost.biome === expect.biome &&
    ghost.mode === expect.mode &&
    ghost.vehicleId === expect.vehicleId &&
    ghost.tuning === expect.tuning &&
    Array.isArray(ghost.samples) &&
    ghost.samples.length > 1 &&
    ghost.samples.length <= GHOST_MAX_SAMPLES
  );
}

export function interpolateGhost(samples: GhostSample[], time: number): GhostSample | null {
  if (samples.length === 0) return null;
  if (time <= samples[0]!.t) return samples[0]!;
  const last = samples[samples.length - 1]!;
  if (time >= last.t) return last;
  for (let i = 1; i < samples.length; i += 1) {
    const next = samples[i]!;
    const prev = samples[i - 1]!;
    if (time <= next.t) {
      const span = Math.max(0.0001, next.t - prev.t);
      const t = (time - prev.t) / span;
      return {
        t: time,
        x: prev.x + (next.x - prev.x) * t,
        y: prev.y + (next.y - prev.y) * t,
        pitch: prev.pitch + (next.pitch - prev.pitch) * t,
      };
    }
  }
  return last;
}

export function trimGhosts(ghosts: Record<string, GhostRecording>): Record<string, GhostRecording> {
  const entries = Object.entries(ghosts).slice(-GHOST_MAX_RECORDS);
  return Object.fromEntries(entries);
}

export function makeGhost(
  meta: {
    seed: number;
    biome: BiomeId;
    mode: ModeId;
    vehicleId: VehicleId;
    tuning: TuningPreset;
  },
  samples: GhostSample[],
): GhostRecording {
  return {
    version: GHOST_VERSION,
    generatorVersion: GENERATOR_VERSION,
    ...meta,
    samples: samples.slice(0, GHOST_MAX_SAMPLES),
  };
}
