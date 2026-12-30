import { CONTROL_LAYOUTS } from '../../shared/config';
import type { ControlLayout, InputState } from '../../shared/types';

export interface ControlBindings {
  dispose: () => void;
  snapshot: () => InputState;
  clear: () => void;
  setTouch: (throttle: boolean, brake: boolean) => void;
  setLayout: (layout: ControlLayout) => void;
  pollGamepad: () => void;
  restoreHeld: () => void;
}

export function keysForLayout(layout: ControlLayout): { gas: Set<string>; brake: Set<string> } {
  const def = CONTROL_LAYOUTS[layout];
  return { gas: new Set(def.gas), brake: new Set(def.brake) };
}

export function resolveDriveInput(
  keys: Iterable<string>,
  layout: ControlLayout,
  touchThrottle: boolean,
  touchBrake: boolean,
  gamepadThrottle: number,
  gamepadBrake: number,
): InputState {
  const mapping = keysForLayout(layout);
  let throttle = touchThrottle ? 1 : 0;
  let brake = touchBrake ? 1 : 0;
  for (const code of keys) {
    if (mapping.gas.has(code)) throttle = 1;
    if (mapping.brake.has(code)) brake = 1;
  }
  throttle = Math.max(throttle, gamepadThrottle);
  brake = Math.max(brake, gamepadBrake);
  return { throttle, brake };
}

function applyDeadzone(value: number, zone = 0.18): number {
  const mag = Math.abs(value);
  if (mag < zone) return 0;
  return Math.min(1, (mag - zone) / (1 - zone));
}

export function createControls(
  onPause: () => void,
  onRestart: () => void,
  layout: ControlLayout = 'standard',
): ControlBindings {
  const keys = new Set<string>();
  const held = new Set<string>();
  let currentLayout = layout;
  let touchThrottle = false;
  let touchBrake = false;
  let gamepadThrottle = 0;
  let gamepadBrake = 0;
  let pauseLatch = false;

  const clear = () => {
    keys.clear();
    touchThrottle = false;
    touchBrake = false;
    gamepadThrottle = 0;
    gamepadBrake = 0;
  };

  const restoreHeld = () => {
    keys.clear();
    for (const code of held) keys.add(code);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat) return;
    if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      onPause();
      return;
    }
    if (event.code === 'KeyR') {
      event.preventDefault();
      onRestart();
      return;
    }
    const mapping = keysForLayout(currentLayout);
    if (mapping.gas.has(event.code) || mapping.brake.has(event.code)) {
      event.preventDefault();
      held.add(event.code);
      keys.add(event.code);
    }
  };

  const onKeyUp = (event: KeyboardEvent) => {
    held.delete(event.code);
    keys.delete(event.code);
  };

  const onBlur = () => {
    held.clear();
    clear();
  };
  const onVisibility = () => {
    if (document.hidden) {
      held.clear();
      clear();
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);

  return {
    snapshot() {
      return resolveDriveInput(keys, currentLayout, touchThrottle, touchBrake, gamepadThrottle, gamepadBrake);
    },
    clear,
    setTouch(throttle, brake) {
      touchThrottle = throttle;
      touchBrake = brake;
    },
    setLayout(next) {
      if (next === currentLayout) return;
      currentLayout = next;
      keys.clear();
      held.clear();
    },
    restoreHeld,
    pollGamepad() {
      const pads = typeof navigator !== 'undefined' ? navigator.getGamepads?.() : null;
      const pad = pads?.[0];
      if (!pad) {
        gamepadThrottle = 0;
        gamepadBrake = 0;
        pauseLatch = false;
        return;
      }
      const rt = pad.buttons[7]?.value ?? 0;
      const lt = pad.buttons[6]?.value ?? 0;
      const a = pad.buttons[0]?.pressed ? 1 : 0;
      const b = pad.buttons[1]?.pressed ? 1 : 0;
      gamepadThrottle = Math.max(applyDeadzone(rt), a);
      gamepadBrake = Math.max(applyDeadzone(lt), b);
      const start = Boolean(pad.buttons[9]?.pressed);
      if (start && !pauseLatch) onPause();
      pauseLatch = start;
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      clear();
    },
  };
}
