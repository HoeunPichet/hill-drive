import type { RaceStandingResult, SaveData } from '../../shared/types';
import { NAMED_RIVALS } from '../race/rivals';
import { defaultRivalStory, type RivalStory } from './state';

export const CLOSE_FINISH_SECONDS = 1.2;

type Ending = 'win' | 'closeWin' | 'loss' | 'closeLoss' | 'streak';

const LINES: Record<string, Record<Ending, string>> = {
  'bot-1': {
    win: 'Blaze: You took the climb. Next time I press Rush earlier.',
    closeWin: 'Blaze: One more climb and I had you.',
    loss: 'Blaze: Too careful on the crest. Come back for a rematch.',
    closeLoss: 'Blaze: I heard your engine the whole way. Again?',
    streak: 'Blaze: That is three in a row. I am taking this personally.',
  },
  'bot-2': {
    win: 'Atlas: Clean race. I will keep the same pace.',
    closeWin: 'Atlas: A close finish. The next one decides it.',
    loss: 'Atlas: Steady wins this one. Same rules next race.',
    closeLoss: 'Atlas: Close. Save your Rush for the last climb.',
    streak: 'Atlas: Three losses. I am changing my notes.',
  },
  'bot-3': {
    win: 'Maverick: You held the landing. I still want the drop.',
    closeWin: 'Maverick: Almost. One more run.',
    loss: 'Maverick: The drop paid off. Try it flat out.',
    closeLoss: 'Maverick: I nearly lost it on the last jump. Worth it.',
    streak: 'Maverick: Three straight. Fine, teach me that line.',
  },
};

export type TalkCue = 'passes' | 'passed' | 'wrecks' | 'seesWreck' | 'final';

/** What a rival says during the race. Short enough to read at speed. */
const TALK: Record<string, Record<TalkCue, string[]>> = {
  'bot-1': {
    passes: ['Coming through!', 'Eat my dust!', 'You brake. I do not.'],
    passed: ['Hey! That was my line!', 'Enjoy it. Ten seconds.', 'Oh, now I am awake.'],
    wrecks: ['I meant to do that!', 'The hill moved!'],
    seesWreck: ['Wheels go down, friend!', 'Nice roof!'],
    final: ['Flat out to the gate!', 'No lifting now!'],
  },
  'bot-2': {
    passes: ['As calculated.', 'Steady wins.', 'Passing on the left.'],
    passed: ['Noted.', 'Good line. I will copy it.', 'That was not in my notes.'],
    wrecks: ['My notes were wrong.', 'Unexpected. Very unexpected.'],
    seesWreck: ['That crest is in my notes.', 'Take your time. I will.'],
    final: ['Save nothing now.', 'This is where it counts.'],
  },
  'bot-3': {
    passes: ['Did you see that?!', 'Wheee!', 'Brakes are for parking!'],
    passed: ['Show-off! I like it.', 'Was that even legal?', 'Do that again!'],
    wrecks: ['Worth it!', 'Ten out of ten. Ow.'],
    seesWreck: ['Style points!', 'Great flip. Bad ending.'],
    final: ['I have a terrible idea!', 'Last one there washes the cars!'],
  },
};

/** One line for the cue, or an empty string for a racer without a voice. `turn` walks through the lines, so none repeats at once. */
export function rivalTalk(id: string, name: string, cue: TalkCue, turn: number): string {
  const lines = TALK[id]?.[cue];
  return lines ? `${name}: “${lines[turn % lines.length]}”` : '';
}

export function rivalStoryLine(id: string, story: RivalStory, won: boolean, close: boolean): string {
  const lines = LINES[id];
  if (!lines) return won ? 'Good race. Rematch is open.' : 'The rival took this one. Rematch is open.';
  if (won && story.streak >= 3) return lines.streak;
  if (won) return close ? lines.closeWin : lines.win;
  return close ? lines.closeLoss : lines.loss;
}

/** Seconds between the player and a rival, or null when either one did not finish. */
export function finishGap(player: RaceStandingResult | undefined, rival: RaceStandingResult): number | null {
  if (!player?.finished || !rival.finished || player.finishTime == null || rival.finishTime == null) return null;
  return Math.abs(rival.finishTime - player.finishTime);
}

/** The rival who finished closest to the player. That is who the race was about. */
export function closestRival(standings: RaceStandingResult[]): { row: RaceStandingResult; gap: number | null } | null {
  const player = standings.find((item) => item.isPlayer);
  const rivals = standings.filter((item) => !item.isPlayer);
  if (rivals.length === 0) return null;
  const scored = rivals.map((row) => ({ row, gap: finishGap(player, row) }));
  scored.sort(
    (a, b) =>
      (a.gap ?? Number.POSITIVE_INFINITY) - (b.gap ?? Number.POSITIVE_INFINITY) ||
      Math.abs(a.row.place - (player?.place ?? 0)) - Math.abs(b.row.place - (player?.place ?? 0)),
  );
  return scored[0]!;
}

export function recordRivalStories(save: SaveData, standings: RaceStandingResult[], rematch: boolean): SaveData {
  const rivals = { ...save.joy.rivals };
  const player = standings.find((item) => item.isPlayer);
  for (const rival of NAMED_RIVALS) {
    const row = standings.find((item) => item.id === rival.id);
    if (!row) continue;
    const previous = rivals[rival.id] ?? defaultRivalStory();
    const won = Boolean(player?.finished && player.place < row.place);
    const gap = finishGap(player, row);
    const close = gap != null && gap <= CLOSE_FINISH_SECONDS;
    const next: RivalStory = {
      races: previous.races + 1,
      wins: previous.wins + (won ? 1 : 0),
      losses: previous.losses + (won ? 0 : 1),
      close: previous.close + (close ? 1 : 0),
      rematches: previous.rematches + (rematch ? 1 : 0),
      streak: won ? previous.streak + 1 : 0,
      lastLine: '',
    };
    next.lastLine = rivalStoryLine(rival.id, next, won, close);
    rivals[rival.id] = next;
  }
  return { ...save, joy: { ...save.joy, rivals } };
}

/** What the closest rival of this race says. */
export function raceRivalLine(save: SaveData, standings: RaceStandingResult[]): string {
  const closest = closestRival(standings);
  return (closest && save.joy.rivals[closest.row.id]?.lastLine) || '';
}
