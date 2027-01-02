import type { RaceDifficulty } from '../../shared/types';
import { clamp } from '../../shared/math';
import type { Racer } from '../physics/contact';
import { corridorAt, corridorSlope, type Boulder } from '../terrain/corridor';
import type { BiomeId } from '../../shared/types';
import { hash2 } from '../terrain/rng';

/**
 * Where a rival drives across the road. It sees what a player sees: the road, the stones, the jumps, and the others. It gets
 * a wheel to turn and nothing else, so every pass has to fit through a real gap.
 */
export interface LineStyle {
  /** Seconds between two looks at the road. */
  think: number;
  /** Metres ahead that count. */
  sight: number;
  /** Sideways room it leaves to others. Less is closer racing. */
  room: number;
  /** Wish to use the calm air behind somebody, 0 to 1. */
  draft: number;
  /** Wish to cover the side a chaser comes from, 0 to 1. */
  defend: number;
  /** Liking for jumps over the flat line beside them. Negative avoids them. */
  jumps: number;
  /** How quickly it gives up a good place in the road for a pass, 0 to 1. */
  attack: number;
  /** Error of the eye in metres. */
  error: number;
  /** Seconds between two attempts to lean on somebody beside it. 0 never does. */
  lean: number;
}

const LEVEL: Record<RaceDifficulty, LineStyle> = {
  easy: { think: 0.42, sight: 20, room: 0.95, draft: 0.1, defend: 0, jumps: 0, attack: 0.35, error: 0.7, lean: 0 },
  medium: { think: 0.22, sight: 32, room: 0.55, draft: 0.5, defend: 0.35, jumps: 0.1, attack: 0.65, error: 0.3, lean: 0 },
  hard: { think: 0.13, sight: 42, room: 0.35, draft: 0.85, defend: 0.7, jumps: 0.15, attack: 0.9, error: 0.1, lean: 0 },
};

export function lineStyle(difficulty: RaceDifficulty, personality: 'aggressive' | 'consistent' | 'risk'): LineStyle {
  const base = LEVEL[difficulty];
  if (personality === 'aggressive') return { ...base, room: base.room * 0.6, defend: Math.min(1, base.defend * 1.5), attack: Math.min(1, base.attack + 0.25), lean: difficulty === 'easy' ? 0 : difficulty === 'medium' ? 9 : 5.5 };
  if (personality === 'risk') return { ...base, room: base.room * 0.8, jumps: base.jumps + 0.9, defend: base.defend * 0.4, attack: Math.min(1, base.attack + 0.15) };
  return { ...base, room: base.room * 1.25, draft: Math.min(1, base.draft + 0.25), defend: base.defend * 0.7, attack: base.attack * 0.75 };
}

export interface LineMemory {
  target: number;
  wait: number;
  /** 0 to 1. How much to lift because somebody or something is in the way. */
  ease: number;
  /** Seconds until this rival may move over for a chaser again. One move, then the line is held. */
  held: number;
  /** Seconds until it may lean on somebody again, and how long it still does. */
  rested: number;
  leaning: number;
  leanOn: string;
}

export function createLineMemory(z = 0): LineMemory {
  return { target: z, wait: 0, ease: 0, held: 0, rested: 4, leaning: 0, leanOn: '' };
}

export interface LineView {
  self: Racer;
  others: Racer[];
  stones: readonly Boulder[];
  /** Jumps and ramps on the way, with their start. */
  jumps: readonly { startX: number; z: number; hz: number }[];
  seed: number;
  biome: BiomeId;
  time: number;
  botIndex: number;
}

const LINES = 9;
/** A lean is a short shove for the better line, with the road as its limit. Whoever is leaned on always keeps a lane. */
const LEAN_SECONDS = 0.7;
const LEAN_LANE = 1.5;

const DEFEND_HOLD = 3.2;
/** A chaser with its nose this close alongside owns its side of the road. Nobody closes that door any more. */
const ALONGSIDE = 3.6;

