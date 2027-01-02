import { VEHICLES } from '../../shared/config';
import type { BiomeId, ModeId, SaveData, VehicleId } from '../../shared/types';
import { specialsOf } from '../specials/state';
import { BIOMES } from '../terrain/biomes';
import { bestInBiome, recordList } from './profile';

export type AchievementCategory =
  | 'driving'
  | 'racing'
  | 'stunts'
  | 'vehicles'
  | 'environments'
  | 'garage'
  | 'career'
  | 'special';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'legendary';

export interface AchievementDef {
  id: string;
  name: string;
  blurb: string;
  category: AchievementCategory;
  tier: AchievementTier;
  target: number;
}

export interface AchievementContext {
  distance?: number;
  biome?: BiomeId;
  vehicleId?: VehicleId;
  mode?: ModeId;
  flips?: number;
  cleanLandings?: number;
  stuntChains?: number;
  finished?: boolean;
  practice?: boolean;
  racePlace?: number;
  raceWon?: boolean;
  raceDifficulty?: string;
  raceDistance?: number;
  revivals?: number;
  coinsCollected?: number;
  fuelLeft?: number;
  elapsed?: number;
  flowPeak?: number;
  airtime?: number;
  weather?: string;
  weatherEffect?: string;
}

export const ACHIEVEMENT_CATEGORIES: { id: AchievementCategory | 'all'; name: string }[] = [
  { id: 'all', name: 'All' },
  { id: 'driving', name: 'Driving' },
  { id: 'racing', name: 'Bot Race' },
  { id: 'stunts', name: 'Stunts' },
  { id: 'vehicles', name: 'Vehicles' },
  { id: 'environments', name: 'Environments' },
  { id: 'garage', name: 'Garage' },
  { id: 'career', name: 'Career' },
  { id: 'special', name: 'Special' },
];

function def(
  id: string,
  name: string,
  blurb: string,
  category: AchievementCategory,
  tier: AchievementTier,
  target = 1,
): AchievementDef {
  return { id, name, blurb, category, tier, target };
}

