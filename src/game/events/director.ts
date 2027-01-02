import type { BiomeId } from '../../shared/types';
import { hash2 } from '../terrain/rng';

export interface CourseEvent {
  id: string;
  biome: BiomeId;
  name: string;
  warning: string;
  startX: number;
  endX: number;
  warnX: number;
  gripScale: number;
}

const EVENT_COPY: Record<BiomeId, { name: string; warning: string; gripScale: number }> = {
  countryside: { name: 'Unstable bridge', warning: 'Unstable bridge ahead. Keep a steady throttle.', gripScale: 0.94 },
  desert: { name: 'Sandstorm', warning: 'Sandstorm ahead. Protect momentum.', gripScale: 0.92 },
  snow: { name: 'Ice bridge', warning: 'Ice bridge ahead. Keep the speed and ease off if the wheels spin.', gripScale: 0.9 },
  jungle: { name: 'Mud crossing', warning: 'Mud crossing ahead. Keep momentum.', gripScale: 0.93 },
  volcanic: { name: 'Unstable rock', warning: 'Unstable rock ahead. Stay centered.', gripScale: 0.93 },
};

export function eventsForCourse(seed: number, biome: BiomeId): CourseEvent[] {
  const copy = EVENT_COPY[biome];
  const startX = 160 + Math.floor(hash2(seed, biome.length * 17) * 80);
  return [
    {
      id: `${biome}-event-1`,
      biome,
      name: copy.name,
      warning: copy.warning,
      startX,
      endX: startX + 28,
      warnX: startX - 42,
      gripScale: copy.gripScale,
    },
  ];
}

export function eventAt(events: CourseEvent[], x: number): CourseEvent | null {
  return events.find((event) => x >= event.startX && x <= event.endX) ?? null;
}

export function eventWarningAt(events: CourseEvent[], x: number): CourseEvent | null {
  return events.find((event) => x >= event.warnX && x < event.startX) ?? null;
}

export function eventGripScale(events: CourseEvent[], x: number): number {
  return eventAt(events, x)?.gripScale ?? 1;
}
