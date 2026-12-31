import { VEHICLES } from '../shared/config';
import type { BiomeId, VehicleId } from '../shared/types';
import { BIOMES } from '../game/terrain/biomes';

export function formatRaceRecordKey(key: string): string {
  const [biome, vehicle, difficulty, distance, opponents] = key.split(':');
  const biomeName = BIOMES[biome as BiomeId]?.name ?? 'Unknown ridge';
  const vehicleName = VEHICLES[vehicle as VehicleId]?.name ?? 'Vehicle';
  const diff = difficulty ? `${difficulty.slice(0, 1).toUpperCase()}${difficulty.slice(1)}` : 'Race';
  const meters = Number(distance);
  const bots = Number(opponents);
  const distLabel = Number.isFinite(meters) ? `${meters.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')} m` : `${distance} m`;
  const botLabel = Number.isFinite(bots) ? `${bots} ${bots === 1 ? 'opponent' : 'opponents'}` : 'opponents';
  return `${biomeName} · ${vehicleName} · ${diff} · ${distLabel} · ${botLabel}`;
}

export function medalLabel(medal: string | undefined): string {
  if (!medal || medal === 'none') return 'No medal';
  return `${medal.slice(0, 1).toUpperCase()}${medal.slice(1)}`;
}
