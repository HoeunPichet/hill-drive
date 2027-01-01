import type { RouteChoice } from './state';

export const JUNCTION_DISTANCE = 168;

export interface RoutePreview {
  id: RouteChoice;
  title: string;
  risk: string;
  reward: string;
  blurb: string;
}

export const ROUTE_PREVIEWS: RoutePreview[] = [
  { id: 'safe', title: 'Marked trail', risk: 'Low', reward: 'A fuel cache', blurb: 'Stay on the signed line. A cache waits after the junction.' },
  { id: 'risky', title: 'Ridge line', risk: 'High', reward: 'Richer trail goals', blurb: 'The remaining goals pay more. Grip loosens on the exposed line.' },
  { id: 'explore', title: 'Overlook', risk: 'Medium', reward: 'Discovery purse', blurb: 'Clear two more trail goals after the junction for a discovery purse.' },
];

export function routePreview(id: RouteChoice): RoutePreview {
  return ROUTE_PREVIEWS.find((item) => item.id === id) ?? ROUTE_PREVIEWS[0]!;
}

export function routeGoalMultiplier(choice: RouteChoice | null): number {
  return choice === 'risky' ? 1.4 : 1;
}

export function routeFuelGift(choice: RouteChoice | null): number {
  return choice === 'safe' ? 18 : 0;
}

export function routeDiscoveryCoins(choice: RouteChoice | null, goalsAfter: number): number {
  return choice === 'explore' && goalsAfter >= 2 ? 36 : 0;
}
