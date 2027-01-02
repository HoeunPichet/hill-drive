import type { BiomeId, SaveData } from '../../shared/types';
import { hash2 } from '../terrain/rng';
import { SIDE_PART, type SideRoad, type SideRoadKind } from '../terrain/sideRoad';
import { withLegends } from './state';

export type SecretShape = 'tower' | 'arch' | 'wreck' | 'stones' | 'statue';

export interface WorldSecret {
  id: string;
  biome: BiomeId;
  road: SideRoadKind;
  name: string;
  shape: SecretShape;
  story: string;
}

const secret = (biome: BiomeId, index: number, road: SideRoadKind, shape: SecretShape, name: string, story: string): WorldSecret => ({ id: `secret-${biome}-${index}`, biome, road, shape, name, story });

/** Places nobody marked on the map. Read together, they tell why the old road was given up. */
export const WORLD_SECRETS: WorldSecret[] = [
  secret('countryside', 0, 'old', 'tower', 'The silent mill', 'The last miller painted a mark for every car that passed. The marks stop at 212, the year the new trail opened.'),
  secret('countryside', 1, 'old', 'wreck', 'Number 7', 'The first car of the first Summit Rush. Its driver walked the rest of the way and still came third.'),
  secret('countryside', 2, 'ridge', 'stones', 'Shepherd stones', 'Seven stones, one for each shepherd who voted against a road up here. They were right about the wind.'),
  secret('desert', 0, 'old', 'arch', 'Gate of the salt road', 'Caravans paid here with a story instead of money. The keeper wrote down only the good ones.'),
  secret('desert', 1, 'old', 'wreck', 'The water truck', 'It carried water to the summit crew for eleven years. When it stopped, they built a well beside it and left it the shade.'),
  secret('desert', 2, 'ridge', 'statue', 'The waving man', 'Carved by a racer who waited two days for help. Everybody who finds him waves back.'),
  secret('snow', 0, 'old', 'tower', 'Signal hut nine', 'The lamp inside still points at the pass. Nobody has found out who fills it.'),
  secret('snow', 1, 'old', 'stones', 'The winter camp', 'A whole field of racers was snowed in here for a week. They called it the best race of the year.'),
  secret('snow', 2, 'ridge', 'arch', 'Ice window', 'Through it you can see the summit gate on a clear day. The first course was drawn from this spot.'),
  secret('jungle', 0, 'old', 'statue', 'The river guard', 'Older than any road here. The builders moved the trail so that it could keep looking at the water.'),
  secret('jungle', 1, 'old', 'arch', 'Root bridge', 'It grew by itself after the real bridge fell. It is the stronger of the two.'),
  secret('jungle', 2, 'ridge', 'tower', 'Canopy lookout', 'Atlas learned to drive below this tower. The height marks on the post are his, and the last one is two metres up.'),
  secret('volcanic', 0, 'old', 'wreck', 'The ash bus', 'It took the spectators home the night the mountain woke up. Everyone got out. The bus did not.'),
  secret('volcanic', 1, 'old', 'statue', 'The smith', 'He forged the first summit cup from the rock he stands on. One handle is missing, and somebody has it.'),
  secret('volcanic', 2, 'ridge', 'stones', 'The quiet circle', 'The old road was closed from here on the day after the eruption. The first five drivers came back the same week.'),
];

export const SECRET_COINS = 40;
/** Not every side road hides something, or nobody would look twice. */
const CHANCE: Record<SideRoadKind, number> = { old: 0.62, ridge: 0.36 };

export interface PlacedSecret extends WorldSecret {
  x: number;
}

/** What one side road of one course hides. The same road always hides the same place. */
export function secretOn(road: SideRoad, seed: number, biome: BiomeId): PlacedSecret | null {
  const mark = Math.round(road.startX);
  if (hash2(mark, seed + (road.kind === 'old' ? 1201 : 1213)) >= CHANCE[road.kind]) return null;
  const pool = WORLD_SECRETS.filter((item) => item.biome === biome && item.road === road.kind);
  const picked = pool[Math.floor(hash2(mark, seed + 1217) * pool.length)];
  if (!picked) return null;
  const room = road.endX - road.startX - SIDE_PART * 2;
  return { ...picked, x: Math.round(road.startX + SIDE_PART + room * (0.58 + hash2(mark, seed + 1223) * 0.2)) };
}

export function findSecret(save: SaveData, id: string): { save: SaveData; first: boolean } {
  if (save.legends.secrets.includes(id) || !WORLD_SECRETS.some((item) => item.id === id)) return { save, first: false };
  return { save: { ...withLegends(save, { secrets: [...save.legends.secrets, id] }), currency: save.currency + SECRET_COINS }, first: true };
}
