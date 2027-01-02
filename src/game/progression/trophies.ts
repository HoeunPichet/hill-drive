import { bossById } from '../specials/bosses';
import { BIOMES } from '../terrain/biomes';
import { masteryById } from '../uncharted/mastery';
import type { BiomeId } from '../../shared/types';

/** What a trophy is called on the shelf. */
export function trophyName(id: string): string {
  if (id === 'summit-cup') return 'Summit Cup';
  if (id.startsWith('boss-')) return `${bossById(id.slice(5))?.name ?? 'Boss'}'s gate flag`;
  if (id.startsWith('relics-')) return `Relic set of ${BIOMES[id.slice(7) as BiomeId]?.name ?? 'the ridge'}`;
  const mastery = masteryById(id.replace(/^mastery[:-]/, ''));
  return mastery ? `${mastery.title} plate` : 'Mastery plate';
}
