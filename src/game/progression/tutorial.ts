export type TutorialStepId = 'gas' | 'steer' | 'brake' | 'balance' | 'fuel' | 'land' | 'done';

export interface TutorialState {
  step: TutorialStepId;
  sawBrake: boolean;
  sawAir: boolean;
}

export function createTutorialState(): TutorialState {
  return { step: 'gas', sawBrake: false, sawAir: false };
}

export function tutorialPrompt(step: TutorialStepId): string {
  if (step === 'gas') return 'Hold Gas to climb. You can skip this lesson at any time.';
  if (step === 'steer') return 'Steer left and right. The road bends, and boulders have room beside them.';
  if (step === 'brake') return 'Tap Brake to slow down before the next crest.';
  if (step === 'balance') return 'Ease off on steep climbs so the nose stays down.';
  if (step === 'fuel') return 'Watch the fuel gauge and collect red cans.';
  if (step === 'land') return 'Leave the lip smoothly and land with the vehicle upright.';
  return '';
}

export function advanceTutorial(
  state: TutorialState,
  input: {
    distance: number;
    speed: number;
    throttle: number;
    brake: number;
    pitch: number;
    grounded: boolean;
    fuelRatio: number;
    coinsOrFuelPicked: boolean;
    /** Missing in Classic Hill Climb, which has no wheel. */
    steer?: number;
  },
): TutorialState {
  const next = { ...state };
  if (input.brake > 0.2) next.sawBrake = true;
  if (!input.grounded) next.sawAir = true;

  if (next.step === 'gas' && input.distance >= 10 && input.throttle > 0.4) next.step = input.steer == null ? 'brake' : 'steer';
  else if (next.step === 'steer' && (Math.abs(input.steer ?? 1) > 0.5 || input.distance >= 60)) next.step = 'brake';
  else if (next.step === 'brake' && next.sawBrake && input.speed < 14) next.step = 'balance';
  else if (next.step === 'balance' && input.distance >= 36 && Math.abs(input.pitch) < 0.7) next.step = 'fuel';
  else if (next.step === 'fuel' && (input.fuelRatio < 0.82 || input.coinsOrFuelPicked || input.distance >= 70)) next.step = 'land';
  else if (next.step === 'land' && next.sawAir && input.grounded && input.distance >= 48) next.step = 'done';
  return next;
}
