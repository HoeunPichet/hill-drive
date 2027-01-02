import type { RaceDifficulty, SaveData } from '../../shared/types';
import { PAINTS, VEHICLES } from '../../shared/config';
import { BIOMES } from '../terrain/biomes';
import { RACE_DIFFICULTY_COPY } from '../race/config';
import { ARCADE_SEEDS, arcadeGate } from './arcade';
import { BOSSES, bossGate } from './bosses';
import { CARGO_JOBS, CARGO_TYPES, cargoGate } from './cargo';
import { CUT_SECONDS, ELIMINATION_DISTANCE, WIN_COINS } from './elimination';
import { specialsOf } from './state';
import { ARENAS, ARENA_SECONDS, arenaGate } from './stunt';
import { TREASURE_BIOMES, relicName, relicsFound, treasureGate } from './treasure';
import type { SpecialKind } from './types';
import type { BiomeId } from '../../shared/types';

export const SPECIAL_KINDS: SpecialKind[] = ['boss', 'elimination', 'stunt', 'cargo', 'treasure', 'arcade'];

export const SPECIAL_COPY: Record<SpecialKind, { name: string; kicker: string; blurb: string; rules: string[] }> = {
  boss: {
    name: 'Boss Race', kicker: 'One rival, three gates', blurb: 'Duel five ridge keepers for their colours.',
    rules: ['The boss drives your vehicle with your upgrades.', 'First through a gate gets Rush.', 'First at the finish wins.'],
  },
  elimination: {
    name: 'Elimination Race', kicker: 'Last place goes out', blurb: 'The clock cuts whoever is last.',
    rules: [`Cuts come after ${CUT_SECONDS.join(', ')} seconds.`, 'The racer furthest back goes out.', 'Item boxes are open to everybody.'],
  },
  stunt: {
    name: 'Stunt Arena', kicker: 'Flips, air, landings', blurb: `${ARENA_SECONDS} seconds of ramps and one score.`,
    rules: ['Flips, big air, and wheelies count once you are back on your wheels.', 'Painted landings pay more.', 'Mix tricks to keep the combo worth it.'],
  },
  cargo: {
    name: 'Cargo Delivery', kicker: 'The load has to survive', blurb: 'Glass, water, or stone. Each drives differently.',
    rules: ['Hard landings break the load.', 'Time and a whole load make the grade.', 'A wreck costs 30% of the load.'],
  },
  treasure: {
    name: 'Treasure Expedition', kicker: 'Follow the detector', blurb: 'Find 25 relics buried along five ridges.',
    rules: ['The detector beeps faster as you get close.', 'Stop on the spot to dig. Reverse if you drove past.', 'Two finds on every ridge hang over a ramp.'],
  },
  arcade: {
    name: 'Arcade Run', kicker: 'Items against the clock', blurb: 'Six power-ups and a checkpoint every 200 m.',
    rules: ['Each checkpoint adds time.', 'Pick up a box and choose when to use it.', 'The run ends when the clock does.'],
  },
};

export interface SpecialCard {
  id: string;
  title: string;
  biome: BiomeId;
  kicker: string;
  text: string;
  /** Extra line, such as the rule of a boss or the care a load needs. */
  note: string;
  pay: string;
  best: string;
  stars: number | null;
  done: boolean;
  /** Empty when the card can be started. */
  locked: string;
  /** Portrait colour of a boss. */
  color?: string;
  found?: { name: string; have: boolean }[];
}

