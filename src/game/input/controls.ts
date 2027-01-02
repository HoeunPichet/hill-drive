import { CONTROL_LAYOUTS } from '../../shared/config';
import type { ControlLayout, InputState } from '../../shared/types';

export interface ControlBindings {
  dispose: () => void;
  snapshot: () => InputState;
  clear: () => void;
  setTouch: (throttle: boolean, brake: boolean) => void;
  /** Left and right buttons: -1, 0, or 1. */
  setTouchSteer: (steer: number) => void;
  /** Whether this run is steered. It decides what the left and right keys do. */
  setSteered: (steered: boolean) => void;
  setTouchRush: (held: boolean) => void;
  consumeRush: () => boolean;
  setTouchAbility: (held: boolean) => void;
  consumeAbility: () => boolean;
  /** Arcade item: F, the item button, or the left shoulder button. */
  setTouchItem: (held: boolean) => void;
  consumeItem: () => boolean;
  /** Keys 1 to 3, or left, up, right on the directional pad. Zero-based, in the order the fork shows its routes. */
  consumeFork: () => number | null;
  setLayout: (layout: ControlLayout) => void;
  pollGamepad: () => void;
  restoreHeld: () => void;
}

export interface DriveKeys {
  gas: Set<string>;
  brake: Set<string>;
  left: Set<string>;
  right: Set<string>;
}

const NO_KEYS: string[] = [];

/** Steered runs use up and down for the pedals and left and right for the wheel. Classic Hill Climb keeps both pairs as pedals. */
export function keysForLayout(layout: ControlLayout, steered = false): DriveKeys {
  const def = CONTROL_LAYOUTS[layout];
  const use = steered ? def.steered : { gas: def.gas, brake: def.brake, left: NO_KEYS, right: NO_KEYS };
  return { gas: new Set(use.gas), brake: new Set(use.brake), left: new Set(use.left), right: new Set(use.right) };
}

const NOT_STEERED = { steered: false, touch: 0, gamepad: 0 };

