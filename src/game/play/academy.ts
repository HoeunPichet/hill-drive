import type { HudSnapshot } from '../../shared/types';
import { ACADEMY_LESSONS } from './hub';

export type AcademyLessonId = (typeof ACADEMY_LESSONS)[number]['id'];

/** What one lesson has seen so far. A new lesson starts with a new one. */
export interface AcademyWatch {
  lesson: AcademyLessonId;
  fromDistance: number;
  fromLandings: number;
  fromAir: number;
  topSpeed: number;
  done: boolean;
}

export type AcademyReading = Pick<HudSnapshot, 'distance' | 'speedKph' | 'airtime' | 'cleanLandings'>;

const THROTTLE_METRES = 25;
const BRAKE_FROM_KPH = 28;
const BRAKE_TO_KPH = 6;
const AIR_SECONDS = 0.35;

export function startLesson(index: number, now: AcademyReading): AcademyWatch {
  return {
    lesson: ACADEMY_LESSONS[index]!.id,
    fromDistance: now.distance,
    fromLandings: now.cleanLandings,
    fromAir: now.airtime,
    topSpeed: 0,
    done: false,
  };
}

/** A restart puts the counters back to zero, so the lesson measures from the new start. */
export function watchLesson(watch: AcademyWatch, now: AcademyReading): AcademyWatch {
  if (watch.done) return watch;
  const next = {
    ...watch,
    fromDistance: Math.min(watch.fromDistance, now.distance),
    fromLandings: Math.min(watch.fromLandings, now.cleanLandings),
    fromAir: Math.min(watch.fromAir, now.airtime),
    topSpeed: Math.max(watch.topSpeed, now.speedKph),
  };
  if (next.lesson === 'throttle') next.done = now.distance - next.fromDistance >= THROTTLE_METRES;
  if (next.lesson === 'brake') next.done = next.topSpeed >= BRAKE_FROM_KPH && now.speedKph <= BRAKE_TO_KPH;
  if (next.lesson === 'air') next.done = now.airtime - next.fromAir >= AIR_SECONDS;
  if (next.lesson === 'recover') next.done = now.cleanLandings > next.fromLandings;
  return next;
}
