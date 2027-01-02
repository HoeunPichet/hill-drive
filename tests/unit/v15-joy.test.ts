import { describe, expect, it } from 'vitest';
import { ENGINE_VOICES, engineNote } from '../../src/game/audio/sfx';
import { createMomentTracker, noteNearMiss } from '../../src/game/joy/moments';
import { encountersForCourse, jumpsFromEncounters } from '../../src/game/joy/director';
import { rivalTalk, type TalkCue } from '../../src/game/joy/rivals';
import { BOT_PROFILES, pacedProfile, racePace } from '../../src/game/race/bots';
import { FollowCamera } from '../../src/game/rendering/camera';
import { crushable, type Obstacle } from '../../src/game/terrain/obstacles';
import { heightAt } from '../../src/game/terrain/height';
import { coinArc } from '../../src/game/uncharted/routes';

describe('race pacing', () => {
  it('leaves a close race alone, and grows with the gap up to a limit', () => {
    expect(Math.abs(racePace(3))).toBe(0);
    expect(Math.abs(racePace(-3))).toBe(0);
    expect(racePace(-10)).toBeGreaterThan(0);
    expect(racePace(10)).toBeLessThan(0);
    expect(racePace(-500)).toBe(1);
    expect(racePace(500)).toBe(-1);
  });

  it('never drives a rival better than a Hard one, and changes only how it drives', () => {
    const chase = pacedProfile(BOT_PROFILES.easy, 'easy', 1);
    expect(chase.cruise).toBeCloseTo(BOT_PROFILES.hard.cruise, 6);
    expect(chase.mistakeRate).toBeCloseTo(BOT_PROFILES.hard.mistakeRate, 6);
    expect(chase.lookAhead).toBe(BOT_PROFILES.easy.lookAhead);
    expect(pacedProfile(BOT_PROFILES.hard, 'hard', 1)).toBe(BOT_PROFILES.hard);
    expect(pacedProfile(BOT_PROFILES.hard, 'hard', -1).cruise).toBeLessThan(BOT_PROFILES.hard.cruise);
    expect(pacedProfile(BOT_PROFILES.medium, 'medium', 0)).toBe(BOT_PROFILES.medium);
  });
});

describe('rival talk', () => {
  it('gives each rival its own short lines that do not repeat at once', () => {
    const cues: TalkCue[] = ['passes', 'passed', 'wrecks', 'seesWreck', 'final'];
    const all = new Set<string>();
    for (const id of ['bot-1', 'bot-2', 'bot-3']) {
      for (const cue of cues) {
        const first = rivalTalk(id, 'Atlas', cue, 0);
        expect(first).toMatch(/^Atlas: “.+”$/);
        expect(first.length, first).toBeLessThan(48);
        expect(rivalTalk(id, 'Atlas', cue, 1)).not.toBe(first);
        expect(all.has(first), first).toBe(false);
        all.add(first);
      }
    }
    expect(rivalTalk('nobody', 'X', 'final', 0)).toBe('');
  });
});

describe('endless jumps', () => {
  it('keeps the first jumps gentle, throws later, and hangs coins above the landing', () => {
    let early = 0;
    let late = 0;
    for (const seed of [99, 4242, 777, 31337]) {
      const jumps = jumpsFromEncounters(encountersForCourse(seed, 'countryside', 'adventure'), seed, 'adventure');
      for (const jump of jumps) {
        if (jump.launch) late += 1;
        else early += 1;
        if (jump.launch) expect(jump.x).toBeGreaterThan(300);
        else expect(jump.x).toBeLessThan(345);
      }
      const ramp = jumps.find((jump) => jump.launch);
      if (!ramp) continue;
      const coins = coinArc(ramp, (x) => heightAt(x, seed, 'countryside', 'adventure'));
      expect(new Set(coins.map((coin) => coin.id)).size).toBe(coins.length);
      for (const coin of coins) expect(coin.y - heightAt(coin.x, seed, 'countryside', 'adventure')).toBeGreaterThan(1);
    }
    expect(early).toBeGreaterThan(0);
    expect(late).toBeGreaterThan(0);
  });
});

describe('vehicle character', () => {
  it('lets a moving monster truck flatten a log or a rock right ahead, and nothing else', () => {
    const at = (kind: string, x: number) => ({ kind, x }) as Obstacle;
    expect(crushable(at('log', 11.5), 10, 12)).toBe(true);
    expect(crushable(at('rock', 11.5), 10, 12)).toBe(true);
    expect(crushable(at('log', 11.5), 10, 3)).toBe(false);
    expect(crushable(at('log', 20), 10, 12)).toBe(false);
    for (const kind of ['jump', 'ramp', 'ferry', 'puddle']) expect(crushable(at(kind, 11.5), 10, 12), kind).toBe(false);
  });

  it('changes gear in combustion vehicles and climbs without a gap in the electric one', () => {
    const drops = (voice: (typeof ENGINE_VOICES)[keyof typeof ENGINE_VOICES]) => {
      let count = 0;
      for (let speed = 0.1; speed < 24; speed += 0.1) if (engineNote(voice, speed, 1) < engineNote(voice, speed - 0.1, 1) - 5) count += 1;
      return count;
    };
    expect(drops(ENGINE_VOICES.electric)).toBe(0);
    for (const [name, voice] of Object.entries(ENGINE_VOICES)) if (name !== 'electric') expect(drops(voice), name).toBe(voice.gears.length);
    expect(engineNote(ENGINE_VOICES.monster, 12.5, 1)).toBeLessThan(engineNote(ENGINE_VOICES.bike, 12.5, 1));
  });
});

describe('camera at speed', () => {
  const fovAt = (pace: number, reducedMotion: boolean) => {
    const camera = new FollowCamera(16 / 9);
    camera.setFeel({ shake: true, reducedMotion });
    for (let i = 0; i < 300; i += 1) camera.update(i * 0.3, 0, 18, 1 / 60, 0, -1, pace);
    return camera.camera.fov;
  };

  it('widens the view at speed, and stays still with reduced motion', () => {
    expect(fovAt(1, false)).toBeGreaterThan(fovAt(0, false) + 5);
    expect(fovAt(1, true)).toBe(fovAt(0, true));
  });
});

describe('close calls', () => {
  it('names what was cleared, and counts one obstacle once', () => {
    const tracker = createMomentTracker();
    expect(noteNearMiss(tracker, 120, 'Flew over Blaze')?.label).toBe('Flew over Blaze');
    expect(noteNearMiss(tracker, 130, 'Cleared the log')).toBeNull();
    expect(noteNearMiss(tracker, 400, 'Cleared the log')?.label).toBe('Cleared the log');
  });
});
