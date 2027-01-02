import { VEHICLES } from '../../shared/config';
import type { Medal, RunResult, SaveData } from '../../shared/types';
import { canUnlockVehicle } from '../gameplay/economy';
import { festivalBoard, festivalCleared, festivalDateKey } from '../joy/festival';
import { CLOSE_FINISH_SECONDS, closestRival } from '../joy/rivals';
import { themeById } from '../joy/themes';
import { challengeById, nextChallenge } from '../progression/career';
import { NAMED_RIVALS } from '../race/rivals';
import { relicsFound } from '../specials/treasure';
import { duelOpen } from './rivalry';
import { EXPLORER_TOOLS } from './workshop';

/** Something a player can start from a results card or the menu with one press. */
export type NextAction =
  | { kind: 'retry' }
  | { kind: 'ridge' }
  | { kind: 'rematch' }
  | { kind: 'duel'; rival: string }
  | { kind: 'race' }
  | { kind: 'career'; id: string }
  | { kind: 'expedition' }
  | { kind: 'festival'; id: string }
  | { kind: 'treasure' }
  | { kind: 'garage' }
  | { kind: 'championship' };

export interface NextStep {
  action: NextAction;
  title: string;
  /** Why this one, in the player's own numbers. */
  reason: string;
  cta: string;
  score: number;
}

/** Where the last run came from. A plain free run has neither. */
export interface NextFrom {
  festival?: { id: string } | null;
  expedition?: unknown;
  contractId?: string | null;
  masteryId?: string | null;
  lab?: unknown;
  special?: unknown;
  academy?: boolean;
  cup?: boolean;
}

const MEDAL_WORTH: Record<Medal, number> = { none: 0, bronze: 1, silver: 2, gold: 3 };
const metres = (value: number) => `${Math.max(1, Math.round(value)).toLocaleString('en-US')} m`;

function afterRun(save: SaveData, result: RunResult, from: NextFrom): NextStep[] {
  const steps: NextStep[] = [];
  const own = !(from.festival || from.expedition || from.contractId || from.masteryId || from.lab || from.special || from.academy || from.cup);

  if (from.expedition && save.joy.expedition.active) {
    const cleared = Boolean(result.activity?.cleared);
    steps.push({ action: { kind: 'expedition' }, title: cleared ? 'Make camp' : 'Try the stage again', reason: cleared ? 'The next stage is open. Decide what the vehicle needs first.' : 'Your vehicle is back at the start of the stage with what is left in the tank.', cta: 'Back to the trail', score: 99 });
  }
  if (from.festival) {
    const date = from.festival.id.slice(0, 10);
    const left = festivalBoard(save, date).filter((item) => !festivalCleared(save, item.id));
    if (!result.activity?.cleared) steps.push({ action: { kind: 'retry' }, title: 'Same start, same ridge', reason: 'You know what is coming now.', cta: 'Try again', score: 90 });
    else if (left[0]) steps.push({ action: { kind: 'festival', id: left[0].id }, title: left[0].title, reason: left.length === 1 ? 'The last one on the board. It also pays the day bonus.' : `${left.length} left on this board.`, cta: 'Next activity', score: 94 });
  }
  if ((from.contractId || from.masteryId) && !result.activity?.cleared) steps.push({ action: { kind: 'retry' }, title: 'Once more', reason: result.activity?.detail ?? 'Same job, same road.', cta: 'Try again', score: 92 });
  if (from.special && !from.expedition) steps.push({ action: { kind: 'retry' }, title: 'Again', reason: 'Same rules, and you have seen the course.', cta: 'Drive again', score: 74 });

  if (own && result.mode === 'race' && result.raceStandings) {
    const player = result.raceStandings.find((item) => item.isPlayer);
    const closest = closestRival(result.raceStandings);
    const rival = NAMED_RIVALS.find((item) => item.id === closest?.row.id);
    const gap = closest?.gap ?? null;
    const ahead = Boolean(player && closest && player.place < closest.row.place);
    if (rival && gap != null && gap <= CLOSE_FINISH_SECONDS * 3 && !ahead) {
      steps.push({ action: { kind: 'rematch' }, title: `Rematch with ${rival.name}`, reason: `${rival.name} was ${gap.toFixed(1)} s ahead at the line.`, cta: 'Rematch', score: 97 });
    } else if (player && player.place > 1) {
      steps.push({ action: { kind: 'rematch' }, title: 'Rematch', reason: `Place ${player.place} of ${result.raceStandings.length}. Same ridge, and you know it now.`, cta: 'Rematch', score: 82 });
    }
    const open = NAMED_RIVALS.find((item) => duelOpen(save, item.id) && item.id === rival?.id) ?? NAMED_RIVALS.find((item) => duelOpen(save, item.id));
    // After a duel, the rematch is the next duel.
    if (open && !(result.duel && player?.place !== 1)) steps.push({ action: { kind: 'duel', rival: open.id }, title: `Duel: ${open.name}`, reason: 'One against one, nobody else on the road.', cta: 'Accept the duel', score: player?.place === 1 ? 88 : 76 });
    if (player?.place === 1) steps.push({ action: { kind: 'race' }, title: 'A new ridge', reason: 'You won here. Nobody has driven the next one.', cta: 'Race on', score: 84 });
  }

  if (own && result.mode === 'adventure') {
    const short = result.bestDistance - result.distance;
    if (!result.newBest && short > 0 && short <= Math.max(60, result.bestDistance * 0.16)) {
      steps.push({ action: { kind: 'retry' }, title: 'So close', reason: `${metres(short)} short of your best on this ridge.`, cta: 'Same ridge again', score: 96 });
    } else if (!result.newBest) {
      steps.push({ action: { kind: 'retry' }, title: 'Same ridge again', reason: result.reason === 'fuel' ? 'You know where the cans are now.' : 'You know where it goes wrong now.', cta: 'Drive it again', score: 70 });
    }
    steps.push({ action: { kind: 'ridge' }, title: 'A new ridge', reason: result.newBest ? `New best: ${metres(result.distance)}. The next ridge has another theme.` : 'Another theme, other goals, other roads.', cta: 'New ridge', score: result.newBest ? 92 : 80 });
  }

  if (own && result.challengeId) {
    const challenge = challengeById(result.challengeId);
    const limits = result.medalLimits;
    if (!result.challengeComplete) steps.push({ action: { kind: 'retry' }, title: challenge?.name ?? 'Same challenge', reason: result.objectiveProgress || 'The course stays the same.', cta: 'Try again', score: 90 });
    else if (limits && result.medal !== 'gold' && result.elapsed - limits.gold < 6) steps.push({ action: { kind: 'retry' }, title: 'Gold is close', reason: `${Math.max(0.1, result.elapsed - limits.gold).toFixed(1)} s to gold.`, cta: 'Try for gold', score: 91 });
    const next = nextChallenge(save);
    if (next && next.id !== result.challengeId) steps.push({ action: { kind: 'career', id: next.id }, title: next.name, reason: 'The next challenge of your career.', cta: 'Next challenge', score: result.challengeComplete ? 89 : 60 });
  } else if (own && (result.mode === 'challenge' || result.mode === 'time-trial') && !result.practice) {
    const limits = result.medalLimits;
    const wanted = result.medal === 'silver' ? 'gold' : result.medal === 'bronze' ? 'silver' : 'bronze';
    const gap = limits ? result.elapsed - limits[wanted] : null;
    if (result.reason !== 'finish') steps.push({ action: { kind: 'retry' }, title: 'The gate is still there', reason: `You came ${metres(result.distance)} far.`, cta: 'Try again', score: 90 });
    else if (MEDAL_WORTH[result.medal] < 3 && gap != null) steps.push({ action: { kind: 'retry' }, title: `${wanted[0]!.toUpperCase()}${wanted.slice(1)} is close`, reason: `${Math.max(0.1, gap).toFixed(1)} s to ${wanted}.`, cta: 'One more run', score: gap < 5 ? 93 : 78 });
  }
  return steps;
}

