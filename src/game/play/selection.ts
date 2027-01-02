import type { BiomeId, ModeId, SaveData, VehicleId } from '../../shared/types';

/** What the player picked for free play. Contracts, trials, events, and the cup only borrow these fields. */
export interface OwnSelection {
  selectedVehicle: VehicleId;
  selectedBiome: BiomeId;
  selectedMode: ModeId;
}

export function takeSelection(save: SaveData): OwnSelection {
  return { selectedVehicle: save.selectedVehicle, selectedBiome: save.selectedBiome, selectedMode: save.selectedMode };
}

/** The save with the player's own choice back in place. Anything no longer unlocked is left as it is. */
export function giveBackSelection(save: SaveData, own: OwnSelection | null): SaveData {
  if (!own) return save;
  return {
    ...save,
    selectedVehicle: save.unlockedVehicles.includes(own.selectedVehicle) ? own.selectedVehicle : save.selectedVehicle,
    selectedBiome: save.unlockedBiomes.includes(own.selectedBiome) ? own.selectedBiome : save.selectedBiome,
    selectedMode: own.selectedMode,
  };
}
