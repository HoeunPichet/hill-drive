import type { SaveData } from '../../shared/types';
import type { JoyRewardId } from './state';

export const EMBER_LID_WINS = 3;
export const BANNER_MOMENT_KINDS = 4;

export interface JoyRewardInfo {
  id: JoyRewardId;
  name: string;
  how: string;
  have: number;
  need: number;
  owned: boolean;
}

export function grantJoyReward(save: SaveData, id: JoyRewardId): SaveData {
  if (save.joy.grantedRewards.includes(id)) return save;
  const next = { ...save, joy: { ...save.joy, grantedRewards: [...save.joy.grantedRewards, id] } };
  if (id === 'festival-moss') {
    return { ...next, cosmetics: { ...next.cosmetics, unlockedPaints: withItem(next.cosmetics.unlockedPaints, 'moss') } };
  }
  if (id === 'legend-banner') {
    return { ...next, cosmetics: { ...next.cosmetics, unlockedAccessories: withItem(next.cosmetics.unlockedAccessories, 'banner') } };
  }
  const helmet = id === 'expedition-night-lid' ? 'night' : 'ember';
  return { ...next, driver: { ...next.driver, unlockedHelmets: withItem(next.driver.unlockedHelmets, helmet) } };
}

function withItem<T>(items: T[], item: T): T[] {
  return items.includes(item) ? items : [...items, item];
}

function momentKinds(save: SaveData): number {
  return new Set(save.joy.lastMoments.map((moment) => moment.kind)).size;
}

/** Every reward that only play can unlock, with the live count, so a screen can show the way to it. */
export function joyRewards(save: SaveData): JoyRewardInfo[] {
  const row = (id: JoyRewardId, name: string, how: string, have: number, need: number): JoyRewardInfo => {
    const owned = save.joy.grantedRewards.includes(id);
    return { id, name, how, have: owned ? need : Math.min(need, have), need, owned };
  };
  return [
    row('festival-moss', 'Moss paint', 'Clear any Festival activity', save.joy.festivalClears.length, 1),
    row('expedition-night-lid', 'Night helmet', 'Finish an Expedition', save.joy.expedition.runs, 1),
    row('rival-ember-lid', 'Ember helmet', `Beat Blaze ${EMBER_LID_WINS} times`, save.joy.rivals['bot-1']?.wins ?? 0, EMBER_LID_WINS),
    row('legend-banner', 'Summit banner', `Earn ${BANNER_MOMENT_KINDS} different moments in one run`, momentKinds(save), BANNER_MOMENT_KINDS),
  ];
}

export function settleJoyRewards(save: SaveData): SaveData {
  let next = save;
  for (const reward of joyRewards(save)) {
    if (!reward.owned && reward.have >= reward.need) next = grantJoyReward(next, reward.id);
  }
  return next;
}

