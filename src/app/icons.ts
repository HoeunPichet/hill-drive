export type IconName =
  | 'coin'
  | 'fuel'
  | 'speed'
  | 'distance'
  | 'timer'
  | 'pause'
  | 'play'
  | 'restart'
  | 'garage'
  | 'maps'
  | 'career'
  | 'records'
  | 'settings'
  | 'engine'
  | 'grip'
  | 'suspension'
  | 'brakes'
  | 'tank'
  | 'paint'
  | 'wheels'
  | 'trophy'
  | 'medal'
  | 'flag'
  | 'gas'
  | 'brake'
  | 'audio'
  | 'graphics'
  | 'access'
  | 'lock'
  | 'check'
  | 'jeep'
  | 'buggy'
  | 'crawler'
  | 'rally'
  | 'monster'
  | 'countryside'
  | 'desert'
  | 'snow'
  | 'jungle'
  | 'volcanic'
  | 'adventure'
  | 'challenge'
  | 'trial'
  | 'practice';

export const ICON_PATHS: Record<IconName, string> = {
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2.2a6.8 6.8 0 1 1 0 13.6 6.8 6.8 0 0 1 0-13.6zM11 8h2v2.2h1.6v1.6H13V16h-2v-4.2H9.4V10.2H11V8z',
  fuel: 'M7 4h7l2 3v13H7V4zm2 2v3h5V6H9zm8.5 2.2 1.8 1.8V18a2 2 0 0 1-2 2h-.8v-2h.8V11l-1.2-1.2 1.4-1.6z',
  speed: 'M12 5a8 8 0 1 0 8 8h-2a6 6 0 1 1-6-6V5zm1 3.2 3.8 5.2-1.6 1.2L12 10.2 13 8.2z',
  distance: 'M4 18h16v2H4v-2zm2-3 3-8 3 5 3-7 3 10H6z',
  timer: 'M9 2h6v2H9V2zm3 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm1 3v5h4v2h-6V9h2z',
  pause: 'M7 5h3v14H7V5zm7 0h3v14h-3V5z',
  play: 'M8 5v14l11-7L8 5z',
  restart: 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z',
  garage: 'M3 11 12 4l9 7v9H3v-9zm4 8h4v-5h2v5h4v-6.2L12 6.8 7 12.8V19z',
  maps: 'M4 5.5 9 4l6 2 5-1.5V18l-5 1.5-6-2L4 19V5.5zm5 .3v11.4l6 2V7.8L9 5.8z',
  career: 'M6 20V10h3v10H6zm5 0V4h3v16h-3zm5 0v-7h3v7h-3z',
  records: 'M5 4h14v3H5V4zm0 5h10v3H5V9zm0 5h14v3H5v-3zm0 5h8v3H5v-3z',
  settings: 'M10 3h4l.6 2.2 2 .9 2.1-1.1 2.1 2.1-1.1 2.1.9 2L23 12v0l-2.2.6-.9 2 1.1 2.1-2.1 2.1-2.1-1.1-2 .9L14 21h-4l-.6-2.2-2-.9-2.1 1.1-2.1-2.1 1.1-2.1-.9-2L1 12l2.2-.6.9-2-1.1-2.1 2.1-2.1 2.1 1.1 2-.9L10 3zm2 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  engine: 'M4 10h3V8h4v2h3l2-2h3v3h2v4h-2v3h-3l-2-2H8v2H5v-3H3v-4h1zm5 2v2h4v-2H9z',
  grip: 'M7 4h3v7H7V4zm7 0h3v7h-3V4zM5 13h14v3H5v-3zm2 4h10v3H7v-3z',
  suspension: 'M11 3h2v4h3l-4 5 4 5h-3v4h-2v-4H8l4-5-4-5h3V3z',
  brakes: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm-1 2h2v6h-2V9z',
  tank: 'M6 7h12v12H6V7zm2 2v8h8V9H8zm3-5h2v3h-2V4z',
  paint: 'M12 3c4 5 6 8 6 11a6 6 0 1 1-12 0c0-3 2-6 6-11z',
  wheels: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  trophy: 'M7 4h10v3a5 5 0 0 1-4 4.9V15h3v2H8v-2h3v-3.1A5 5 0 0 1 7 7V4zm-3 1h2v2a3 3 0 0 1-2 2.8V5zm14 0h2v4.8A3 3 0 0 1 18 7V5z',
  medal: 'M12 3 9 8H6l3 3-1 5 4-2 4 2-1-5 3-3h-3L12 3z',
  flag: 'M6 3h2v18H6V3zm3 1h9l-2 3 2 3H9V4z',
  gas: 'M8 4h6l2 3v13H8V4zm2 2v3h4V6h-4z',
  brake: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-1 4h2v6h-2V7zm0 8h2v2h-2v-2z',
  audio: 'M4 10v4h3l4 3V7L7 10H4zm11.5-.5 1.4 1.4a3 3 0 0 1 0 4.2l-1.4 1.4-1.1-1.1a1.5 1.5 0 0 0 0-2.8l1.1-1.1z',
  graphics: 'M4 6h16v10H4V6zm2 2v6h12V8H6zm3 10h6v2H9v-2z',
  access: 'M12 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM7 10h10v2h-3v8h-2v-5h-2v5H8v-8H7v-2z',
  lock: 'M8 10V8a4 4 0 1 1 8 0v2h2v10H6V10h2zm2 0h4V8a2 2 0 1 0-4 0v2z',
  check: 'M5 12.5 9.5 17 19 7.5 17.6 6 9.5 14.2 6.4 11.1 5 12.5z',
  jeep: 'M4 13h2l1-3h8l2 3h3v4h-2.2a2 2 0 0 1-3.6 0H9.8a2 2 0 0 1-3.6 0H4v-4zm4.2 4a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  buggy: 'M3 14h3l2-4h6l3 4h4v3h-2a2 2 0 0 1-4 0H9a2 2 0 0 1-4 0H3v-3zm4.5 3.2a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  crawler: 'M3 12h3l1-3h9l2 3h3v5h-2.1a2.2 2.2 0 0 1-4 0H9.1a2.2 2.2 0 0 1-4 0H3v-5zm4.2 5.2a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2zm8.2 0a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2z',
  rally: 'M3 14h2l2-4h9l2 3h3v4h-2a2 2 0 0 1-4 0H9a2 2 0 0 1-4 0H3v-3zm4.2 3.2a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8.4 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  monster: 'M2 12h3l1-4h10l2 4h4v4h-2.2a2.6 2.6 0 0 1-4.6 0H8.8a2.6 2.6 0 0 1-4.6 0H2v-4zm4.4 5.4a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zm9.4 0a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z',
  countryside: 'M3 18 8 9l3 4 3-6 7 11H3z',
  desert: 'M3 18c3-6 6-6 9 0 2-4 5-5 9 0H3zm4-8 2-4 2 4H7z',
  snow: 'M12 3v18M5 7l14 10M19 7 5 17M4 12h16',
  jungle: 'M12 3c3 4 3 7 0 10 3 1 5 3 5 6H7c0-3 2-5 5-6-3-3-3-6 0-10z',
  volcanic: 'M4 19 10 8l2 3 3-6 5 14H4zm8-9 1.5 3h-3L12 10z',
  adventure: 'M5 19 12 4l7 15H5zm7-4 2 4h-4l2-4z',
  challenge: 'M6 20V9l6-5 6 5v11H6zm6-8 2 2-2 2-2-2 2-2z',
  trial: 'M12 4a8 8 0 1 0 8 8h-2a6 6 0 1 1-6-6V4zm1 3v5l3 2-1 1.6-4-2.4V7h2z',
  practice: 'M5 5h14v14H5V5zm3 3v8h8V8H8z',
};

export function iconFor(map: Record<string, IconName>, id: string, fallback: IconName): IconName {
  return map[id] ?? fallback;
}

export const VEHICLE_ICONS: Record<string, IconName> = {
  'ridge-runner': 'jeep',
  'summit-buggy': 'buggy',
  'peak-hauler': 'crawler',
  'rally-car': 'rally',
  'monster-truck': 'monster',
};

export const BIOME_ICONS: Record<string, IconName> = {
  countryside: 'countryside',
  desert: 'desert',
  snow: 'snow',
  jungle: 'jungle',
  volcanic: 'volcanic',
};

export const MODE_ICONS: Record<string, IconName> = {
  adventure: 'adventure',
  challenge: 'challenge',
  'time-trial': 'trial',
  practice: 'practice',
};

export const UPGRADE_ICONS: Record<string, IconName> = {
  engine: 'engine',
  grip: 'grip',
  suspension: 'suspension',
  brakes: 'brakes',
  fuel: 'tank',
};
