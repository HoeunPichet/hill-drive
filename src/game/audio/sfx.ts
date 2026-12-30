export interface AudioEngine {
  unlock: () => Promise<void>;
  setVolume: (volume: number, mute: boolean) => void;
  engine: (speed: number, throttle: number, playing: boolean) => void;
  pickup: (kind: 'coin' | 'fuel') => void;
  land: (impact: number) => void;
  ui: () => void;
  dispose: () => void;
}

export function createAudioEngine(): AudioEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let engineOsc: OscillatorNode | null = null;
  let engineGain: GainNode | null = null;
  let volume = 0.7;
  let mute = false;

  const ensure = () => {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = mute ? 0 : volume;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 70;
    engineGain.gain.value = 0;
    engineOsc.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    return ctx;
  };

  const beep = (freq: number, duration: number, type: OscillatorType, gainValue: number) => {
    const audio = ensure();
    if (!audio || !master) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainValue;
    osc.connect(gain);
    gain.connect(master);
    const now = audio.currentTime;
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  };

  return {
    async unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') await audio.resume();
    },
    setVolume(nextVolume, nextMute) {
      volume = nextVolume;
      mute = nextMute;
      if (master) master.gain.value = mute ? 0 : volume;
    },
    engine(speed, throttle, playing) {
      const audio = ensure();
      if (!audio || !engineOsc || !engineGain) return;
      const rpm = 68 + Math.min(90, Math.abs(speed) * 4.2) + throttle * 28;
      engineOsc.frequency.setTargetAtTime(rpm, audio.currentTime, 0.05);
      const target = playing ? 0.018 + throttle * 0.03 + Math.min(0.02, Math.abs(speed) * 0.001) : 0;
      engineGain.gain.setTargetAtTime(target, audio.currentTime, 0.08);
    },
    pickup(kind) {
      if (kind === 'coin') beep(880, 0.09, 'triangle', 0.05);
      else beep(420, 0.14, 'square', 0.04);
    },
    land(impact) {
      beep(90 + impact * 20, 0.12, 'sine', Math.min(0.08, 0.02 + impact * 0.01));
    },
    ui() {
      beep(520, 0.06, 'triangle', 0.035);
    },
    dispose() {
      try {
        engineOsc?.stop();
      } catch {
        /* already stopped */
      }
      engineOsc?.disconnect();
      engineGain?.disconnect();
      master?.disconnect();
      void ctx?.close();
      ctx = null;
      master = null;
      engineOsc = null;
      engineGain = null;
    },
  };
}