const lockedBy = (gate: { ok: true } | { ok: false; error: string }) => (gate.ok ? '' : gate.error);
const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** Everything a board shows. The screen only draws it, so every mode gets the same cards, locks, and bests. */
export function specialCards(save: SaveData, kind: SpecialKind): SpecialCard[] {
  const state = specialsOf(save);
  if (kind === 'boss') {
    return BOSSES.map((boss) => {
      const record = state.bosses[boss.id];
      const beaten = Boolean(record?.wins);
      return {
        id: boss.id, title: boss.name, biome: boss.biome, kicker: `${BIOMES[boss.biome].name} · ${boss.distance.toLocaleString('en')} m`, text: `“${boss.intro}”`,
        note: `${boss.rule.name}: ${boss.rule.text}`, pay: beaten ? 'Rematch pays less, new stars pay extra' : `${boss.coins} coins and the ${PAINTS[boss.paint].name} paint`,
        best: record ? `${record.wins} ${record.wins === 1 ? 'win' : 'wins'}, ${record.losses} ${record.losses === 1 ? 'loss' : 'losses'}${record.bestTime != null ? ` · ${record.bestTime.toFixed(1)} s` : ''}` : '',
        stars: record?.stars ?? 0, done: beaten, locked: lockedBy(bossGate(save, boss)), color: `#${PAINTS[boss.paint].color.toString(16).padStart(6, '0')}`,
      };
    });
  }
  if (kind === 'elimination') {
    return (['easy', 'medium', 'hard'] as RaceDifficulty[]).map((id) => {
      const record = state.elimination[id];
      return {
        id, title: `${RACE_DIFFICULTY_COPY[id].name} field`, biome: save.selectedBiome, kicker: `${BIOMES[save.selectedBiome].name} · up to ${ELIMINATION_DISTANCE.toLocaleString('en')} m`, text: RACE_DIFFICULTY_COPY[id].blurb,
        note: 'A new ridge every time.', pay: `${WIN_COINS[id]} coins for the last one standing, more for a streak`,
        best: record ? `${record.wins} of ${record.runs} won · streak ${record.streak}, best ${record.bestStreak}` : '', stars: null, done: Boolean(record?.wins), locked: '',
      };
    });
  }
  if (kind === 'stunt') {
    return ARENAS.map((arena) => {
      const record = state.stunt[arena.id];
      return {
        id: arena.id, title: arena.name, biome: arena.biome, kicker: BIOMES[arena.biome].name, text: arena.blurb,
        note: `Bronze ${arena.limits.bronze.toLocaleString('en')} · Silver ${arena.limits.silver.toLocaleString('en')} · Gold ${arena.limits.gold.toLocaleString('en')}`, pay: 'Coins for each new medal',
        best: record ? `${record.best.toLocaleString('en')} points${record.medal !== 'none' ? ` · ${capital(record.medal)}` : ''}` : '', stars: { none: 0, bronze: 1, silver: 2, gold: 3 }[record?.medal ?? 'none'], done: record?.medal === 'gold', locked: lockedBy(arenaGate(save, arena)),
      };
    });
  }
  if (kind === 'cargo') {
    return CARGO_JOBS.map((job) => {
      const record = state.cargo[job.id];
      return {
        id: job.id, title: job.title, biome: job.biome, kicker: `${job.from} · ${job.distance} m`, text: `“${job.brief}”`, note: `${CARGO_TYPES[job.type].name}. ${CARGO_TYPES[job.type].care}`,
        pay: `${job.coins} coins for a whole load in ${job.par} s`, best: record ? `Grade ${record.grade} · ${Math.round(record.integrity)}% whole · ${record.time.toFixed(1)} s` : '', stars: null,
        done: Boolean(record), locked: lockedBy(cargoGate(save, job)),
      };
    });
  }
  if (kind === 'treasure') {
    return TREASURE_BIOMES.map((biome) => {
      const have = relicsFound(save, biome);
      return {
        id: biome, title: BIOMES[biome].name, biome, kicker: `${have} of 5 relics`, text: have === 5 ? 'The set is complete. Supply boxes are buried somewhere new on every trip.' : 'Five relics, and they never move. What you find stays found.',
        note: '', pay: have === 5 ? 'Coins for each supply box' : 'Coins for each relic, 250 for the set', best: '', stars: null, done: have === 5, locked: lockedBy(treasureGate(save, biome)),
        found: [0, 1, 2, 3, 4].map((index) => ({ name: relicName(biome, index), have: state.relics.includes(`relic-${biome}-${index}`) })),
      };
    });
  }
  return (Object.keys(ARCADE_SEEDS) as BiomeId[]).map((biome) => ({
    id: biome, title: BIOMES[biome].name, biome, kicker: 'Endless until the clock stops', text: BIOMES[biome].blurb ?? '', note: '', pay: 'Coins on the road, more for a new best',
    best: state.arcade[biome] ? `${state.arcade[biome]} m` : '', stars: null, done: (state.arcade[biome] ?? 0) >= 1000, locked: lockedBy(arcadeGate(save, biome)),
  }));
}

/** One line for the Play hub and the records page. */
export function specialSummary(save: SaveData, kind: SpecialKind): string {
  const state = specialsOf(save);
  const cards = specialCards(save, kind);
  const done = cards.filter((card) => card.done).length;
  if (kind === 'boss') return `${done} of ${cards.length} beaten`;
  if (kind === 'elimination') {
    const wins = Object.values(state.elimination).reduce((sum, item) => sum + item.wins, 0);
    return wins ? `${wins} ${wins === 1 ? 'win' : 'wins'}` : 'No win yet';
  }
  if (kind === 'stunt') return `${done} of ${cards.length} gold`;
  if (kind === 'cargo') return `${done} of ${cards.length} delivered`;
  if (kind === 'treasure') return `${state.relics.length} of 25 relics`;
  const best = Math.max(0, ...Object.values(state.arcade));
  return best ? `Best ${best} m` : 'No run yet';
}

export function vehicleTip(save: SaveData, kind: SpecialKind): string {
  const name = VEHICLES[save.selectedVehicle].name;
  return kind === 'boss' || kind === 'elimination' ? `Everybody drives the ${name}.` : `You drive the ${name}.`;
}