/** Ids are stored in saves, so a target may move but an id never goes away. An unlocked one stays unlocked. */
export const ACHIEVEMENTS: AchievementDef[] = [
  def('first-ride', 'First Ride', 'Finish any run.', 'driving', 'bronze'),
  def('century', 'Century Ridge', 'Travel 100 m in one run.', 'driving', 'bronze', 100),
  def('clean-landing', 'Clean Landing', 'Land a jump under control.', 'stunts', 'bronze'),
  def('flip-master', 'Flip Master', 'Land a completed flip.', 'stunts', 'silver'),
  def('trail-regular', 'Trail Regular', 'Reach 250 m on Countryside.', 'environments', 'bronze', 250),
  def('dune-crosser', 'Dune Crosser', 'Unlock or drive the Desert.', 'environments', 'bronze'),
  def('snow-line', 'Snow Line', 'Unlock or drive Snow Highlands.', 'environments', 'bronze'),
  def('jungle-trail', 'Jungle Trail', 'Unlock or drive Jungle Trail.', 'environments', 'silver'),
  def('ash-ridge', 'Ash Ridge', 'Unlock or drive Volcanic Ridge.', 'environments', 'silver'),
  def('garage-hand', 'Garage Hand', 'Buy any upgrade.', 'garage', 'bronze'),
  def('vehicle-mastery', 'Vehicle Mastery', 'Unlock every vehicle.', 'vehicles', 'legendary', Object.keys(VEHICLES).length),
  def('vehicle-regular', 'Vehicle Regular', 'Complete 20 runs in one vehicle.', 'vehicles', 'silver', 20),
  def('career-start', 'Career Start', 'Complete four career challenges.', 'career', 'bronze', 4),
  def('career-summit', 'Career Summit', 'Complete every career challenge.', 'career', 'legendary', 12),

  def('first-kilometer', 'First Kilometer', 'Travel 1,000 m in one run.', 'driving', 'silver', 1000),
  def('ridge-walker', 'Ridge Walker', 'Travel 500 m in one run.', 'driving', 'bronze', 500),
  def('long-haul', 'Long Haul', 'Travel 2,000 m in one run.', 'driving', 'gold', 2000),
  def('marathon-ridge', 'Marathon Ridge', 'Travel 5,000 m in one run.', 'driving', 'legendary', 5000),
  def('best-250', 'Quarter Ridge', 'Set a personal best of 250 m.', 'driving', 'bronze', 250),
  def('best-750', 'Three-Quarter Ridge', 'Set a personal best of 750 m.', 'driving', 'silver', 750),
  def('best-1500', 'Summit Approach', 'Set a personal best of 1,500 m.', 'driving', 'gold', 1500),
  def('runs-5', 'Five Starts', 'Settle five runs.', 'driving', 'bronze', 5),
  def('runs-20', 'Ridge Regular', 'Settle forty runs.', 'driving', 'silver', 40),
  def('runs-50', 'Seasoned Driver', 'Settle 120 runs.', 'driving', 'gold', 120),
  def('challenge-finish', 'Challenge Closed', 'Finish a challenge course.', 'driving', 'silver'),
  def('time-trial-finish', 'Clock Beater', 'Finish a time trial.', 'driving', 'silver'),
  def('practice-mile', 'Practice Mile', 'Travel 400 m in Practice.', 'driving', 'bronze', 400),
  def('coin-haul', 'Coin Haul', 'Collect 30 coins in one run.', 'driving', 'bronze', 30),
  def('coin-rich', 'Ridge Purse', 'Collect 100 coins in one run.', 'driving', 'silver', 100),
  def('fuel-reserve', 'Reserve Tank', 'Finish a course with 20 fuel left.', 'driving', 'silver', 20),

  def('race-debut', 'Grid Debut', 'Settle a Bot Race.', 'racing', 'bronze'),
  def('race-finish', 'Checkered Ridge', 'Finish a Bot Race.', 'racing', 'bronze'),
  def('race-podium', 'Podium Dust', 'Finish a Bot Race in the top three.', 'racing', 'silver'),
  def('race-win', 'Grid Winner', 'Win a Bot Race.', 'racing', 'gold'),
  def('race-wins-3', 'Triple Crown', 'Win five Bot Races.', 'racing', 'gold', 5),
  def('race-wins-8', 'Ridge Champion', 'Win twenty Bot Races.', 'racing', 'legendary', 20),
  def('race-easy-win', 'Easy Pace', 'Win an Easy Bot Race.', 'racing', 'bronze'),
  def('race-medium-win', 'Matched Pace', 'Win a Medium Bot Race.', 'racing', 'silver'),
  def('race-hard-win', 'Hard Mode Champion', 'Win a Hard Bot Race.', 'racing', 'gold'),
  def('race-2k', 'Two-Kilometer Grid', 'Finish a 2,000 m Bot Race.', 'racing', 'silver', 2000),
  def('race-5k', 'Five-Kilometer Grid', 'Finish a 5,000 m Bot Race.', 'racing', 'gold', 5000),
  def('race-clean', 'Clean Grid', 'Finish a Bot Race with no revival.', 'racing', 'gold'),
  def('race-comeback', 'One-Second Return', 'Finish a Bot Race after a revival.', 'racing', 'silver'),
  def('race-field', 'Full Grid', 'Beat at least two of three opponents.', 'racing', 'bronze'),
  def('race-races-5', 'Grid Regular', 'Settle fifteen Bot Races.', 'racing', 'silver', 15),

  def('air-time', 'Hang Time', 'Spend four seconds in the air in one run.', 'stunts', 'bronze'),
  def('double-landing', 'Double Kiss', 'Land two clean jumps in one run.', 'stunts', 'silver', 2),
  def('triple-landing', 'Triple Kiss', 'Land three clean jumps in one run.', 'stunts', 'gold', 3),
  def('flip-double', 'Double Flip', 'Land two flips in one run.', 'stunts', 'gold', 2),
  def('stunt-chain', 'Linked Air', 'Complete a stunt chain.', 'stunts', 'silver'),
  def('stunt-chain-3', 'Chain Rider', 'Reach a three-link stunt chain.', 'stunts', 'gold', 3),
  def('best-flips-3', 'Flip Ledger', 'Record three flips as a personal best.', 'stunts', 'silver', 3),
  def('best-landings-4', 'Landing Ledger', 'Land twelve clean jumps in one run.', 'stunts', 'gold', 12),
  def('flow-peak', 'Apex Flow', 'Reach a Flow peak of 65.', 'stunts', 'silver', 65),
  def('flow-high', 'High Flow', 'Reach a Flow peak of 95.', 'stunts', 'gold', 95),
  def('air-and-land', 'Air Then Earth', 'Land a clean jump and a flip in the same run.', 'stunts', 'gold'),
  def('controlled-drop', 'Soft Hands', 'Land cleanly after a long drop.', 'stunts', 'silver'),
  def('chain-and-flip', 'Show Run', 'Flip and chain stunts in one run.', 'stunts', 'legendary'),
  def('landing-five', 'Feather Five', 'Land five clean jumps in one run.', 'stunts', 'legendary', 5),
  def('flip-air', 'Sky Script', 'Flip during a run that also earns airtime.', 'stunts', 'silver'),

  def('own-buggy', 'Dune Keys', 'Unlock the Dune Buggy.', 'vehicles', 'bronze'),
  def('own-crawler', 'Crawler Keys', 'Unlock the Rock Crawler.', 'vehicles', 'bronze'),
  def('own-rally', 'Rally Keys', 'Unlock the Ridge Rally.', 'vehicles', 'silver'),
  def('own-monster', 'Hauler Keys', 'Unlock the Crag Hauler.', 'vehicles', 'silver'),
  def('own-dirt-bike', 'Two-Wheel Keys', 'Unlock the Ridge Dirt Bike.', 'vehicles', 'silver'),
  def('own-adventure-bike', 'Tourer Keys', 'Unlock the Trail Adventure Bike.', 'vehicles', 'silver'),
  def('own-modern-rally', 'Hatch Keys', 'Unlock the Apex Hatch.', 'vehicles', 'silver'),
  def('own-suv', 'Range Keys', 'Unlock the Range SUV.', 'vehicles', 'gold'),
  def('own-pickup', 'Bed Keys', 'Unlock the Haul Pickup.', 'vehicles', 'gold'),
  def('own-electric', 'Volt Keys', 'Unlock the Volt Ridge.', 'vehicles', 'gold'),
  def('drive-bike', 'Two-Wheel Master', 'Settle a run on a motorcycle.', 'vehicles', 'gold'),
  def('drive-modern', 'Modern Line', 'Settle a run in a modern vehicle.', 'vehicles', 'gold'),
  def('bike-kilometer', 'Dirt Kilometer', 'Travel 1,000 m on a motorcycle.', 'vehicles', 'legendary', 1000),
  def('jeep-regular', 'Jeep Regular', 'Complete 40 runs in the Trail Jeep.', 'vehicles', 'silver', 40),
  def('class-collector', 'Class Collector', 'Own a trail vehicle, a motorcycle, and a modern vehicle.', 'vehicles', 'legendary', 3),

  def('country-500', 'Pasture Line', 'Reach 500 m on Countryside.', 'environments', 'silver', 500),
  def('desert-250', 'Dune Line', 'Reach 250 m on Desert.', 'environments', 'silver', 250),
  def('desert-king', 'Desert King', 'Reach 1,000 m on Desert.', 'environments', 'gold', 1000),
  def('snow-250', 'White Line', 'Reach 250 m on Snow Highlands.', 'environments', 'silver', 250),
  def('snow-king', 'Snow King', 'Reach 1,000 m on Snow Highlands.', 'environments', 'gold', 1000),
  def('jungle-250', 'Canopy Line', 'Reach 250 m on Jungle Trail.', 'environments', 'silver', 250),
  def('jungle-king', 'Jungle King', 'Reach 1,000 m on Jungle Trail.', 'environments', 'gold', 1000),
  def('volcanic-250', 'Ash Line', 'Reach 250 m on Volcanic Ridge.', 'environments', 'silver', 250),
  def('volcanic-king', 'Ash King', 'Reach 1,000 m on Volcanic Ridge.', 'environments', 'gold', 1000),
  def('all-biomes', 'Five Ridges', 'Unlock every environment.', 'environments', 'gold', 5),
  def('biome-tour', 'Biome Tour', 'Settle a run in every environment.', 'environments', 'legendary', 5),
  def('country-finish', 'Home Finish', 'Finish a Countryside course.', 'environments', 'bronze'),
  def('weather-named', 'Named Weather', 'Drive 500 m in one run with a weather effect.', 'environments', 'bronze'),
  def('mud-run', 'Mud Line', 'Finish a Jungle Trail course.', 'environments', 'bronze'),
  def('ice-run', 'Ice Line', 'Finish a Snow Highlands course.', 'environments', 'bronze'),

  def('upgrade-engine', 'Tuned Motor', 'Buy an engine upgrade.', 'garage', 'bronze'),
  def('upgrade-grip', 'Fresh Rubber', 'Buy a grip upgrade.', 'garage', 'bronze'),
  def('upgrade-suspension', 'Long Travel', 'Buy a suspension upgrade.', 'garage', 'bronze'),
  def('upgrade-brakes', 'Hard Bite', 'Buy a brake upgrade.', 'garage', 'bronze'),
  def('upgrade-fuel', 'Deep Tank', 'Buy a fuel upgrade.', 'garage', 'bronze'),
  def('upgrade-max', 'Maxed Part', 'Raise any upgrade to level 5.', 'garage', 'gold', 5),
  def('paint-shop', 'Paint Shop', 'Unlock a paint other than stock.', 'garage', 'silver'),
  def('wheel-shop', 'Wheel Shop', 'Unlock a wheel style other than stock.', 'garage', 'silver'),
  def('coin-bank', 'Coin Bank', 'Hold 1,000 coins.', 'garage', 'silver', 1000),
  def('coin-vault', 'Coin Vault', 'Hold 5,000 coins.', 'garage', 'gold', 5000),
  def('full-garage', 'Full Garage', 'Unlock every vehicle and one extra paint.', 'garage', 'legendary'),

  def('career-one', 'First Brief', 'Complete one career challenge.', 'career', 'bronze', 1),
  def('career-eight', 'Mid Brief', 'Complete eight career challenges.', 'career', 'silver', 8),
  def('career-gold', 'Gold Brief', 'Earn a gold career medal.', 'career', 'gold'),
  def('career-three-gold', 'Gold Shelf', 'Earn three gold career medals.', 'career', 'legendary', 3),
  def('weekly-claim', 'Weekly Mark', 'Claim a weekly challenge.', 'career', 'silver'),
  def('rotation-claim', 'Daily Mark', 'Claim a daily rotation challenge.', 'career', 'bronze'),
  def('custom-course', 'Local Course', 'Save a local custom course.', 'career', 'bronze'),
  def('cup-start', 'Cup Entry', 'Start a Summit Cup.', 'career', 'silver'),
  def('cup-trophy', 'Summit Cup', 'Win the Summit Cup.', 'career', 'legendary'),
  def('career-claimed', 'Paid Brief', 'Claim a career reward.', 'career', 'bronze'),

  def('flawless-run', 'Flawless Run', 'Finish a timed course with three clean landings and no flip.', 'special', 'gold'),
  def('gold-collector', 'Gold Collector', 'Unlock 40 achievements.', 'special', 'gold', 40),
  def('silver-shelf', 'Silver Shelf', 'Unlock 80 achievements.', 'special', 'legendary', 80),
  def('night-headlights', 'Night Lamps', 'Drive with headlights enabled.', 'special', 'bronze'),
  def('ghost-line', 'Ghost Line', 'Save a personal-best ghost.', 'special', 'silver'),

  def('boss-first', 'Gate Opened', 'Beat Drover in a Boss Race.', 'racing', 'bronze'),
  def('boss-all', 'Name on the Summit', 'Beat all five bosses.', 'racing', 'legendary', 5),
  def('boss-stars', 'Nothing to Prove', 'Earn 12 boss stars.', 'racing', 'gold', 12),
  def('elimination-win', 'Last One Standing', 'Win an Elimination Race.', 'racing', 'silver'),
  def('elimination-streak', 'Hard to Shake', 'Win three Elimination Races in a row.', 'racing', 'gold', 3),
  def('stunt-gold', 'Crowd on Its Feet', 'Earn a gold medal in a Stunt Arena.', 'stunts', 'gold'),
  def('cargo-three', 'Steady Hands', 'Deliver three cargo jobs.', 'driving', 'silver', 3),
  def('cargo-top', 'Not a Scratch', 'Deliver a cargo job with grade S.', 'driving', 'gold'),
  def('relic-first', 'Something Shiny', 'Find a relic.', 'special', 'bronze'),
  def('relic-set', 'Full Cabinet', 'Find every relic of one environment.', 'special', 'gold', 5),
  def('arcade-kilometer', 'Borrowed Time', 'Reach 1,000 m in an Arcade Run.', 'driving', 'gold', 1000),
];

