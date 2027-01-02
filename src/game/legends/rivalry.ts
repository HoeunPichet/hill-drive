import { clamp } from '../../shared/math';
import type { RaceStandingResult, SaveData } from '../../shared/types';
import { CLOSE_FINISH_SECONDS, finishGap } from '../joy/rivals';
import type { BotProfile } from '../race/bots';
import { NAMED_RIVALS, type NamedRival } from '../race/rivals';
import { defaultRivalry, withLegends, type RivalPlan, type Rivalry } from './state';

export interface RivalLevel {
  name: string;
  from: number;
  blurb: string;
}

/** A rivalry only grows. It never fades while the player is away. */
export const RIVAL_LEVELS: RivalLevel[] = [
  { name: 'Stranger', from: 0, blurb: 'You have hardly met.' },
  { name: 'Contender', from: 4, blurb: 'They know your name now.' },
  { name: 'Rival', from: 12, blurb: 'They ask for a duel, one against one.' },
  { name: 'Arch-rival', from: 28, blurb: 'Every race is about the two of you.' },
  { name: 'Legend', from: 55, blurb: 'People tell stories about your races.' },
];
export const DUEL_LEVEL = 2;

export const RIVAL_PLANS: Record<RivalPlan, { name: string; blurb: string; counter: string }> = {
  steady: { name: 'Steady pace', blurb: 'The same speed from gate to gate.', counter: 'Win it on the climbs with Rush.' },
  frontrun: { name: 'Goes early', blurb: 'Pushes hard in the first half and fades after it.', counter: 'Stay close. The second half is yours.' },
  save: { name: 'Saves it for the end', blurb: 'Keeps Rush and pace for the last stretch.', counter: 'Build a lead before the last third.' },
  air: { name: 'Lives in the air', blurb: 'Takes every jump flat out and makes more mistakes.', counter: 'Land clean and wait for the error.' },
};

/** The plans each rival likes, in the order they try them. */
const HABITS: Record<NamedRival['personality'], RivalPlan[]> = {
  aggressive: ['frontrun', 'air', 'save'],
  consistent: ['steady', 'save', 'frontrun'],
  risk: ['air', 'save', 'frontrun'],
};

/** Everybody starts with the plan that suits them best. */
function firstMeeting(id: string): Rivalry {
  const rival = NAMED_RIVALS.find((item) => item.id === id);
  return { ...defaultRivalry(), plan: rival ? HABITS[rival.personality][0]! : 'steady' };
}

export function rivalryOf(save: SaveData, id: string): Rivalry {
  return save.legends.rivals[id] ?? firstMeeting(id);
}

export function rivalLevel(points: number): { index: number; level: RivalLevel; next: RivalLevel | null; share: number } {
  let index = 0;
  for (let i = 0; i < RIVAL_LEVELS.length; i += 1) if (points >= RIVAL_LEVELS[i]!.from) index = i;
  const level = RIVAL_LEVELS[index]!;
  const next = RIVAL_LEVELS[index + 1] ?? null;
  return { index, level, next, share: next ? (points - level.from) / (next.from - level.from) : 1 };
}

export function duelOpen(save: SaveData, id: string): boolean {
  return rivalLevel(rivalryOf(save, id).points).index >= DUEL_LEVEL;
}

/** Share of the race after which the last stretch of a plan begins. */
const LATE_FROM = 0.66;
const EARLY_UNTIL = 0.5;
/** No plan is free: what it gains in one part it gives back in the other. */
const PLAN_PACE = 0.035;

/** Pace of a plan at one point of the race. It moves effort around inside the limits of the difficulty and adds no power. */
export function planProfile(profile: BotProfile, plan: RivalPlan, share: number): BotProfile {
  let pace = 0;
  if (plan === 'frontrun') pace = share < EARLY_UNTIL ? PLAN_PACE : -PLAN_PACE;
  else if (plan === 'save') pace = share < LATE_FROM ? -PLAN_PACE * 0.5 : PLAN_PACE;
  if (plan === 'air') return { ...profile, airSkill: clamp(profile.airSkill + 0.06, 0.2, 0.96), mistakeRate: clamp(profile.mistakeRate + 0.02, 0, 0.3) };
  return pace === 0 ? profile : { ...profile, cruise: clamp(profile.cruise + pace, 0.4, 1), climb: clamp(profile.climb + pace * 0.5, 0.5, 1) };
}

/** A rival who saves Rush holds it until the last stretch. Everybody else spends it as their character wants. */
export function planHoldsRush(plan: RivalPlan, share: number): boolean {
  return plan === 'save' && share < LATE_FROM;
}

export interface RivalryChange {
  id: string;
  name: string;
  points: number;
  gained: number;
  levelUp: string | null;
  /** New plan, when the last one did not work. */
  plan: RivalPlan | null;
}

/**
 * Settles one race with every named rival in it. A rival who was beaten twice in a row with a plan tries the next one they
 * like. Winners keep what works.
 */
export function settleRivalries(save: SaveData, standings: RaceStandingResult[], options: { rematch: boolean; duel: string | null }): { save: SaveData; changes: RivalryChange[] } {
  const player = standings.find((item) => item.isPlayer);
  const rivals = { ...save.legends.rivals };
  const changes: RivalryChange[] = [];
  if (!player) return { save, changes };
  for (const rival of NAMED_RIVALS) {
    const row = standings.find((item) => item.id === rival.id);
    if (!row) continue;
    const before = rivals[rival.id] ?? firstMeeting(rival.id);
    const won = player.finished && player.place < row.place;
    const gap = finishGap(player, row);
    const duel = options.duel === rival.id;
    const gained = 1 + (won ? 1 : 0) + (gap != null && gap <= CLOSE_FINISH_SECONDS ? 1 : 0) + (options.rematch ? 1 : 0) + (duel ? 2 : 0);
    const points = before.points + gained;
    const streak = save.joy.rivals[rival.id]?.streak ?? 0;
    const habits = HABITS[rival.personality];
    const change = won && streak >= 2 && streak % 2 === 0;
    const plan = change ? habits[(habits.indexOf(before.plan) + 1) % habits.length]! : before.plan;
    rivals[rival.id] = { points, plan, duels: before.duels + (duel ? 1 : 0), duelWins: before.duelWins + (duel && won ? 1 : 0) };
    const level = rivalLevel(points);
    changes.push({ id: rival.id, name: rival.name, points, gained, levelUp: level.index > rivalLevel(before.points).index ? level.level.name : null, plan: plan === before.plan ? null : plan });
  }
  return { save: withLegends(save, { rivals }), changes };
}
