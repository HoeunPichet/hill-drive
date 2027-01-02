import { VEHICLES } from '../../shared/config';
import type { BiomeId, ModeId, ModeRecord, SaveData, VehicleId } from '../../shared/types';
import { BIOMES, GENERATOR_VERSION, recordKey } from '../terrain/biomes';

export interface RecordKeyParts {
  biome: BiomeId;
  mode: ModeId;
  generator: string;
  vehicleId: VehicleId | null;
  courseSeed: number | null;
}

/** Reads a key made by `recordKey()`. Older saves also hold keys without a vehicle. */
export function parseRecordKey(key: string): RecordKeyParts | null {
  const [biome, mode, generator, vehicle, scope] = key.split(':');
  if (!biome || !(biome in BIOMES) || !mode) return null;
  return {
    biome: biome as BiomeId,
    mode: mode as ModeId,
    generator: generator ?? '',
    vehicleId: vehicle && vehicle in VEHICLES ? (vehicle as VehicleId) : null,
    courseSeed: scope ? Number(scope.slice(1)) : null,
  };
}

export interface RecordRow extends RecordKeyParts, ModeRecord {
  key: string;
  /** Driven on the course shapes of this version. Older rows stay listed, but nothing new can beat them. */
  current: boolean;
}

/**
 * Every record that a run set. Loading a save also writes a row without a vehicle that repeats the longest drive, and
 * that row says Countryside whatever was driven, so it is left out once a real row covers the distance.
 */
export function recordList(save: SaveData): RecordRow[] {
  const rows: RecordRow[] = [];
  for (const [key, value] of Object.entries(save.records)) {
    const parts = parseRecordKey(key);
    if (parts) rows.push({ key, ...parts, ...value, current: parts.generator === `g${GENERATOR_VERSION}` });
  }
  const proven = Math.max(0, ...rows.filter((row) => row.vehicleId).map((row) => row.bestDistance));
  return rows.filter((row) => row.vehicleId || (row.bestDistance > 0 && row.bestDistance > proven + 0.5));
}

/** Who drove the longest run, and where. The selected vehicle has nothing to do with it. */
export function longestDrive(save: SaveData): { distance: number; vehicleId: VehicleId | null; biome: BiomeId | null } {
  const distance = save.bestDistance;
  const row = recordList(save).find((item) => item.vehicleId && Math.abs(item.bestDistance - distance) < 0.5);
  if (row) return { distance, vehicleId: row.vehicleId, biome: row.biome };
  const vehicle = (Object.keys(save.mastery) as VehicleId[]).find((id) => Math.abs((save.mastery[id]?.bestDistance ?? 0) - distance) < 0.5);
  return { distance, vehicleId: distance > 0 ? (vehicle ?? null) : null, biome: null };
}

export function bestInBiome(save: SaveData, biome: BiomeId): number {
  return Math.max(0, ...recordList(save).filter((row) => row.biome === biome && row.vehicleId).map((row) => row.bestDistance));
}

/**
 * The best shown before a run. `here` is the record this run can beat. Without one, the best of the same vehicle, mode,
 * and place on another course is named as such, so the screen never says "none" next to a full record list. `longer` is a
 * longer Endless drive on a set course, such as the Career one, which Records lists next to this one.
 */
export function bestBefore(
  save: SaveData,
  biome: BiomeId,
  mode: ModeId,
  vehicleId: VehicleId,
): { record: ModeRecord; here: boolean; longer?: number } | null {
  const record = save.records[recordKey(biome, mode, vehicleId)];
  const others = recordList(save).filter((row) => row.biome === biome && row.mode === mode && row.vehicleId === vehicleId);
  if (record) {
    const longest = mode === 'adventure' ? Math.max(0, ...others.filter((row) => row.courseSeed != null).map((row) => row.bestDistance)) : 0;
    return longest > record.bestDistance + 0.5 ? { record, here: true, longer: longest } : { record, here: true };
  }
  if (!others.length) return null;
  const timed = others.filter((row) => row.bestTime != null).sort((a, b) => a.bestTime! - b.bestTime!);
  const best = timed[0] ?? others.sort((a, b) => b.bestDistance - a.bestDistance)[0]!;
  return { record: { bestDistance: best.bestDistance, bestTime: best.bestTime, medal: best.medal }, here: false };
}
