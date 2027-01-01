import { describe, expect, it } from 'vitest';
import { CONTRACTS } from '../../src/game/uncharted/contracts';
import { MASTERY_CHALLENGES } from '../../src/game/uncharted/mastery';
import { validateCourse } from '../../src/game/terrain/validate';

describe('V15 course seeds', () => {
  it('keeps every contract and mastery course traversable', () => {
    for (const contract of CONTRACTS) {
      expect(validateCourse(contract.seed, contract.biome, contract.mode, 12).ok, contract.id).toBe(true);
    }
    for (const trial of MASTERY_CHALLENGES) {
      expect(validateCourse(trial.seed, trial.biome, trial.mode, 12).ok, trial.id).toBe(true);
    }
  });
});
