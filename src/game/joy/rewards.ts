import type { SaveData } from '../../shared/types';
import type { JoyRewardId } from './state';

export function grantJoyReward(save: SaveData, id: JoyRewardId): SaveData {
  if (save.joy.grantedRewards.includes(id)) return save;
  let next = { ...save, joy: { ...save.joy, grantedRewards: [...save.joy.grantedRewards, id] } };
  if (id === 'festival-moss' && !next.cosmetics.unlockedPaints.includes('moss')) {
    next = {
      ...next,
      cosmetics: { ...next.cosmetics, unlockedPaints: [...next.cosmetics.unlockedPaints, 'moss'] },
    };
  }
  if (id === 'expedition-night-lid' && !next.driver.unlockedHelmets.includes('night')) {
    next = {
      ...next,
      driver: { ...next.driver, unlockedHelmets: [...next.driver.unlockedHelmets, 'night'] },
    };
  }
  if (id === 'rival-ember-lid' && !next.driver.unlockedHelmets.includes('ember')) {
    next = {
      ...next,
      driver: { ...next.driver, unlockedHelmets: [...next.driver.unlockedHelmets, 'ember'] },
    };
  }
  if (id === 'legend-banner' && !next.cosmetics.unlockedAccessories.includes('banner')) {
    next = {
      ...next,
      cosmetics: { ...next.cosmetics, unlockedAccessories: [...next.cosmetics.unlockedAccessories, 'banner'] },
    };
  }
  return next;
}

export function settleJoyRewards(save: SaveData): SaveData {
  let next = save;
  const festivalWins = next.joy.festivalClears.length;
  if (festivalWins >= 1) next = grantJoyReward(next, 'festival-moss');
  if (next.joy.expedition.completed) next = grantJoyReward(next, 'expedition-night-lid');
  const rivalWins = Object.values(next.joy.rivals).reduce((sum, story) => sum + story.wins, 0);
  if (rivalWins >= 3) next = grantJoyReward(next, 'rival-ember-lid');
  if (next.joy.lastMoments.length >= 3) next = grantJoyReward(next, 'legend-banner');
  return next;
}