export function resolveDriveInput(
  keys: Iterable<string>,
  layout: ControlLayout,
  touchThrottle: boolean,
  touchBrake: boolean,
  gamepadThrottle: number,
  gamepadBrake: number,
  rushHeld = false,
  abilityHeld = false,
  steering: { steered: boolean; touch: number; gamepad: number } = NOT_STEERED,
  mapping: DriveKeys = keysForLayout(layout, steering.steered),
): InputState {
  let throttle = touchThrottle ? 1 : 0;
  let brake = touchBrake ? 1 : 0;
  let rush = rushHeld;
  let ability = abilityHeld;
  let left = 0;
  let right = 0;
  for (const code of keys) {
    if (mapping.gas.has(code)) throttle = 1;
    if (mapping.brake.has(code)) brake = 1;
    if (mapping.left.has(code)) left = 1;
    if (mapping.right.has(code)) right = 1;
    if (code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight') rush = true;
    if (code === 'KeyQ') ability = true;
  }
  throttle = Math.max(throttle, gamepadThrottle);
  brake = Math.max(brake, gamepadBrake);
  const steer = steering.steered ? Math.max(-1, Math.min(1, right - left + steering.touch + steering.gamepad)) : 0;
  return { throttle, brake, rush, ability, steer };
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
  const steering = { steered: false, touch: 0, gamepad: 0 };
  let mapping = keysForLayout(layout);
  let touchThrottle = false;
  let touchBrake = false;
  let gamepadThrottle = 0;
  let gamepadBrake = 0;
  let touchRush = false;
  let gamepadRush = false;
  let rushLatch = false;
  let touchAbility = false;
  let gamepadAbility = false;
  let abilityLatch = false;
  let gamepadItem = false;
  let itemLatch = false;
  let forkPick: number | null = null;
  let pauseLatch = false;
  // A tap can start and end between two physics steps, so a press is remembered until it is read.
  let rushTapped = false;
  let abilityTapped = false;
  let itemTapped = false;

  const clear = () => {
    keys.clear();
    rushTapped = false;
    abilityTapped = false;
    itemTapped = false;
    gamepadItem = false;
    steering.touch = 0;
    steering.gamepad = 0;
    touchThrottle = false;
    touchBrake = false;
    gamepadThrottle = 0;
    gamepadBrake = 0;
    touchRush = false;
    gamepadRush = false;
    touchAbility = false;
    gamepadAbility = false;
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
    const fork = ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].indexOf(event.code);
    if (fork >= 0) {
      forkPick = fork % 3;
      return;
    }
    if (event.code === 'KeyR') {
      event.preventDefault();
      onRestart();
      return;
    }
    if (
      mapping.gas.has(event.code) ||
      mapping.brake.has(event.code) ||
      mapping.left.has(event.code) ||
      mapping.right.has(event.code) ||
      event.code === 'KeyE' ||
      event.code === 'KeyQ' ||
      event.code === 'KeyF' ||
      event.code === 'ShiftLeft' ||
      event.code === 'ShiftRight'
    ) {
      event.preventDefault();
      held.add(event.code);
      keys.add(event.code);
      if (event.code === 'KeyQ') abilityTapped = true;
      else if (event.code === 'KeyF') itemTapped = true;
      else if (event.code === 'KeyE' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') rushTapped = true;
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
      return resolveDriveInput(
        keys,
        currentLayout,
        touchThrottle,
        touchBrake,
        gamepadThrottle,
        gamepadBrake,
        touchRush || gamepadRush,
        touchAbility || gamepadAbility,
        steering,
        mapping,
      );
    },
    clear,
    setTouch(throttle, brake) {
      touchThrottle = throttle;
      touchBrake = brake;
    },
    setTouchSteer(steer) {
      steering.touch = steer;
    },
    setSteered(steered) {
      if (steering.steered === steered) return;
      steering.steered = steered;
      mapping = keysForLayout(currentLayout, steered);
    },
    setTouchRush(held) {
      if (held) rushTapped = true;
      touchRush = held;
    },
    consumeRush() {
      const held =
        touchRush ||
        gamepadRush ||
        keys.has('KeyE') ||
        keys.has('ShiftLeft') ||
        keys.has('ShiftRight');
      const pressed = rushTapped || (held && !rushLatch);
      rushTapped = false;
      rushLatch = held;
      return pressed;
    },
    setTouchAbility(held) {
      if (held) abilityTapped = true;
      touchAbility = held;
    },
    consumeAbility() {
      const held = touchAbility || gamepadAbility || keys.has('KeyQ');
      const pressed = abilityTapped || (held && !abilityLatch);
      abilityTapped = false;
      abilityLatch = held;
      return pressed;
    },
    setTouchItem(held) {
      if (held) itemTapped = true;
    },
    consumeItem() {
      const pressed = itemTapped || (gamepadItem && !itemLatch);
      itemTapped = false;
      itemLatch = gamepadItem;
      return pressed;
    },
    consumeFork() {
      const pick = forkPick;
      forkPick = null;
      return pick;
    },
    setLayout(next) {
      if (next === currentLayout) return;
      currentLayout = next;
      mapping = keysForLayout(next, steering.steered);
      keys.clear();
      held.clear();
    },
    restoreHeld,
    pollGamepad() {
      const pads = typeof navigator !== 'undefined' ? navigator.getGamepads?.() : null;
      const pad = pads ? [...pads].find((item) => item?.connected) : null;
      if (!pad) {
        gamepadThrottle = 0;
        gamepadBrake = 0;
        gamepadRush = false;
        gamepadAbility = false;
        gamepadItem = false;
        steering.gamepad = 0;
        pauseLatch = false;
        return;
      }
      const rt = pad.buttons[7]?.value ?? 0;
      const lt = pad.buttons[6]?.value ?? 0;
      const a = pad.buttons[0]?.pressed ? 1 : 0;
      const b = pad.buttons[1]?.pressed ? 1 : 0;
      gamepadThrottle = Math.max(applyDeadzone(rt), a);
      gamepadBrake = Math.max(applyDeadzone(lt), b);
      const stick = pad.axes[0] ?? 0;
      steering.gamepad = Math.sign(stick) * applyDeadzone(stick, 0.14);
      gamepadRush = Boolean(pad.buttons[2]?.pressed);
      gamepadAbility = Boolean(pad.buttons[3]?.pressed);
      gamepadItem = Boolean(pad.buttons[4]?.pressed);
      if (pad.buttons[14]?.pressed) forkPick = 0;
      else if (pad.buttons[12]?.pressed) forkPick = 1;
      else if (pad.buttons[15]?.pressed) forkPick = 2;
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
