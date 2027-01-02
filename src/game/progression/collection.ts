import type { AccessoryId, HelmetId, OutfitId, SaveData } from '../../shared/types';

export const ACCESSORIES: Record<AccessoryId, { id: AccessoryId; name: string; cost: number; blurb: string }> = {
  none: { id: 'none', name: 'None', cost: 0, blurb: 'Clean bodywork.' },
  rack: { id: 'rack', name: 'Ridge rack', cost: 35, blurb: 'A roof rack for the long climb.' },
  spare: { id: 'spare', name: 'Trail spare', cost: 30, blurb: 'A mounted spare that does not change grip.' },
  banner: { id: 'banner', name: 'Summit banner', cost: 40, blurb: 'A short cloth mark behind the cabin.' },
  totem: { id: 'totem', name: 'Relic totem', cost: 0, blurb: 'Earned with a full set of relics in Treasure Expedition.' },
};

export const HELMETS: Record<HelmetId, { id: HelmetId; name: string; cost: number; color: string }> = {
  trail: { id: 'trail', name: 'Trail lid', cost: 0, color: '#e8b423' },
  ember: { id: 'ember', name: 'Ember lid', cost: 28, color: '#d4532a' },
  night: { id: 'night', name: 'Night lid', cost: 28, color: '#2a3344' },
};

export const OUTFITS: Record<OutfitId, { id: OutfitId; name: string; cost: number; color: string }> = {
  ranger: { id: 'ranger', name: 'Ranger kit', cost: 0, color: '#3f9a62' },
  rally: { id: 'rally', name: 'Rally kit', cost: 32, color: '#e8b423' },
  dusk: { id: 'dusk', name: 'Dusk kit', cost: 32, color: '#d4532a' },
};

export function defaultDriver() {
  return {
    helmet: 'trail' as HelmetId,
    outfit: 'ranger' as OutfitId,
    unlockedHelmets: ['trail'] as HelmetId[],
    unlockedOutfits: ['ranger'] as OutfitId[],
  };
}

export function canBuyAccessory(save: SaveData, id: AccessoryId): boolean {
  if (id === 'none' || ACCESSORIES[id].cost <= 0 || save.cosmetics.unlockedAccessories.includes(id)) return false;
  return save.currency >= ACCESSORIES[id].cost;
}

export function buyAccessory(save: SaveData, id: AccessoryId): SaveData {
  if (id === 'none' || save.cosmetics.unlockedAccessories.includes(id)) {
    return { ...save, cosmetics: { ...save.cosmetics, accessory: id } };
  }
  if (!canBuyAccessory(save, id)) return save;
  return {
    ...save,
    currency: save.currency - ACCESSORIES[id].cost,
    cosmetics: {
      ...save.cosmetics,
      accessory: id,
      unlockedAccessories: [...save.cosmetics.unlockedAccessories, id],
    },
  };
}

export function canBuyHelmet(save: SaveData, id: HelmetId): boolean {
  if (save.driver.unlockedHelmets.includes(id)) return false;
  return save.currency >= HELMETS[id].cost;
}

export function buyHelmet(save: SaveData, id: HelmetId): SaveData {
  if (save.driver.unlockedHelmets.includes(id)) {
    return { ...save, driver: { ...save.driver, helmet: id } };
  }
  if (!canBuyHelmet(save, id)) return save;
  return {
    ...save,
    currency: save.currency - HELMETS[id].cost,
    driver: {
      ...save.driver,
      helmet: id,
      unlockedHelmets: [...save.driver.unlockedHelmets, id],
    },
  };
}

export function canBuyOutfit(save: SaveData, id: OutfitId): boolean {
  if (save.driver.unlockedOutfits.includes(id)) return false;
  return save.currency >= OUTFITS[id].cost;
}

export function buyOutfit(save: SaveData, id: OutfitId): SaveData {
  if (save.driver.unlockedOutfits.includes(id)) {
    return { ...save, driver: { ...save.driver, outfit: id } };
  }
  if (!canBuyOutfit(save, id)) return save;
  return {
    ...save,
    currency: save.currency - OUTFITS[id].cost,
    driver: {
      ...save.driver,
      outfit: id,
      unlockedOutfits: [...save.driver.unlockedOutfits, id],
    },
  };
}