/** Progress of the achievements that the special modes count, from their own records. */
function specialProgress(save: SaveData, id: string): number | null {
  const state = specialsOf(save);
  const bosses = Object.values(state.bosses);
  const jobs = Object.values(state.cargo);
  const streaks = Object.values(state.elimination);
  switch (id) {
    case 'boss-first':
      return state.bosses.drover?.wins ? 1 : 0;
    case 'boss-all':
      return bosses.filter((item) => item.wins > 0).length;
    case 'boss-stars':
      return bosses.reduce((sum, item) => sum + item.stars, 0);
    case 'elimination-win':
      return streaks.some((item) => item.wins > 0) ? 1 : 0;
    case 'elimination-streak':
      return Math.max(0, ...streaks.map((item) => item.bestStreak));
    case 'stunt-gold':
      return Object.values(state.stunt).some((item) => item.medal === 'gold') ? 1 : 0;
    case 'cargo-three':
      return jobs.length;
    case 'cargo-top':
      return jobs.some((item) => item.grade === 'S') ? 1 : 0;
    case 'relic-first':
      return state.relics.length > 0 ? 1 : 0;
    case 'relic-set':
      return Math.max(0, ...(Object.keys(BIOMES) as BiomeId[]).map((biome) => state.relics.filter((item) => item.startsWith(`relic-${biome}-`)).length));
    case 'arcade-kilometer':
      return Math.max(0, ...Object.values(state.arcade));
    default:
      return null;
  }
}

