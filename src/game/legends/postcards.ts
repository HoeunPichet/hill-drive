import type { BiomeId, SaveData, VehicleId } from '../../shared/types';
import { MOMENT_RANK } from '../joy/moments';
import type { LegendaryMoment } from '../joy/state';
import { POSTCARD_LIMIT, POSTCARD_POINTS, withLegends, type Postcard } from './state';

export interface TrackPoint {
  x: number;
  y: number;
  ground: number;
}

/** Moments below this rank happen in every run and get no postcard. */
const KEEP_RANK = 3;
const AROUND = 26;

export function postcardScore(moment: LegendaryMoment): number {
  return MOMENT_RANK[moment.kind] * 100 + Math.min(99, Math.round(moment.distance / 25));
}

/** The best moment of a run, or null when nothing stood out. */
export function bestMoment(moments: LegendaryMoment[]): LegendaryMoment | null {
  const ranked = moments.filter((item) => MOMENT_RANK[item.kind] >= KEEP_RANK || item.kind === 'stunt-combo').sort((a, b) => postcardScore(b) - postcardScore(a));
  return ranked[0] ?? null;
}

/** Draws the stretch around a moment from the track of the run. */
export function makePostcard(moment: LegendaryMoment, track: TrackPoint[], about: { id: string; biome: BiomeId; vehicleId: VehicleId; date: string }): Postcard | null {
  const centre = moment.distance + 6;
  const near = track.filter((point) => point.x >= centre - AROUND * 1.4 && point.x <= centre + AROUND * 0.6);
  if (near.length < 6) return null;
  const from = near[0]!.x;
  const to = near[near.length - 1]!.x;
  if (to - from < 8) return null;
  const at = (x: number, key: 'y' | 'ground') => {
    const next = near.findIndex((point) => point.x >= x);
    if (next <= 0) return near[Math.max(0, next)]![key];
    const a = near[next - 1]!;
    const b = near[next]!;
    return a[key] + (b[key] - a[key]) * ((x - a.x) / Math.max(0.001, b.x - a.x));
  };
  const xs = Array.from({ length: POSTCARD_POINTS }, (_, i) => from + ((to - from) * i) / (POSTCARD_POINTS - 1));
  const low = Math.min(...xs.map((x) => at(x, 'ground')));
  return {
    id: about.id, kind: moment.kind, label: moment.label, biome: about.biome, vehicleId: about.vehicleId,
    distance: Math.round(moment.distance), date: about.date, score: postcardScore(moment), kept: false,
    road: xs.map((x) => Math.round((at(x, 'ground') - low) * 10)),
    path: xs.map((x) => Math.max(0, Math.round((at(x, 'y') - low) * 10))),
  };
}

/** Puts a card in the album. A full album gives up its weakest card, never one the player decided to keep. */
export function addPostcard(save: SaveData, card: Postcard): { save: SaveData; added: boolean } {
  const cards = save.legends.postcards;
  if (cards.some((item) => item.id === card.id)) return { save, added: false };
  if (cards.length < POSTCARD_LIMIT) return { save: withLegends(save, { postcards: [card, ...cards] }), added: true };
  const weakest = cards.filter((item) => !item.kept).sort((a, b) => a.score - b.score)[0];
  if (!weakest || weakest.score > card.score) return { save, added: false };
  return { save: withLegends(save, { postcards: [card, ...cards.filter((item) => item !== weakest)] }), added: true };
}

export function keepPostcard(save: SaveData, id: string, kept: boolean): SaveData {
  return withLegends(save, { postcards: save.legends.postcards.map((item) => (item.id === id ? { ...item, kept } : item)) });
}
