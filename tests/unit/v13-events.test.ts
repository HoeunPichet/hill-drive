import { describe, expect, it } from 'vitest';
import { eventAt, eventGripScale, eventWarningAt, eventsForCourse } from '../../src/game/events/director';

describe('V13 dynamic events', () => {
  it('places one deterministic warned event per biome away from the start and revival band', () => {
    const first = eventsForCourse(5370206, 'countryside');
    const again = eventsForCourse(5370206, 'countryside');
    expect(first).toEqual(again);
    expect(first).toHaveLength(1);
    expect(first[0]!.warnX).toBeGreaterThan(80);
    expect(first[0]!.startX).toBeGreaterThan(first[0]!.warnX);
    expect(eventWarningAt(first, first[0]!.warnX + 1)?.name).toBe('Unstable bridge');
    expect(eventAt(first, first[0]!.startX + 2)?.gripScale).toBeLessThan(1);
    expect(eventGripScale(first, 12)).toBe(1);
  });

  it('keeps event grip changes small', () => {
    for (const biome of ['countryside', 'desert', 'snow', 'jungle', 'volcanic'] as const) {
      const event = eventsForCourse(99, biome)[0]!;
      expect(event.gripScale).toBeGreaterThanOrEqual(0.9);
      expect(event.gripScale).toBeLessThan(1);
    }
  });
});
