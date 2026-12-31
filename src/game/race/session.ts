import type { RaceConfig } from '../../shared/types';
import { RACE_COUNTDOWN_SECONDS, RACE_POST_FINISH_HARD_CAP, RACE_POST_FINISH_WAIT } from './config';
import { playerPlace, rankRacers, type RankedRacer } from './progress';
import { createRevivalState, type RevivalState } from './revival';

export type RacePhase = 'countdown' | 'running' | 'settling' | 'finished';

export interface RaceSession {
  config: RaceConfig;
  phase: RacePhase;
  countdown: number;
  elapsed: number;
  settleTimer: number;
  playerRevival: RevivalState;
  playerFinished: boolean;
  playerFinishTime: number | null;
  playerDnf: boolean;
}

export function createRaceSession(config: RaceConfig): RaceSession {
  return {
    config,
    phase: 'countdown',
    countdown: RACE_COUNTDOWN_SECONDS,
    elapsed: 0,
    settleTimer: 0,
    playerRevival: createRevivalState(),
    playerFinished: false,
    playerFinishTime: null,
    playerDnf: false,
  };
}

export function tickCountdown(session: RaceSession, dt: number): boolean {
  if (session.phase !== 'countdown') return session.phase === 'running' || session.phase === 'settling';
  session.countdown = Math.max(0, session.countdown - dt);
  if (session.countdown <= 0) {
    session.phase = 'running';
    session.elapsed = 0;
    return true;
  }
  return false;
}

export function countdownLabel(session: RaceSession): string {
  if (session.phase !== 'countdown') return '';
  if (session.countdown > 2) return '3';
  if (session.countdown > 1) return '2';
  if (session.countdown > 0) return '1';
  return 'GO';
}

export function markPlayerFinish(session: RaceSession, time: number): void {
  if (session.playerFinished) return;
  session.playerFinished = true;
  session.playerFinishTime = time;
  session.phase = 'settling';
  session.settleTimer = 0;
}

export function tickSettle(session: RaceSession, dt: number, allBotsDone: boolean, closeFinish = false): boolean {
  if (session.phase !== 'settling') return session.phase === 'finished';
  session.settleTimer += dt;
  if (allBotsDone || session.settleTimer >= RACE_POST_FINISH_HARD_CAP) {
    session.phase = 'finished';
    return true;
  }
  if (session.settleTimer >= RACE_POST_FINISH_WAIT && !closeFinish) {
    session.phase = 'finished';
    return true;
  }
  return false;
}

export function livePlace(racers: RankedRacer[]): { place: number; field: number } {
  return { place: playerPlace(racers), field: racers.length };
}

export function finalizeStandings(racers: RankedRacer[]): RankedRacer[] {
  return rankRacers(
    racers.map((racer) => ({
      ...racer,
      dnf: racer.finished ? false : true,
      finishTime: racer.finished ? racer.finishTime : null,
    })),
  );
}
