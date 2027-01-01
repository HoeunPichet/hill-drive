import { GENERATOR_VERSION } from '../terrain/biomes';
import { makeLabConfig } from './lab';
import type { LabConfig } from './state';

export const SHARE_PREFIX = 'SRU1';
export const SHARE_VERSION = 1;
export const SHARE_MAX_LENGTH = 480;

export interface SharePayload {
  v: number;
  g: number;
  biome: string;
  mode: string;
  seed: number;
  distance: number;
  weather: string;
  gravity: string;
  hazards: boolean;
  powerUps: boolean;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(text: string): string | null {
  try {
    const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeShare(config: LabConfig): string {
  const payload: SharePayload = {
    v: SHARE_VERSION,
    g: GENERATOR_VERSION,
    biome: config.biome,
    mode: config.mode,
    seed: config.seed,
    distance: config.distance,
    weather: config.weather,
    gravity: config.gravity,
    hazards: config.hazards,
    powerUps: false,
  };
  return `${SHARE_PREFIX}.${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeShare(raw: string): { ok: true; config: LabConfig } | { ok: false; error: string } {
  const text = raw.trim();
  if (!text) return { ok: false, error: 'Paste a Summit Lab share string.' };
  if (text.length > SHARE_MAX_LENGTH) return { ok: false, error: 'That share string is too long.' };
  if (/[<>]|javascript:|data:/i.test(text)) return { ok: false, error: 'Share strings cannot contain markup or scripts.' };
  const [prefix, body] = text.split('.');
  if (prefix !== SHARE_PREFIX || !body) return { ok: false, error: 'That is not a Summit Lab share string.' };
  const json = fromBase64Url(body);
  if (!json) return { ok: false, error: 'The share string could not be read.' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: 'The share string is not valid data.' };
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'The share string is incomplete.' };
  const payload = parsed as Record<string, unknown>;
  if (payload.v !== SHARE_VERSION) return { ok: false, error: 'This share string uses an unsupported version.' };
  if (payload.g !== GENERATOR_VERSION) return { ok: false, error: 'This share string was made for a different terrain generator.' };
  if (payload.powerUps) return { ok: false, error: 'Arcade power-ups are not available in this build.' };
  const made = makeLabConfig({
    biome: payload.biome as LabConfig['biome'],
    mode: payload.mode as LabConfig['mode'],
    seed: Number(payload.seed),
    distance: Number(payload.distance),
    weather: payload.weather as LabConfig['weather'],
    gravity: payload.gravity as LabConfig['gravity'],
    hazards: payload.hazards !== false,
    powerUps: false,
  });
  if (!made.ok) return made;
  return made;
}
