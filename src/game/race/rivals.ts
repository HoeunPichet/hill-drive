import type { BotProfile } from './bots';
import { clamp } from '../../shared/math';

export type RivalPersonality = 'aggressive' | 'consistent' | 'risk';

export interface NamedRival {
  id: 'bot-1' | 'bot-2' | 'bot-3';
  name: string;
  mark: string;
  paint: 'ember' | 'tide' | 'sand';
  personality: RivalPersonality;
  blurb: string;
  laneZ: number;
  color: string;
}

export const NAMED_RIVALS: NamedRival[] = [
  {
    id: 'bot-1',
    name: 'Blaze',
    mark: 'B',
    paint: 'ember',
    personality: 'aggressive',
    blurb: 'Late braking and hard climbs. Still uses the same machine.',
    laneZ: 1.65,
    color: '#d4532a',
  },
  {
    id: 'bot-2',
    name: 'Atlas',
    mark: 'A',
    paint: 'tide',
    personality: 'consistent',
    blurb: 'Steady pace and fewer mistakes. Never gets a hidden boost.',
    laneZ: 2.45,
    color: '#2f7f9a',
  },
  {
    id: 'bot-3',
    name: 'Maverick',
    mark: 'M',
    paint: 'sand',
    personality: 'risk',
    blurb: 'Takes the drop sooner and pays for it with more errors.',
    laneZ: 3.15,
    color: '#c4a15a',
  },
];

export function rivalById(id: string): NamedRival | undefined {
  return NAMED_RIVALS.find((rival) => rival.id === id);
}

export function applyPersonality(profile: BotProfile, personality: RivalPersonality): BotProfile {
  if (personality === 'aggressive') {
    return {
      ...profile,
      cruise: clamp(profile.cruise + 0.05, 0.4, 0.96),
      climb: clamp(profile.climb + 0.04, 0.5, 1),
      brakeSlope: clamp(profile.brakeSlope - 0.04, 0.22, 0.7),
      mistakeRate: clamp(profile.mistakeRate + 0.03, 0, 0.28),
      recover: clamp(profile.recover + 0.02, 0.3, 0.95),
    };
  }
  if (personality === 'consistent') {
    return {
      ...profile,
      reaction: clamp(profile.reaction + 0.02, 0.08, 0.34),
      mistakeRate: clamp(profile.mistakeRate * 0.55, 0.008, 0.2),
      recover: clamp(profile.recover + 0.05, 0.3, 0.95),
      airSkill: clamp(profile.airSkill + 0.04, 0.2, 0.95),
    };
  }
  return {
    ...profile,
    lookAhead: clamp(profile.lookAhead - 2, 6, 22),
    brakeSlope: clamp(profile.brakeSlope - 0.07, 0.2, 0.7),
    airSkill: clamp(profile.airSkill + 0.08, 0.2, 0.96),
    mistakeRate: clamp(profile.mistakeRate + 0.05, 0, 0.3),
    cruise: clamp(profile.cruise + 0.03, 0.4, 0.96),
  };
}
