import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED, VEHICLES } from '../../src/shared/config';
import { courseSeed } from '../../src/game/core/Game';
import {
  applyDrive,
  clampVehicleSpeed,
  constrainPlanar,
  isGrounded,
  pitchFromPose,
  readPose,
  spawnVehicle,
  upYFromPose,
} from '../../src/game/physics/vehicle';
import { BIOMES } from '../../src/game/terrain/biomes';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { BOT_PROFILES, createBotMemory, decideBot, observeTerrain } from '../../src/game/race/bots';
import { BOT_ROSTER, RACE_PLAYER_LANE_Z } from '../../src/game/race/config';
import {
  beginRevival,
  completeRevival,
  createRevivalState,
  detectRevivalReason,
  safeRespawnX,
  safeRespawnY,
  tickRevival,
} from '../../src/game/race/revival';
import { resetVehicle } from '../../src/game/physics/vehicle';
import { consumeFuel, createFuel } from '../../src/game/gameplay/fuel';
import { raceFuelCapacity } from '../../src/game/race/config';

describe('V9 live-like medium bots on race lanes', () => {
  it('records medium bot progress with fuel, lanes, and revival', async () => {
    await RAPIER.init();
    const seed = courseSeed(DEFAULT_SEED, 'countryside', 'race');
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    world.timestep = 1 / 60;
    const bodies = new Map<number, RAPIER.RigidBody>();
    const sync = (x: number) => {
      const center = Math.floor(x / 24);
      for (let i = Math.max(0, center - 2); i <= center + 6; i += 1) {
        if (bodies.has(i)) continue;
        const mesh = buildChunkMesh(i, seed, 'countryside', 'race');
        const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
        world.createCollider(
          RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(
            1.05 * BIOMES.countryside.grip,
          ),
          body,
        );
        bodies.set(i, body);
      }
    };
    const startY = heightAt(6, seed, 'countryside', 'race') + 1.35;
    const capacity = raceFuelCapacity(VEHICLES['ridge-runner'].fuelCapacity, 1000);
    const bots = BOT_ROSTER.map((roster, index) => {
      const vehicle = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, startY, roster.laneZ, true);
      constrainPlanar(vehicle, roster.laneZ);
      return {
        index: index + 1,
        laneZ: roster.laneZ,
        vehicle,
        memory: createBotMemory(),
        revival: createRevivalState(),
        fuel: createFuel(capacity),
        progress: 0,
        throttle: 0,
        finishedAt: null as number | null,
      };
    });
    const player = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, startY, RACE_PLAYER_LANE_Z, true);
    constrainPlanar(player, RACE_PLAYER_LANE_Z);

    for (let step = 0; step < 60 * 110; step += 1) {
      const lead = Math.max(readPose(player).x, ...bots.map((bot) => readPose(bot.vehicle).x));
      sync(lead);
      applyDrive(player, 1, 0, 1 / 60, 1, 1);
      for (const bot of bots) {
        if (tickRevival(bot.revival, 1 / 60)) {
          const x = safeRespawnX(bot.progress, seed, 'countryside', 'race');
          const y = safeRespawnY(x, seed, 'countryside', 'race', false);
          resetVehicle(bot.vehicle, x, y, bot.laneZ);
          constrainPlanar(bot.vehicle, bot.laneZ);
          completeRevival(bot.revival);
        } else if (!bot.revival.active) {
          const pose = readPose(bot.vehicle);
          const terrain = observeTerrain(pose.x, BOT_PROFILES.medium.lookAhead, (x) => heightAt(x, seed, 'countryside', 'race'));
          const input = decideBot(
            BOT_PROFILES.medium,
            {
              x: pose.x,
              speed: bot.vehicle.controller.currentVehicleSpeed(),
              pitch: pitchFromPose(pose),
              grounded: isGrounded(bot.vehicle),
              upY: upYFromPose(pose),
              fuelRatio: bot.fuel.fuel / Math.max(1, bot.fuel.capacity),
              ...terrain,
            },
            bot.memory,
            1 / 60,
            seed,
            bot.index,
            step / 60,
          );
          bot.throttle = input.throttle;
          applyDrive(bot.vehicle, input.throttle, input.brake, 1 / 60, 1, 1);
          consumeFuel(bot.fuel, input.throttle, 1 / 60, VEHICLES['ridge-runner'].fuelBurnRate, bot.vehicle.controller.currentVehicleSpeed());
        } else {
          applyDrive(bot.vehicle, 0, 0, 1 / 60, 1, 1);
        }
        bot.vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      }
      player.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      world.step();
      constrainPlanar(player, RACE_PLAYER_LANE_Z);
      clampVehicleSpeed(player);
      for (const bot of bots) {
        constrainPlanar(bot.vehicle, bot.laneZ);
        clampVehicleSpeed(bot.vehicle);
        const pose = readPose(bot.vehicle);
        bot.progress = Math.max(bot.progress, Math.max(0, pose.x - 6));
        if (!bot.revival.active) {
          const reason = detectRevivalReason({
            x: pose.x,
            y: pose.y,
            z: pose.z,
            upY: upYFromPose(pose),
            speed: bot.vehicle.controller.currentVehicleSpeed(),
            grounded: isGrounded(bot.vehicle),
            throttle: bot.throttle,
            brake: bot.memory.brake,
            fuelEmpty: bot.fuel.fuel <= 0,
            progress: bot.progress,
            dt: 1 / 60,
            seed,
            biome: 'countryside',
            mode: 'race',
            state: bot.revival,
          });
          if (reason) beginRevival(bot.revival, reason);
        }
        if (bot.finishedAt == null && pose.x >= 1006) bot.finishedAt = step / 60;
      }
      if (bots.every((bot) => bot.finishedAt != null)) break;
    }

    const summary = bots.map((bot) => ({
      index: bot.index,
      laneZ: bot.laneZ,
      progress: Number(bot.progress.toFixed(1)),
      finishedAt: bot.finishedAt,
      revivals: bot.revival.count,
      fuel: Number(bot.fuel.fuel.toFixed(1)),
      x: Number(readPose(bot.vehicle).x.toFixed(1)),
      y: Number(readPose(bot.vehicle).y.toFixed(2)),
      upY: Number(upYFromPose(readPose(bot.vehicle)).toFixed(2)),
    }));
    world.free();
    writeFileSync('docs/testing/v9-medium-lane-sample.json', JSON.stringify({ seed, summary }, null, 2));
    expect(summary.every((row) => row.progress > 80), JSON.stringify(summary)).toBe(true);
    expect(summary.every((row) => row.finishedAt != null), JSON.stringify(summary)).toBe(true);
  }, 120_000);
});
