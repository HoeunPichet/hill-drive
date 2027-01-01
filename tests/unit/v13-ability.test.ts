import { describe, expect, it } from 'vitest';
import {
  ABILITY_COST,
  abilityDriveMods,
  abilityEnabledForMode,
  createAbility,
  tryActivateAbility,
  updateAbility,
} from '../../src/game/gameplay/ability';

describe('V13 vehicle abilities', () => {
  it('defines a distinct ability for every catalog vehicle and disables them in classic race', () => {
    expect(abilityEnabledForMode('race')).toBe(false);
    expect(createAbility('ridge-runner', true).def.name).toBe('Climb Assist');
    expect(createAbility('dirt-bike', true).def.name).toBe('Wheelie');
    expect(createAbility('electric-offroader', true).def.name).toBe('Torque Surge');
  });

  it('activates only with a full meter and then cools down', () => {
    const ability = createAbility('rally-car', true);
    expect(tryActivateAbility(ability)).toBe(false);
    ability.energy = ABILITY_COST;
    expect(tryActivateAbility(ability)).toBe(true);
    expect(ability.active).toBe(true);
    expect(abilityDriveMods(ability, 0, true).engine).toBeGreaterThan(1.1);
    for (let i = 0; i < 180; i += 1) {
      updateAbility(ability, { dt: 1 / 60, distance: 20, speed: 12, throttle: 1, activate: false, paused: false });
    }
    expect(ability.active).toBe(false);
    expect(tryActivateAbility(ability)).toBe(false);
  });

  it('does not recharge while stationary', () => {
    const ability = createAbility('ridge-runner', true);
    ability.energy = 10;
    for (let i = 0; i < 90; i += 1) {
      updateAbility(ability, { dt: 1 / 60, distance: 0.2, speed: 0.1, throttle: 1, activate: false, paused: false });
    }
    expect(ability.energy).toBe(10);
  });
});
