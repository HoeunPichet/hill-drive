import { describe, expect, it } from 'vitest';
import { formatRaceRecordKey, medalLabel } from '../../src/app/format';

describe('player-facing record labels', () => {
  it('turns race record keys into readable race descriptions', () => {
    expect(formatRaceRecordKey('countryside:ridge-runner:medium:1000:3')).toBe(
      'Countryside · Trail Jeep · Medium · 1,000 m · 3 opponents',
    );
  });

  it('names medals without exposing empty enum values', () => {
    expect(medalLabel('gold')).toBe('Gold');
    expect(medalLabel('none')).toBe('No medal');
    expect(medalLabel(undefined)).toBe('No medal');
  });
});
