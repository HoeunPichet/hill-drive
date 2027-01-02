import type { EncounterKind } from './state';

/** One color per goal, shared by the gates in the world and the goal card on the HUD. */
export const GOAL_COLORS: Record<EncounterKind, number> = {
  technical: 0xe8b423,
  shortcut: 0x4fb7e8,
  stunt: 0xe2643a,
  scenic: 0x74c98a,
  rival: 0xb98bea,
  hazard: 0xd4532a,
  chase: 0xc9924a,
  courier: 0x5fc9b8,
  glide: 0xf0a63c,
};

/** Marks drawn in a 100 by 100 box. */
export const GOAL_MARKS: Record<EncounterKind, string> = {
  technical: 'M8 88 52 20 92 88H70L52 56 30 88Z',
  shortcut: 'M10 20 46 50 10 80V58L22 50 10 42Zm42 0 38 30-38 30V58l12-8-12-8Z',
  stunt: 'M6 88c22-4 38-22 46-52l-16 6 24-32 18 36-14-6C58 70 38 92 6 98Z',
  scenic: 'M50 8c20 28 30 42 30 56a30 30 0 0 1-60 0c0-14 10-28 30-56Z',
  rival: 'M14 8h12v84H14Zm16 4h58L74 34l14 22H30Z',
  hazard: 'M50 8 94 88H6Zm-5 28v26h10V36Zm0 32v10h10V68Z',
  chase: 'M10 30h26v10H10Zm-4 20h34v10H6Zm6 20h22v10H12Zm56-46a26 26 0 1 0 .1 0Zm-8 14 18 12-18 12Z',
  courier: 'M12 30 50 12l38 18v40L50 90 12 70Zm34 10L24 30v34l22 11Zm8 0v35l22-11V30Z',
  glide: 'M4 62 96 18 64 84 50 62 30 78l2-20Z',
};

export function goalColor(kind: EncounterKind): string {
  return `#${GOAL_COLORS[kind].toString(16).padStart(6, '0')}`;
}
