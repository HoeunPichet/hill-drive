import type { InputState } from '../../shared/types';

export interface ControlBindings {
  dispose: () => void;
  snapshot: () => InputState;
  clear: () => void;
  setTouch: (throttle: boolean, brake: boolean) => void;
}

const GAS_KEYS = new Set(['KeyD', 'ArrowRight', 'KeyW', 'ArrowUp']);
const BRAKE_KEYS = new Set(['KeyA', 'ArrowLeft', 'KeyS', 'ArrowDown']);

export function createControls(onPause: () => void, onRestart: () => void): ControlBindings {
  const keys = new Set<string>();
  let touchThrottle = false;
  let touchBrake = false;

  const clear = () => {
    keys.clear();
    touchThrottle = false;
    touchBrake = false;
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
    if (GAS_KEYS.has(event.code) || BRAKE_KEYS.has(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    }
  };

  const onKeyUp = (event: KeyboardEvent) => {
    keys.delete(event.code);
  };

  const onBlur = () => clear();
  const onVisibility = () => {
    if (document.hidden) clear();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);

  return {
    snapshot() {
      let throttle = touchThrottle ? 1 : 0;
      let brake = touchBrake ? 1 : 0;
      for (const code of keys) {
        if (GAS_KEYS.has(code)) throttle = 1;
        if (BRAKE_KEYS.has(code)) brake = 1;
      }
      return { throttle, brake };
    },
    clear,
    setTouch(throttle, brake) {
      touchThrottle = throttle;
      touchBrake = brake;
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
