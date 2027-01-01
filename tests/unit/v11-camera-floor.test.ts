import { describe, expect, it } from 'vitest';
import { FollowCamera } from '../../src/game/rendering/camera';

describe('race camera floor', () => {
  it('keeps the race camera above the track when the vehicle drops below it', () => {
    const camera = new FollowCamera(16 / 9);
    camera.setRaceView(true);
    camera.snap(220, 7.3, 6.5);
    camera.update(220, 1.2, 0, 1 / 60, 6.5, 6.5);
    expect(camera.camera.position.y).toBeGreaterThan(6.5 + 2.3);
    camera.snap(220, 1.2, 6.5);
    expect(camera.camera.position.y).toBeGreaterThan(6.5 + 2.3);
  });
});
