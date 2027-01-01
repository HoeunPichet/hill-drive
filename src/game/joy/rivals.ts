import type { RaceStandingResult, SaveData } from '../../shared/types';
import { NAMED_RIVALS } from '../race/rivals';
import { defaultRivalStory, type RivalStory } from './state';

const WIN_LINES: Record<string, string> = {
  'bot-1': 'Blaze: You took the climb. Next time I brake later.',
  'bot-2': 'Atlas: Clean race. I will keep the same pace.',
  'bot-3': 'Maverick: You held the landing. I still want the drop.',
};

const LOSS_LINES: Record<string, string> = {
  'bot-1': 'Blaze: Too careful on the crest. Come back for a rematch.',
  'bot-2': 'Atlas: Steady wins this one. Same rules next race.',
  'bot-3': 'Maverick: The drop paid off. Try the bold line.',
};

const CLOSE_LINES: Record<string, string> = {
  'bot-1': 'Blaze: That finish was close. Rematch, same ridge.',
  'bot-2': 'Atlas: A close finish. The next one decides it.',
  'bot-3': 'Maverick: Almost. One more run.',
};

export function rivalStoryLine(id: string, story: RivalStory, won: boolean, close: boolean): string {
  if (close) return CLOSE_LINES[id] ?? 'Close finish. Rematch when you are ready.';
  if (won) return WIN_LINES[id] ?? 'Good race. Rematch is open.';
  return LOSS_LINES[id] ?? 'The rival took this one. Rematch is open.';
}

export function recordRivalStories(
  save: SaveData,
  standings: RaceStandingResult[],
  _playerWon: boolean,
  closeFinish: boolean,
  rematch: boolean,
): SaveData {
  const rivals = { ...save.joy.rivals };
  const player = standings.find((item) => item.isPlayer);
  for (const rival of NAMED_RIVALS) {
    const row = standings.find((item) => item.id === rival.id);
    if (!row) continue;
    const previous = rivals[rival.id] ?? defaultRivalStory();
    const won = Boolean(player?.finished && player.place < row.place);
    const next: RivalStory = {
      races: previous.races + 1,
      wins: previous.wins + (won ? 1 : 0),
      losses: previous.losses + (won ? 0 : 1),
      close: previous.close + (closeFinish ? 1 : 0),
      rematches: previous.rematches + (rematch ? 1 : 0),
      lastLine: rivalStoryLine(rival.id, previous, won, closeFinish),
    };
    rivals[rival.id] = next;
  }
  return { ...save, joy: { ...save.joy, rivals } };
}

export function featuredRivalLine(save: SaveData): string {
  const ranked = NAMED_RIVALS.map((rival) => ({ rival, story: save.joy.rivals[rival.id] ?? defaultRivalStory() }))
    .filter((item) => item.story.races > 0)
    .sort((a, b) => b.story.races - a.story.races);
  return ranked[0]?.story.lastLine || 'Blaze, Atlas, and Maverick are waiting on the ridge.';
}