/** Things that are worth doing whatever was driven last. */
function anytime(save: SaveData): NextStep[] {
  const steps: NextStep[] = [];
  if (save.joy.expedition.active) {
    steps.push({ action: { kind: 'expedition' }, title: 'Your expedition', reason: `Stage ${save.joy.expedition.stageIndex + 1} of 3 is waiting. ${Math.round(save.legends.pack.fuel * 100)}% fuel.`, cta: 'Continue', score: 72 });
  }
  const vehicle = (Object.values(VEHICLES) as { id: keyof typeof VEHICLES; name: string; unlockCost: number }[])
    .filter((item) => canUnlockVehicle(save, item.id)).sort((a, b) => b.unlockCost - a.unlockCost)[0];
  if (vehicle) steps.push({ action: { kind: 'garage' }, title: `${vehicle.name} is in reach`, reason: 'You have the coins for it.', cta: 'Open the garage', score: 86 });
  const tool = EXPLORER_TOOLS.find((item) => !save.legends.tools.includes(item.id) && save.unlockedBiomes.includes(item.biome) && relicsFound(save, item.biome) === item.relics - 1);
  if (tool) steps.push({ action: { kind: 'treasure' }, title: 'One relic to go', reason: `One more builds the ${tool.name}.`, cta: 'Search for it', score: 71 });
  const challenge = nextChallenge(save);
  if (challenge) steps.push({ action: { kind: 'career', id: challenge.id }, title: challenge.name, reason: 'The next challenge of your career.', cta: 'Start', score: 58 });
  const duel = NAMED_RIVALS.find((item) => duelOpen(save, item.id) && save.legends.rivals[item.id]!.duels === 0);
  if (duel) steps.push({ action: { kind: 'duel', rival: duel.id }, title: `${duel.name} wants a duel`, reason: 'You two have raced often enough.', cta: 'Accept', score: 75 });
  const board = festivalBoard(save, festivalDateKey(save)).find((item) => !festivalCleared(save, item.id));
  if (board) steps.push({ action: { kind: 'festival', id: board.id }, title: board.title, reason: `On today's Festival board. ${board.time}.`, cta: 'Start', score: 54 });
  steps.push({ action: { kind: 'ridge' }, title: 'A new ridge', reason: save.legends.recentThemes[0] ? `The last one was ${themeById(save.legends.recentThemes[0]).name}. This one is not.` : 'Nobody has driven it before.', cta: 'Drive', score: 50 });
  return steps;
}

/**
 * The best next thing first, then up to two others of another kind. It reads results and never invents urgency: nothing here
 * runs out, and leaving is always as close as driving on.
 */
export function nextSteps(save: SaveData, result: RunResult | null, from: NextFrom = {}, limit = 3): NextStep[] {
  const all = [...(result ? afterRun(save, result, from) : []), ...anytime(save)].sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const picked: NextStep[] = [];
  for (const step of all) {
    if (seen.has(step.action.kind)) continue;
    seen.add(step.action.kind);
    picked.push(step);
    if (picked.length >= limit) break;
  }
  return picked;
}
