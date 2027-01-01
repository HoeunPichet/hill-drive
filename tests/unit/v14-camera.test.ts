import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FollowCamera } from '../../src/game/rendering/camera';

/** Horizontal screen position of a point after a long straight at one speed: -1 is the left edge, 1 the right edge. */
function screenX(aspect: number, speed: number, offset: number): number {
  const follow = new FollowCamera(aspect);
  let x = 0;
  for (let i = 0; i < 600; i += 1) {
    x += speed / 60;
    follow.update(x, 0, speed, 1 / 60);
  }
  follow.camera.updateMatrixWorld();
  return new THREE.Vector3(x + offset, 0.4, 0).project(follow.camera).x;
}

describe('solo camera framing', () => {
  it('keeps the whole vehicle on screen at Rush speed', () => {
    for (const aspect of [375 / 812, 768 / 1024, 1, 1.25, 16 / 9, 844 / 390]) {
      for (const speed of [0, 15, 27, 33]) {
        expect(screenX(aspect, speed, -1.5), `${aspect.toFixed(2)} at ${speed} m/s`).toBeGreaterThan(-0.97);
      }
    }
  });

  it('shows more road ahead than behind', () => {
    for (const aspect of [375 / 812, 16 / 9]) expect(screenX(aspect, 20, 0)).toBeLessThan(0);
  });
});
