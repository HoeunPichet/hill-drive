import RAPIER from '@dimforge/rapier3d-compat';
import { GRAVITY, PHYSICS_DT } from '../../shared/config';

export type RapierModule = typeof RAPIER;

let ready: Promise<RapierModule> | null = null;

export function loadRapier(): Promise<RapierModule> {
  if (!ready) {
    ready = RAPIER.init().then(() => RAPIER);
  }
  return ready;
}

export function createPhysicsWorld(rapier: RapierModule): RAPIER.World {
  const world = new rapier.World({ x: 0, y: GRAVITY, z: 0 });
  world.timestep = PHYSICS_DT;
  return world;
}

export { RAPIER };
