import { TRACK_HALF_WIDTH } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { heightAt, slopeAt } from '../terrain/height';
import { obstaclesForChunk, obstacleSignature, type Obstacle } from '../terrain/obstacles';
import { surfaceAt } from '../terrain/surfaces';
import { BOT_ROSTER, RACE_PLAYER_LANE_Z } from './config';

export interface RaceLane {
  id: string;
  z: number;
}

export interface RaceCourseSample {
  x: number;
  height: number;
  slope: number;
  surface: string;
}

export interface RaceCourseDescriptor {
  seed: number;
  biome: BiomeId;
  mode: ModeId;
  signature: string;
  lanes: RaceLane[];
  samples: RaceCourseSample[];
  obstacles: Obstacle[];
}

export function raceLanes(): RaceLane[] {
  return [{ id: 'player', z: RACE_PLAYER_LANE_Z }, ...BOT_ROSTER.map((bot) => ({ id: bot.id, z: bot.laneZ }))];
}

export function raceCourseSignature(seed: number, biome: BiomeId, mode: ModeId): string {
  return `${seed}:${biome}:${mode}`;
}

export function describeRaceCourse(
  seed: number,
  biome: BiomeId,
  mode: ModeId,
  distance: number,
  step = 2,
): RaceCourseDescriptor {
  const samples: RaceCourseSample[] = [];
  const obstacles: Obstacle[] = [];
  const end = 6 + Math.max(0, distance);
  for (let x = 0; x <= end; x += step) {
    samples.push({
      x,
      height: heightAt(x, seed, biome, mode),
      slope: slopeAt(x, seed, 0.5, biome, mode),
      surface: surfaceAt(x, seed, biome),
    });
  }
  const chunks = Math.ceil(end / 24) + 1;
  for (let chunk = 0; chunk <= chunks; chunk += 1) {
    obstacles.push(...obstaclesForChunk(chunk, seed, biome, mode));
  }
  return {
    seed,
    biome,
    mode,
    signature: raceCourseSignature(seed, biome, mode),
    lanes: raceLanes(),
    samples,
    obstacles,
  };
}

export function laneObstacleSignature(course: RaceCourseDescriptor, laneZ: number): string {
  return course.obstacles
    .filter((obstacle) => Math.abs(laneZ - obstacle.z) <= obstacle.hz + 0.05)
    .map((obstacle) => obstacleSignature(obstacle))
    .join('|');
}

export function raceObstacleSpansTrack(obstacle: Obstacle): boolean {
  return obstacle.hz + 0.05 >= TRACK_HALF_WIDTH;
}