export function unlockAchievements(current: string[], candidates: string[]): { next: string[]; gained: string[] } {
  const set = new Set(current);
  const gained: string[] = [];
  for (const id of candidates) {
    if (!ACHIEVEMENTS.some((item) => item.id === id) || set.has(id)) continue;
    set.add(id);
    gained.push(id);
  }
  return { next: [...set], gained };
}

function ownedClassCount(save: SaveData): number {
  const classes = new Set(save.unlockedVehicles.map((id) => VEHICLES[id]?.vehicleClass).filter(Boolean));
  return classes.size;
}

function masteryRuns(save: SaveData, id: VehicleId): number {
  return save.mastery[id]?.runs ?? 0;
}

function bestMasteryDistance(save: SaveData, id: VehicleId): number {
  return save.mastery[id]?.bestDistance ?? 0;
}

/** Places whose achievements ask for a distance. The longest drive anywhere used to count for Countryside. */
const BIOME_DISTANCE: Record<string, BiomeId> = {
  'trail-regular': 'countryside',
  'country-500': 'countryside',
  'desert-250': 'desert',
  'desert-king': 'desert',
  'snow-250': 'snow',
  'snow-king': 'snow',
  'jungle-250': 'jungle',
  'jungle-king': 'jungle',
  'volcanic-250': 'volcanic',
  'volcanic-king': 'volcanic',
};
/** Asked of a single run and not stored between runs, so a progress bar would always read zero. */
const SINGLE_RUN = new Set(['practice-mile', 'fuel-reserve']);

