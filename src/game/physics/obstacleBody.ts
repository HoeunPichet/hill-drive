import type RAPIER from '@dimforge/rapier3d-compat';
import { ferryHeight, ferryLocalProfile, jumpWorldProfile, quatFromAxisAngle, rampWorldProfile, type Obstacle } from '../terrain/obstacles';
import type { RapierModule } from './rapier';

export function spawnObstacleBody(rapier: RapierModule, world: RAPIER.World, obstacle: Obstacle): RAPIER.RigidBody {
  if (obstacle.kind === 'ramp' || obstacle.kind === 'jump') {
    const body = world.createRigidBody(rapier.RigidBodyDesc.fixed());
    const profile = obstacle.kind === 'jump' ? jumpWorldProfile(obstacle) : rampWorldProfile(obstacle);
    const points = new Float32Array(profile.length * 2 * 3);
    let cursor = 0;
    for (const side of [-obstacle.hz, obstacle.hz]) {
      for (const point of profile) {
        points[cursor++] = point.x;
        points[cursor++] = point.y;
        points[cursor++] = obstacle.z + side;
      }
    }
    const desc = rapier.ColliderDesc.convexHull(points);
    if (!desc) {
      world.removeRigidBody(body);
      throw new Error(`Jump or ramp hull failed for ${obstacle.id}`);
    }
    world.createCollider(desc.setFriction(1.02).setRestitution(0.01), body);
    return body;
  }

  if (obstacle.kind === 'ferry') {
    const body = world.createRigidBody(
      rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(obstacle.x, ferryHeight(obstacle, 0), obstacle.z),
    );
    const profile = ferryLocalProfile(obstacle);
    const points = new Float32Array(profile.length * 2 * 3);
    let cursor = 0;
    for (const side of [-obstacle.hz, obstacle.hz]) {
      for (const point of profile) {
        points[cursor++] = point.x;
        points[cursor++] = point.y;
        points[cursor++] = side;
      }
    }
    const desc = rapier.ColliderDesc.convexHull(points);
    if (!desc) {
      world.removeRigidBody(body);
      throw new Error(`Ferry hull failed for ${obstacle.id}`);
    }
    world.createCollider(desc.setFriction(1.04).setRestitution(0.01), body);
    return body;
  }

  const body = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(obstacle.x, obstacle.y, obstacle.z));
  if (obstacle.kind === 'log') {
    world.createCollider(
      rapier.ColliderDesc.cylinder(obstacle.hz, obstacle.radius)
        .setRotation(quatFromAxisAngle(1, 0, 0, Math.PI / 2))
        .setFriction(0.92)
        .setRestitution(0.01),
      body,
    );
  } else if (obstacle.kind === 'rock') {
    if (obstacle.hz > obstacle.radius + 0.05) {
      world.createCollider(
        rapier.ColliderDesc.cylinder(obstacle.hz, obstacle.radius)
          .setRotation(quatFromAxisAngle(1, 0, 0, Math.PI / 2))
          .setFriction(0.9)
          .setRestitution(0.01),
        body,
      );
    } else {
      world.createCollider(rapier.ColliderDesc.ball(obstacle.radius).setFriction(0.9).setRestitution(0.01), body);
    }
  }
  return body;
}

export function stepFerryBody(body: RAPIER.RigidBody, obstacle: Obstacle, elapsed: number): void {
  if (obstacle.kind !== 'ferry') return;
  body.setNextKinematicTranslation({ x: obstacle.x, y: ferryHeight(obstacle, elapsed), z: obstacle.z });
}
