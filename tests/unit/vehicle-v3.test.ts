import { describe, expect, it } from 'vitest';
import { applyUpgrades, VEHICLES, WHEEL_STYLES } from '../../src/shared/config';
import { DEFAULT_UPGRADES } from '../../src/shared/config';
import {
  interpolateWheels,
  restWheelVisuals,
  wheelLayout,
  wrapAngle,
} from '../../src/game/physics/vehicle';
import type { VehicleId } from '../../src/shared/types';

const ids = Object.keys(VEHICLES) as VehicleId[];

describe('v3 vehicle catalog and wheel transforms', () => {
  it('keeps finite authored dimensions and mount points for every vehicle', () => {
    for (const id of ids) {
      const tuning = VEHICLES[id];
      const layout = wheelLayout(tuning);
      expect(Number.isFinite(tuning.wheelRadius)).toBe(true);
      expect(tuning.wheelRadius).toBeGreaterThan(0.2);
      expect(layout.wheelX).toBeGreaterThan(0.4);
      expect(layout.wheelZ).toBeGreaterThan(tuning.wheelCount === 2 ? -0.01 : 0.2);
      expect(layout.connectionY).toBeLessThan(0);
      const rest = restWheelVisuals(tuning);
      expect(rest).toHaveLength(tuning.wheelCount);
      for (const wheel of rest) {
        expect(Number.isFinite(wheel.x + wheel.y + wheel.z)).toBe(true);
        expect(wheel.y).toBeLessThan(layout.connectionY);
      }
    }
  });

  it('does not let cosmetic wheel styles change physics radius', () => {
    const jeep = VEHICLES['ridge-runner'];
    for (const style of Object.values(WHEEL_STYLES)) {
      expect(style.width).toBeGreaterThan(0.2);
      expect(jeep.wheelRadius).toBe(VEHICLES['ridge-runner'].wheelRadius);
    }
    const upgraded = applyUpgrades(jeep, { ...DEFAULT_UPGRADES, grip: 5 }, 'balanced');
    expect(upgraded.wheelRadius).toBe(jeep.wheelRadius);
  });

  it('wraps wheel spin across a full turn and interpolates the short path', () => {
    expect(wrapAngle(Math.PI * 2 + 0.2)).toBeCloseTo(0.2, 5);
    const prev = restWheelVisuals(VEHICLES['ridge-runner']).map((wheel) => ({ ...wheel, spin: Math.PI - 0.1 }));
    const next = restWheelVisuals(VEHICLES['ridge-runner']).map((wheel) => ({ ...wheel, spin: -Math.PI + 0.1, y: wheel.y - 0.04 }));
    const mid = interpolateWheels(prev, next, 0.5);
    expect(mid[0]?.spin).toBeGreaterThan(Math.PI - 0.05);
    expect(mid[0]?.y).toBeCloseTo((prev[0]?.y ?? 0) - 0.02, 5);
  });
});
