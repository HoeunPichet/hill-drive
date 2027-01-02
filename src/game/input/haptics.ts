/** Shortest time between two pulses, so a rough road never turns into a steady buzz. */
const GAP_MS = 130;

export interface Haptics {
  /** `strength` is 0 to 1. */
  pulse: (strength: number, ms: number) => void;
  setEnabled: (enabled: boolean) => void;
}

/** Vibration of a phone or a gamepad. Both are optional, and a device without them does nothing. */
export function createHaptics(): Haptics {
  let enabled = true;
  let last = 0;
  return {
    setEnabled(next) {
      enabled = next;
    },
    pulse(strength, ms) {
      const now = performance.now();
      if (!enabled || strength <= 0 || now - last < GAP_MS) return;
      last = now;
      const level = Math.min(1, strength);
      const pad = [...(navigator.getGamepads?.() ?? [])].find((item) => item?.connected && item.vibrationActuator);
      // Both calls may be refused, for example before the first touch on the page. Driving goes on without them.
      if (pad) void pad.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: level, weakMagnitude: level * 0.6 })?.catch(() => undefined);
      else if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(Math.round(ms * level));
    },
  };
}
