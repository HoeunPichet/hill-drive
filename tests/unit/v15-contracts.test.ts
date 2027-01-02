import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED, VEHICLES } from '../../src/shared/config';
import { courseSeed } from '../../src/game/core/Game';
import { GRAVITY_PRESETS } from '../../src/game/uncharted/lab';
import { CONTRACTS, contractProgress, type ContractDef } from '../../src/game/uncharted/contracts';
import { careful, driveSolo, gasOnly, skilled, type SoloDriver } from './drive-sim';

function attempt(def: ContractDef, driver: SoloDriver) {
  const vehicleId = def.vehicleId ?? 'ridge-runner';
  const run = driveSolo({
    seed: def.seed,
    biome: def.biome,
    mode: def.mode,
    vehicle: vehicleId,
    driver,
    allowJumps: true,
    startFuelRatio: def.startFuelRatio,
    skipFuel: def.skipFuelPickups,
    weather: def.forceWeather,
    maxSeconds: 200,
  });
  const status = contractProgress(def, {
    finished: run.reason === 'finish',
    fuelLeft: run.fuelLeft,
    fuelCapacity: VEHICLES[vehicleId].fuelCapacity,
    cleanLandings: run.cleanLandings,
    peakAir: run.peakAir,
    coins: run.coins,
    distance: run.distance,
    elapsed: run.time,
    hardLandings: run.hardLandings,
    cargo: run.cargo,
    vehicleId,
    biome: def.biome,
    mode: def.mode,
    weather: def.forceWeather === 'gust' ? 'Gusts' : def.forceWeather === 'haze' ? 'Haze' : '',
    night: Boolean(def.night),
  });
  return { cleared: status.cleared, label: status.label, run };
}

const ways: Record<string, SoloDriver> = {
  careful: careful(),
  skilled: skilled(),
  saver: skilled({ fuelSaver: true }),
  noRush: skilled({ rush: false }),
  gentle: skilled({ crest: 0.5, rush: false }),
};

describe('V15 contracts ask for driving', () => {
  beforeAll(() => RAPIER.init());

  it('cannot mostly be cleared with a held throttle, and every one can be cleared by driving', () => {
    const rows = CONTRACTS.map((def) => {
      const gas = attempt(def, gasOnly);
      const tries = Object.entries(ways).map(([name, driver]) => ({ name, ...attempt(def, driver) }));
      return { id: def.id, gas: gas.cleared, gasLabel: `${gas.label} (${gas.run.reason})`, ways: tries.filter((item) => item.cleared).map((item) => item.name), best: tries.map((item) => `${item.name}: ${item.label}`).join(' / ') };
    });
    if (process.env.SHOW) console.log(rows.map((row) => `${row.id} gas=${row.gas} [${row.gasLabel}] by=${row.ways} {${row.best}}`).join('\n'));
    expect(rows.filter((row) => !row.gas).length, 'contracts a held throttle fails').toBeGreaterThanOrEqual(CONTRACTS.length / 2);
    expect(rows.filter((row) => row.ways.length === 0).map((row) => row.id)).toEqual([]);
  }, 60_000);

  it('makes fuel run out for a held throttle in Endless Adventure (T-04)', () => {
    const run = driveSolo({ seed: courseSeed(DEFAULT_SEED, 'countryside', 'adventure'), biome: 'countryside', mode: 'adventure', vehicle: 'ridge-runner', driver: gasOnly, maxSeconds: 260 });
    if (process.env.SHOW) console.log('endless', run.reason, run.distance.toFixed(0), run.fuelLeft.toFixed(0));
    expect(run.reason).not.toBe('timeout');
    expect(run.fuelLeft).toBeLessThan(VEHICLES['ridge-runner'].fuelCapacity * 0.5);
  }, 30_000);

  it('makes Lab gravity change the drive (T-14)', () => {
    const drive = (gravity: number) => driveSolo({ seed: 777, biome: 'volcanic', mode: 'challenge', vehicle: 'ridge-runner', driver: gasOnly, gravity, allowJumps: true });
    const light = drive(GRAVITY_PRESETS.light.value);
    const heavy = drive(GRAVITY_PRESETS.heavy.value);
    if (process.env.SHOW) for (const run of [light, heavy]) console.log(run.reason, run.time.toFixed(2), run.peakAir.toFixed(2), run.airShare.toFixed(3));
    expect(light.airShare).toBeGreaterThan(heavy.airShare * 1.3);
  }, 30_000);
});