export function achievementHasProgress(item: AchievementDef): boolean {
  return item.target > 1 && !SINGLE_RUN.has(item.id);
}

/** Locked achievements closest to done, for the top of the Records page. */
export function nearestAchievements(save: SaveData, count = 3): { item: AchievementDef; progress: number }[] {
  return ACHIEVEMENTS.filter((item) => achievementHasProgress(item) && !save.achievements.includes(item.id))
    .map((item) => ({ item, progress: Math.min(item.target, achievementProgress(save, item)) }))
    .filter((entry) => entry.progress > 0)
    .sort((a, b) => b.progress / b.item.target - a.progress / a.item.target)
    .slice(0, count);
}

function biomesDriven(save: SaveData): number {
  return new Set(recordList(save).filter((row) => row.bestDistance > 0).map((row) => row.biome)).size;
}

function longestRaceFinish(save: SaveData): number {
  return Math.max(0, ...Object.keys(save.raceStats.bestTimes).map((key) => Number(key.split(':')[3]) || 0));
}

export function achievementProgress(save: SaveData, item: AchievementDef, ctx: AchievementContext = {}): number {
  const special = specialProgress(save, item.id);
  if (special != null) return special;
  switch (item.id) {
    case 'century':
    case 'ridge-walker':
    case 'first-kilometer':
    case 'long-haul':
    case 'marathon-ridge':
      return Math.max(save.bestDistance, ctx.distance ?? 0);
    case 'best-250':
    case 'best-750':
    case 'best-1500':
      return save.bestDistance;
    case 'runs-5':
    case 'runs-20':
    case 'runs-50':
      return save.stats.totalRuns;
    case 'vehicle-mastery':
      return save.unlockedVehicles.length;
    case 'vehicle-regular':
      return Math.max(0, ...Object.values(save.mastery).map((entry) => entry.runs));
    case 'career-start':
    case 'career-summit':
    case 'career-one':
    case 'career-eight':
      return save.career.completed.length;
    case 'race-wins-3':
    case 'race-wins-8':
      return save.raceStats.wins;
    case 'race-races-5':
      return save.raceStats.races;
    case 'double-landing':
    case 'triple-landing':
    case 'landing-five':
      return Math.max(save.stats.bestCleanLandings, ctx.cleanLandings ?? 0);
    case 'flip-double':
    case 'best-flips-3':
      return Math.max(save.stats.bestFlips, ctx.flips ?? 0);
    case 'stunt-chain-3':
      return Math.max(save.stats.bestStuntChains, ctx.stuntChains ?? 0);
    case 'flow-peak':
    case 'flow-high':
      return Math.max(save.stats.bestFlow, ctx.flowPeak ?? 0);
    case 'coin-haul':
    case 'coin-rich':
      return Math.max(save.stats.bestCoins, ctx.coinsCollected ?? 0);
    case 'race-2k':
    case 'race-5k':
      return longestRaceFinish(save);
    case 'biome-tour':
      return biomesDriven(save);
    case 'jeep-regular':
      return masteryRuns(save, 'ridge-runner');
    case 'bike-kilometer':
      return Math.max(bestMasteryDistance(save, 'dirt-bike'), bestMasteryDistance(save, 'adventure-bike'));
    case 'class-collector':
      return ownedClassCount(save);
    case 'all-biomes':
      return save.unlockedBiomes.length;
    case 'upgrade-max':
      return Math.max(...Object.values(save.upgrades));
    case 'coin-bank':
    case 'coin-vault':
      return save.currency;
    case 'career-three-gold':
      return Object.values(save.career.medals).filter((medal) => medal === 'gold').length;
    case 'gold-collector':
    case 'silver-shelf':
      return save.achievements.length;
    default:
      if (BIOME_DISTANCE[item.id]) {
        const biome = BIOME_DISTANCE[item.id]!;
        return Math.max(bestInBiome(save, biome), ctx.biome === biome ? (ctx.distance ?? 0) : 0);
      }
      return save.achievements.includes(item.id) ? item.target : 0;
  }
}

