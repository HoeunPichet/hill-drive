import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../../src/shared/config';
import type { VehicleId } from '../../src/shared/types';
import { buildVehicleBody } from '../../src/game/rendering/vehicleModels';
import { wheelLook } from '../../src/game/rendering/wheelMesh';

const ids = Object.keys(VEHICLES) as VehicleId[];
const materials = () => {
  const make = () => new THREE.MeshStandardMaterial();
  return { paint: make(), dark: make(), glass: make(), light: make(), metal: make() };
};

describe('vehicle models', () => {
  it('builds every vehicle at every quality, with no broken geometry', () => {
    for (const id of ids) {
      for (const compact of [false, true]) {
        const built = buildVehicleBody(VEHICLES[id], materials(), true, compact);
        const box = new THREE.Box3().setFromObject(built.group);
        const size = box.getSize(new THREE.Vector3());
        expect(Number.isFinite(size.length()), id).toBe(true);
        expect(size.x, id).toBeGreaterThan(1.2);
        expect(size.x, id).toBeLessThan(3);
        built.geometries.forEach((geo) => geo.dispose());
      }
    }
  });

  it('gives each class its own outline and wheels', () => {
    const outlines = ids.map((id) => {
      const size = new THREE.Box3().setFromObject(buildVehicleBody(VEHICLES[id], materials(), false).group).getSize(new THREE.Vector3());
      const look = wheelLook(VEHICLES[id].archetype);
      return [size.x, size.y, size.z, look.width, look.rim].map((n) => n.toFixed(2)).join();
    });
    expect(new Set(outlines).size).toBe(ids.length);
    expect(wheelLook('bike').width).toBeLessThan(wheelLook('rally').width);
    expect(wheelLook('monster').width).toBeGreaterThan(wheelLook('jeep').width);
  });
});
