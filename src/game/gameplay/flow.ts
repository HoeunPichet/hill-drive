export interface FlowState {
  value: number;
  peak: number;
  label: string;
  cooldown: number;
  lastAwardX: number;
  bonus: number;
}

export const FLOW_BONUS_CAP = 36;
export const FLOW_BONUS_STEP = 6;

export function createFlow(): FlowState {
  return {
    value: 0,
    peak: 0,
    label: '',
    cooldown: 0,
    lastAwardX: 0,
    bonus: 0,
  };
}

export function updateFlow(
  flow: FlowState,
  input: {
    speed: number;
    grounded: boolean;
    /** In the air with the wheels below the body. Sliding on the roof is neither grounded nor flying. */
    flying?: boolean;
    throttle: number;
    pitch: number;
    distance: number;
    cleanLanding: boolean;
    slipping: boolean;
    dt: number;
  },
): void {
  flow.cooldown = Math.max(0, flow.cooldown - input.dt);
  const speed = Math.abs(input.speed);
  const climbing = input.grounded && speed >= 5.5 && speed <= 28 && Math.abs(input.pitch) < 0.55;
  const managed = climbing && input.throttle > 0.08 && !input.slipping;
  if (managed && input.distance > flow.lastAwardX + 1.2) {
    flow.value = Math.min(100, flow.value + 9 * input.dt);
  } else if ((input.flying ?? !input.grounded) && speed > 4) {
    flow.value = Math.min(100, flow.value + 8 * input.dt);
  } else {
    flow.value = Math.max(0, flow.value - (speed < 2.2 || input.flying === false && !input.grounded ? 24 : 8) * input.dt);
  }

  if (input.cleanLanding && input.distance > flow.lastAwardX + 2.4) {
    flow.value = Math.min(100, flow.value + 14);
    flow.label = 'Apex landing';
    flow.cooldown = 1.4;
    flow.lastAwardX = input.distance;
  } else if (flow.cooldown === 0 && flow.label === 'Apex landing') {
    flow.label = '';
  }

  if (flow.value >= 72 && flow.cooldown === 0 && input.distance > flow.lastAwardX + 8) {
    flow.bonus = Math.min(FLOW_BONUS_CAP, flow.bonus + FLOW_BONUS_STEP);
    flow.label = 'Apex flow';
    flow.cooldown = 2.4;
    flow.lastAwardX = input.distance;
  }

  flow.peak = Math.max(flow.peak, flow.value);
}
