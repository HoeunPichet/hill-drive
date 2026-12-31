export interface AchievementDef {
  id: string;
  name: string;
  blurb: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-ride', name: 'First Ride', blurb: 'Finish any run.' },
  { id: 'century', name: 'Century Ridge', blurb: 'Travel 100 m in one run.' },
  { id: 'clean-landing', name: 'Clean Landing', blurb: 'Land a jump under control.' },
  { id: 'flip-master', name: 'Flip Master', blurb: 'Land a completed flip.' },
  { id: 'trail-regular', name: 'Trail Regular', blurb: 'Reach 250 m on Countryside.' },
  { id: 'dune-crosser', name: 'Dune Crosser', blurb: 'Unlock or drive the Desert.' },
  { id: 'snow-line', name: 'Snow Line', blurb: 'Unlock or drive Snow Highlands.' },
  { id: 'jungle-trail', name: 'Jungle Trail', blurb: 'Unlock or drive Jungle Trail.' },
  { id: 'ash-ridge', name: 'Ash Ridge', blurb: 'Unlock or drive Volcanic Ridge.' },
  { id: 'garage-hand', name: 'Garage Hand', blurb: 'Buy any upgrade.' },
  { id: 'vehicle-mastery', name: 'Vehicle Mastery', blurb: 'Unlock every vehicle.' },
  { id: 'vehicle-regular', name: 'Vehicle Regular', blurb: 'Complete 8 runs in one vehicle.' },
  { id: 'career-start', name: 'Career Start', blurb: 'Complete four career challenges.' },
  { id: 'career-summit', name: 'Career Summit', blurb: 'Complete every career challenge.' },
];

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
