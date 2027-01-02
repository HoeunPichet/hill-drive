import { GHOST_MAX_RECORDS, GHOST_MAX_SAMPLES, GHOST_SAMPLE_DT, GHOST_VERSION } from '../../shared/config';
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
        ...(prev.z == null || next.z == null ? {} : { z: prev.z + (next.z - prev.z) * t }),
      };
    }
  }
  return last;
}

export interface GhostRecorder {
  samples: GhostSample[];
  interval: number;
  clock: number;
}

export function createGhostRecorder(): GhostRecorder {
  return { samples: [], interval: GHOST_SAMPLE_DT, clock: 0 };
}

/** Keeps the whole run inside the sample budget. A full buffer drops every second sample and halves the rate. */
export function recordGhostSample(recorder: GhostRecorder, dt: number, sample: GhostSample): void {
  recorder.clock += dt;
  if (recorder.clock + 1e-9 < recorder.interval) return;
  recorder.clock = 0;
  if (recorder.samples.length >= GHOST_MAX_SAMPLES - 1) {
    recorder.samples = recorder.samples.filter((_, index) => index % 2 === 0);
    recorder.interval *= 2;
  }
  recorder.samples.push(sample);
}

/** Pin the real end of the run so the ghost carries its exact finish time and distance. */
export function closeGhost(recorder: GhostRecorder, sample: GhostSample): GhostSample[] {
  const last = recorder.samples[recorder.samples.length - 1];
  return !last || sample.t > last.t ? [...recorder.samples, sample] : recorder.samples;
}

/** Older ghosts stopped sampling up to one interval before the gate. */
const FINISH_TOLERANCE = 2.5;

function ghostResult(samples: GhostSample[], finishDistance: number | null): { time: number; distance: number; finished: boolean } {
  const last = samples[samples.length - 1];
  const distance = last ? last.x - 6 : 0;
  return {
    time: last?.t ?? Number.POSITIVE_INFINITY,
    distance,
    finished: finishDistance != null && distance >= finishDistance - FINISH_TOLERANCE,
  };
}

/** A finish always beats an unfinished run. Two finishes compare by time, two unfinished runs by distance. */
export function ghostIsBetter(previous: GhostSample[] | undefined, next: GhostSample[], finishDistance: number | null): boolean {
  if (!previous || previous.length === 0) return true;
  const old = ghostResult(previous, finishDistance);
  const fresh = ghostResult(next, finishDistance);
  if (fresh.finished !== old.finished) return fresh.finished;
  return fresh.finished ? fresh.time + 0.05 < old.time : fresh.distance > old.distance;
}

export function trimGhosts(ghosts: Record<string, GhostRecording>): Record<string, GhostRecording> {
  const lab = Object.entries(ghosts).filter(([key]) => key.startsWith('lab:'));
  const rest = Object.entries(ghosts).filter(([key]) => !key.startsWith('lab:'));
  return Object.fromEntries([...rest.slice(-GHOST_MAX_RECORDS), ...lab.slice(-GHOST_MAX_RECORDS)]);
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