function chooseLine(style: LineStyle, memory: LineMemory, view: LineView): void {
  const { self, others, seed, biome } = view;
  const { x, vx } = self;
  const z = self.lateral.z;
  const width = self.handling.halfWidth;
  const look = clamp(vx * 0.9, 7, style.sight * 0.6);
  const ahead = corridorAt(x + look, seed, biome);
  const near = corridorAt(x + look * 0.5, seed, biome);
  const low = Math.max(ahead.center - ahead.half, near.center - near.half) + width + 0.35;
  const high = Math.min(ahead.center + ahead.half, near.center + near.half) - width - 0.35;

  let chaser: Racer | null = null;
  for (const other of others) {
    const gap = x - other.x;
    if (gap > ALONGSIDE && gap < 13 && other.vx > vx + 0.4 && (!chaser || other.x > chaser.x)) chaser = other;
  }
  const defending = chaser != null && style.defend > 0 && memory.held <= 0;

  let best = Number.POSITIVE_INFINITY;
  let target = memory.target;
  let bestBlock = 0;
  for (let i = 0; i < LINES; i += 1) {
    const at = low + ((high - low) * i) / (LINES - 1);
    let cost = Math.abs(at - ahead.center) * 0.09 + Math.abs(at - z) * 0.2 + Math.abs(at - memory.target) * 0.12;
    let block = 0;
    for (const stone of view.stones) {
      const gap = stone.x - x;
      if (gap < -1 || gap > style.sight) continue;
      const free = Math.abs(stone.z - at) - stone.radius - width;
      if (free < 0.5) cost += (0.5 - free) * 9 * (1.3 - gap / style.sight);
      // The way there must not lead through the stone either.
      if (gap < look && (stone.z - z) * (stone.z - at) < 0) cost += 4;
    }
    for (const jump of view.jumps) {
      const gap = jump.startX - x;
      if (gap < 0 || gap > style.sight) continue;
      const on = Math.abs(jump.z - at) < jump.hz;
      if (on) cost -= style.jumps;
      // Half on a jump is the one wrong answer.
      const edge = Math.abs(Math.abs(jump.z - at) - jump.hz);
      if (edge < width + 0.5) cost += 2.5 * (1 - gap / style.sight);
    }
    for (const other of others) {
      const gap = other.x - x;
      const space = Math.abs(other.lateral.z - at) - other.handling.halfWidth - width;
      if (Math.abs(gap) < ALONGSIDE) {
        // Beside somebody: room to the side, and never through them.
        if (space < style.room) cost += (style.room - space) * 5;
        if ((other.lateral.z - z) * (other.lateral.z - at) < 0) cost += 12;
        continue;
      }
      if (gap < 0 || gap > style.sight) continue;
      const closing = vx - other.vx;
      if (space < style.room) {
        const urgent = clamp(closing / 3 + 0.35, 0, 1.6) * (1 - gap / style.sight);
        cost += urgent * (1.2 + style.attack * 3);
        if (gap < 8) block = Math.max(block, clamp(closing / 5, 0, 1) * (1 - gap / 8));
      }
      if (closing < 1.2 && gap > 4 && gap < 15) cost -= style.draft * clamp(1 - Math.abs(other.lateral.z - at) / 1.5, 0, 1) * 1.1;
    }
    if (defending && chaser) cost -= style.defend * clamp(1 - Math.abs(chaser.lateral.z - at) / 2.4, 0, 1) * 1.5;
    if (cost < best) {
      best = cost;
      target = at;
      bestBlock = block;
    }
  }
  if (defending && chaser && Math.abs(target - memory.target) > 0.8) memory.held = DEFEND_HOLD;
  const slip = (hash2(Math.floor(view.time / 1.7) + view.botIndex * 31, seed + 3301) * 2 - 1) * style.error;
  memory.target = clamp(target + slip, low, Math.max(low, high));
  memory.ease = bestBlock;
}

/** Somebody right beside this rival whom it may shove without pinning them to the edge, or null. */
function leanTarget(view: LineView): Racer | null {
  const { self } = view;
  const { center, half } = corridorAt(self.x + 6, view.seed, view.biome);
  for (const other of view.others) {
    const side = other.lateral.z - self.lateral.z;
    const space = Math.abs(side) - other.handling.halfWidth - self.handling.halfWidth;
    if (Math.abs(other.x - self.x) > 1.8 || space > 1.7 || other.lateral.upset > 0.25 || other.lateral.spin > 0) continue;
    const room = half - Math.sign(side) * (other.lateral.z - center) - other.handling.halfWidth;
    if (room < LEAN_LANE) continue;
    if (view.stones.some((stone) => stone.x > self.x - 2 && stone.x < self.x + 26)) continue;
    return other;
  }
  return null;
}

/** Turns the chosen line into a wheel position. A rival steers through the same handling as the player. */
export function steerRival(style: LineStyle, memory: LineMemory, view: LineView, dt: number): { steer: number; ease: number } {
  memory.wait -= dt;
  memory.held = Math.max(0, memory.held - dt);
  if (memory.wait <= 0) {
    memory.wait = style.think;
    chooseLine(style, memory, view);
  }
  memory.rested = Math.max(0, memory.rested - dt);
  memory.leaning = Math.max(0, memory.leaning - dt);
  if (style.lean > 0 && memory.rested === 0) {
    const other = leanTarget(view);
    if (other) Object.assign(memory, { rested: style.lean, leaning: LEAN_SECONDS, leanOn: other.id });
  }
  const { self, seed, biome } = view;
  const pressed = memory.leaning > 0 ? view.others.find((item) => item.id === memory.leanOn) : undefined;
  const target = pressed ? pressed.lateral.z : memory.target;
  const reach = Math.max(6, self.vx * 0.75);
  const road = corridorSlope(self.x + reach * 0.5, seed, biome);
  const want = Math.atan((target - self.lateral.z) / reach) + Math.atan(road) * 0.5;
  const turn = self.handling.turnFast + (self.handling.turnSlow - self.handling.turnFast) * 0.3;
  return { steer: clamp((want - self.lateral.heading * 0.25) / turn, -1, 1), ease: memory.ease };
}
