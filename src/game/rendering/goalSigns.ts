import * as THREE from 'three';
import { GOAL_MARKS, goalColor } from '../joy/goalArt';
import type { EncounterKind } from '../joy/state';

const LABELS: Record<Exclude<EncounterKind, 'hazard'>, string> = {
  technical: 'CLIMB',
  shortcut: 'SPEED',
  stunt: 'JUMP',
  scenic: 'COAST',
  rival: 'RIVAL',
  chase: 'OUTRUN',
  courier: 'FRAGILE',
  glide: 'FLY',
};

/** Roadside sign for a goal. The texture is small, drawn once for each kind, and shared by every gate. */
export function makeGoalSign(kind: Exclude<EncounterKind, 'hazard'>): THREE.MeshBasicMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const color = goalColor(kind);
    ctx.fillStyle = '#0c1411';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 92, 96);
    ctx.fillRect(0, 88, 256, 8);
    ctx.save();
    ctx.translate(14, 12);
    ctx.scale(0.66, 0.66);
    ctx.fillStyle = '#0c1411';
    ctx.fill(new Path2D(GOAL_MARKS[kind]));
    ctx.restore();
    ctx.fillStyle = '#f3ead4';
    ctx.font = '700 58px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(LABELS[kind], 104, 47, 146);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, fog: false });
}
