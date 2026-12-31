import { QUALITY } from '../../shared/config';
import type { QualityPreset } from '../../shared/types';

export function resolvePixelRatio(quality: QualityPreset): number {
  const cap = QUALITY[quality].pixelRatioCap;
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  return Math.min(cap, dpr);
}

export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    const ok = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch {
    return false;
  }
}