export function evaluateAchievements(save: SaveData, ctx: AchievementContext = {}): string[] {
  if (ctx.practice) return (ctx.distance ?? 0) >= 400 ? ['practice-mile'] : [];
  const candidates: string[] = [];
  const distance = ctx.distance ?? 0;
  const biome = ctx.biome;
  const vehicleId = ctx.vehicleId;
  const vehicle = vehicleId ? VEHICLES[vehicleId] : null;
  const finished = Boolean(ctx.finished);
  const flips = ctx.flips ?? 0;
  const landings = ctx.cleanLandings ?? 0;
  const chains = ctx.stuntChains ?? 0;

  if (distance > 0 || finished || save.stats.totalRuns > 0) candidates.push('first-ride');
  if (distance >= 100 || save.bestDistance >= 100) candidates.push('century');
  if (landings > 0 || save.stats.bestCleanLandings > 0) candidates.push('clean-landing');
  if (flips > 0 || save.stats.bestFlips > 0) candidates.push('flip-master');
  if (biome === 'countryside' && distance >= 250) candidates.push('trail-regular');
  if (biome === 'desert' || save.unlockedBiomes.includes('desert')) candidates.push('dune-crosser');
  if (biome === 'snow' || save.unlockedBiomes.includes('snow')) candidates.push('snow-line');
  if (biome === 'jungle' || save.unlockedBiomes.includes('jungle')) candidates.push('jungle-trail');
  if (biome === 'volcanic' || save.unlockedBiomes.includes('volcanic')) candidates.push('ash-ridge');
  if (save.unlockedVehicles.length >= Object.keys(VEHICLES).length) candidates.push('vehicle-mastery');
  if (save.career.completed.length >= 4) candidates.push('career-start');
  if (save.career.completed.length >= 12) candidates.push('career-summit');
  if (Object.values(save.mastery).some((entry) => entry.runs >= 20)) candidates.push('vehicle-regular');

  if (distance >= 500 || save.bestDistance >= 500) candidates.push('ridge-walker');
  if (distance >= 1000 || save.bestDistance >= 1000) candidates.push('first-kilometer');
  if (distance >= 2000 || save.bestDistance >= 2000) candidates.push('long-haul');
  if (distance >= 5000 || save.bestDistance >= 5000) candidates.push('marathon-ridge');
  if (save.bestDistance >= 250) candidates.push('best-250');
  if (save.bestDistance >= 750) candidates.push('best-750');
  if (save.bestDistance >= 1500) candidates.push('best-1500');
  if (save.stats.totalRuns >= 5) candidates.push('runs-5');
  if (save.stats.totalRuns >= 40) candidates.push('runs-20');
  if (save.stats.totalRuns >= 120) candidates.push('runs-50');
  if (ctx.mode === 'challenge' && finished) candidates.push('challenge-finish');
  if (ctx.mode === 'time-trial' && finished) candidates.push('time-trial-finish');
  if (ctx.mode === 'practice' && distance >= 400) candidates.push('practice-mile');
  if ((ctx.coinsCollected ?? 0) >= 30) candidates.push('coin-haul');
  if ((ctx.coinsCollected ?? 0) >= 100) candidates.push('coin-rich');
  if (finished && (ctx.fuelLeft ?? 0) >= 20) candidates.push('fuel-reserve');

  if (save.raceStats.races >= 1) candidates.push('race-debut');
  if (ctx.mode === 'race' && finished) candidates.push('race-finish');
  if (ctx.mode === 'race' && (ctx.racePlace ?? 99) <= 3 && finished) candidates.push('race-podium');
  if (ctx.raceWon || save.raceStats.wins >= 1) candidates.push('race-win');
  if (save.raceStats.wins >= 5) candidates.push('race-wins-3');
  if (save.raceStats.wins >= 20) candidates.push('race-wins-8');
  if (ctx.raceWon && ctx.raceDifficulty === 'easy') candidates.push('race-easy-win');
  if (ctx.raceWon && ctx.raceDifficulty === 'medium') candidates.push('race-medium-win');
  if (ctx.raceWon && ctx.raceDifficulty === 'hard') candidates.push('race-hard-win');
  if (ctx.mode === 'race' && finished && (ctx.raceDistance ?? 0) >= 2000) candidates.push('race-2k');
  if (ctx.mode === 'race' && finished && (ctx.raceDistance ?? 0) >= 5000) candidates.push('race-5k');
  if (ctx.mode === 'race' && finished && (ctx.revivals ?? 1) === 0) candidates.push('race-clean');
  if (ctx.mode === 'race' && finished && (ctx.revivals ?? 0) > 0) candidates.push('race-comeback');
  if (ctx.mode === 'race' && finished && (ctx.racePlace ?? 99) <= 2 && save.raceConfig.opponents >= 3) candidates.push('race-field');
  if (save.raceStats.races >= 15) candidates.push('race-races-5');

  if (landings >= 2 || save.stats.bestCleanLandings >= 2) candidates.push('double-landing');
  if (landings >= 3 || save.stats.bestCleanLandings >= 3) candidates.push('triple-landing');
  if (landings >= 5 || save.stats.bestCleanLandings >= 5) candidates.push('landing-five');
  if (flips >= 2 || save.stats.bestFlips >= 2) candidates.push('flip-double');
  if (chains >= 1 || save.stats.bestStuntChains >= 1) candidates.push('stunt-chain');
  if (chains >= 3 || save.stats.bestStuntChains >= 3) candidates.push('stunt-chain-3');
  if (save.stats.bestFlips >= 3) candidates.push('best-flips-3');
  if (save.stats.bestCleanLandings >= 12) candidates.push('best-landings-4');
  if (landings > 0 && flips > 0) candidates.push('air-and-land');
  if (landings > 0 && (ctx.airtime ?? 0) >= 0.7) candidates.push('controlled-drop');
  if (flips > 0 && chains > 0) candidates.push('chain-and-flip');
  if (flips > 0 && (ctx.airtime ?? 0) >= 0.45) candidates.push('flip-air');
  if ((ctx.airtime ?? 0) >= 4) candidates.push('air-time');

  if (save.unlockedVehicles.includes('summit-buggy')) candidates.push('own-buggy');
  if (save.unlockedVehicles.includes('peak-hauler')) candidates.push('own-crawler');
  if (save.unlockedVehicles.includes('rally-car')) candidates.push('own-rally');
  if (save.unlockedVehicles.includes('monster-truck')) candidates.push('own-monster');
  if (save.unlockedVehicles.includes('dirt-bike')) candidates.push('own-dirt-bike');
  if (save.unlockedVehicles.includes('adventure-bike')) candidates.push('own-adventure-bike');
  if (save.unlockedVehicles.includes('modern-rally')) candidates.push('own-modern-rally');
  if (save.unlockedVehicles.includes('adventure-suv')) candidates.push('own-suv');
  if (save.unlockedVehicles.includes('performance-pickup')) candidates.push('own-pickup');
  if (save.unlockedVehicles.includes('electric-offroader')) candidates.push('own-electric');
  if (vehicle?.vehicleClass === 'bike' && (distance > 0 || finished)) candidates.push('drive-bike');
  if (vehicle?.vehicleClass === 'modern' && (distance > 0 || finished)) candidates.push('drive-modern');
  if (vehicle?.vehicleClass === 'bike' && distance >= 1000) candidates.push('bike-kilometer');
  if (masteryRuns(save, 'ridge-runner') >= 40) candidates.push('jeep-regular');
  if (ownedClassCount(save) >= 3) candidates.push('class-collector');

  if (biome === 'countryside' && distance >= 500) candidates.push('country-500');
  if (biome === 'desert' && distance >= 250) candidates.push('desert-250');
  if (biome === 'desert' && distance >= 1000) candidates.push('desert-king');
  if (biome === 'snow' && distance >= 250) candidates.push('snow-250');
  if (biome === 'snow' && distance >= 1000) candidates.push('snow-king');
  if (biome === 'jungle' && distance >= 250) candidates.push('jungle-250');
  if (biome === 'jungle' && distance >= 1000) candidates.push('jungle-king');
  if (biome === 'volcanic' && distance >= 250) candidates.push('volcanic-250');
  if (biome === 'volcanic' && distance >= 1000) candidates.push('volcanic-king');
  if (save.unlockedBiomes.length >= 5) candidates.push('all-biomes');
  if (biome === 'countryside' && finished) candidates.push('country-finish');
  if (biome === 'jungle' && finished) candidates.push('mud-run');
  if (biome === 'snow' && finished) candidates.push('ice-run');
  if (biome && distance >= 500 && Boolean(ctx.weatherEffect)) candidates.push('weather-named');
  if (Math.max(save.stats.bestFlow, ctx.flowPeak ?? 0) >= 65) candidates.push('flow-peak');
  if (Math.max(save.stats.bestFlow, ctx.flowPeak ?? 0) >= 95) candidates.push('flow-high');

  if (save.upgrades.engine > 0) candidates.push('upgrade-engine', 'garage-hand');
  if (save.upgrades.grip > 0) candidates.push('upgrade-grip', 'garage-hand');
  if (save.upgrades.suspension > 0) candidates.push('upgrade-suspension', 'garage-hand');
  if (save.upgrades.brakes > 0) candidates.push('upgrade-brakes', 'garage-hand');
  if (save.upgrades.fuel > 0) candidates.push('upgrade-fuel', 'garage-hand');
  if (Object.values(save.upgrades).some((level) => level >= 5)) candidates.push('upgrade-max');
  if (save.cosmetics.unlockedPaints.some((id) => id !== 'stock')) candidates.push('paint-shop');
  if (save.cosmetics.unlockedWheels.some((id) => id !== 'stock')) candidates.push('wheel-shop');
  if (save.currency >= 1000) candidates.push('coin-bank');
  if (save.currency >= 5000) candidates.push('coin-vault');
  if (save.unlockedVehicles.length >= Object.keys(VEHICLES).length && save.cosmetics.unlockedPaints.length > 1) {
    candidates.push('full-garage');
  }

  if (save.career.completed.length >= 1) candidates.push('career-one');
  if (save.career.completed.length >= 8) candidates.push('career-eight');
  if (Object.values(save.career.medals).includes('gold')) candidates.push('career-gold');
  if (Object.values(save.career.medals).filter((medal) => medal === 'gold').length >= 3) candidates.push('career-three-gold');
  if (save.weeklyClaimed.length > 0) candidates.push('weekly-claim');
  if (save.rotationClaimed.length > 0) candidates.push('rotation-claim');
  if (save.customChallenges.length > 0) candidates.push('custom-course');
  if (save.championship.status !== 'idle') candidates.push('cup-start');
  if (save.championship.trophyAwarded) candidates.push('cup-trophy');
  if (save.career.claimed.length > 0) candidates.push('career-claimed');

  if (finished && ctx.mode !== 'race' && landings >= 3 && flips === 0) candidates.push('flawless-run');
  for (const item of ACHIEVEMENTS) if ((specialProgress(save, item.id) ?? 0) >= item.target) candidates.push(item.id);
  if (save.headlights) candidates.push('night-headlights');
  if (Object.keys(save.ghosts).length > 0) candidates.push('ghost-line');
  if (save.achievements.length >= 40) candidates.push('gold-collector');
  if (save.achievements.length >= 80) candidates.push('silver-shelf');

  const uniqueBiomes = new Set(
    Object.keys(save.records)
      .map((key) => key.split(':')[0] ?? '')
      .filter((id): id is BiomeId => id === 'countryside' || id === 'desert' || id === 'snow' || id === 'jungle' || id === 'volcanic'),
  );
  if (uniqueBiomes.size >= 5) candidates.push('biome-tour');

  return [...new Set(candidates)];
}

export function applyAchievementUnlocks(save: SaveData, ctx: AchievementContext = {}): { save: SaveData; gained: string[] } {
  const unlocked = unlockAchievements(save.achievements, evaluateAchievements(save, ctx));
  const withFirst = { ...save, achievements: unlocked.next };
  const bonus = unlockAchievements(withFirst.achievements, evaluateAchievements(withFirst, ctx));
  return { save: { ...withFirst, achievements: bonus.next }, gained: [...unlocked.gained, ...bonus.gained] };
}
