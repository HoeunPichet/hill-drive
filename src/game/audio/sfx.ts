export interface AudioEngine {
  unlock: () => Promise<void>;
  setVolume: (master: number, mute: boolean, music?: number, effects?: number) => void;
  engine: (speed: number, throttle: number, playing: boolean, slip?: number, brake?: number) => void;
  pickup: (kind: 'coin' | 'fuel') => void;
  land: (impact: number) => void;
  ui: () => void;
  setPlaying: (playing: boolean) => void;
  dispose: () => void;
}

export function createAudioEngine(): AudioEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let musicBus: GainNode | null = null;
  let effectsBus: GainNode | null = null;
  let engineOsc: OscillatorNode | null = null;
  let engineGain: GainNode | null = null;
  let slipOsc: OscillatorNode | null = null;
  let slipGain: GainNode | null = null;
  let brakeOsc: OscillatorNode | null = null;
  let brakeGain: GainNode | null = null;
  let musicOsc: OscillatorNode | null = null;
  let musicGain: GainNode | null = null;
  let volume = 0.7;
  let musicVolume = 0.45;
  let effectsVolume = 0.8;
  let mute = false;
  let playing = false;

  const applyGains = () => {
    if (!master || !musicBus || !effectsBus) return;
    master.gain.value = mute ? 0 : volume;
    musicBus.gain.value = musicVolume;
    effectsBus.gain.value = effectsVolume;
  };

  const ensure = () => {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    master = ctx.createGain();
    musicBus = ctx.createGain();
    effectsBus = ctx.createGain();
    master.connect(ctx.destination);
    musicBus.connect(master);
    effectsBus.connect(master);

    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 70;
    engineGain.gain.value = 0;
    engineOsc.connect(engineGain);
    engineGain.connect(effectsBus);
    engineOsc.start();

    slipOsc = ctx.createOscillator();
    slipGain = ctx.createGain();
    slipOsc.type = 'triangle';
    slipOsc.frequency.value = 180;
    slipGain.gain.value = 0;
    slipOsc.connect(slipGain);
    slipGain.connect(effectsBus);
    slipOsc.start();

    brakeOsc = ctx.createOscillator();
    brakeGain = ctx.createGain();
    brakeOsc.type = 'sawtooth';
    brakeOsc.frequency.value = 240;
    brakeGain.gain.value = 0;
    brakeOsc.connect(brakeGain);
    brakeGain.connect(effectsBus);
    brakeOsc.start();

    musicOsc = ctx.createOscillator();
    musicGain = ctx.createGain();
    musicOsc.type = 'sine';
    musicOsc.frequency.value = 110;
    musicGain.gain.value = 0;
    musicOsc.connect(musicGain);
    musicGain.connect(musicBus);
    musicOsc.start();

    applyGains();
    return ctx;
  };

  const beep = (freq: number, duration: number, type: OscillatorType, gainValue: number) => {
    const audio = ensure();
    if (!audio || !effectsBus) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainValue;
    osc.connect(gain);
    gain.connect(effectsBus);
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
    setVolume(nextVolume, nextMute, nextMusic = musicVolume, nextEffects = effectsVolume) {
      volume = nextVolume;
      mute = nextMute;
      musicVolume = nextMusic;
      effectsVolume = nextEffects;
      applyGains();
    },
    engine(speed, throttle, isPlaying, slip = 0, brake = 0) {
      const audio = ensure();
      if (!audio || !engineOsc || !engineGain || !slipGain || !musicGain || !brakeGain || !brakeOsc) return;
      playing = isPlaying;
      const rpm = 64 + Math.min(96, Math.abs(speed) * 4.4) + throttle * 30;
      engineOsc.frequency.setTargetAtTime(rpm, audio.currentTime, 0.05);
      const target = isPlaying ? 0.016 + throttle * 0.028 + Math.min(0.02, Math.abs(speed) * 0.001) : 0;
      engineGain.gain.setTargetAtTime(target, audio.currentTime, 0.08);
      slipGain.gain.setTargetAtTime(isPlaying ? Math.min(0.03, slip * 0.004) : 0, audio.currentTime, 0.1);
      const braking = isPlaying && brake > 0.2 && Math.abs(speed) > 2.4;
      brakeOsc.frequency.setTargetAtTime(180 + Math.min(90, Math.abs(speed) * 6), audio.currentTime, 0.08);
      brakeGain.gain.setTargetAtTime(braking ? Math.min(0.028, 0.01 + brake * 0.016) : 0, audio.currentTime, 0.06);
      musicGain.gain.setTargetAtTime(isPlaying ? 0.02 : 0.012, audio.currentTime, 0.2);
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
    setPlaying(next) {
      playing = next;
      if (!playing) {
        this.engine(0, 0, false, 0);
      }
    },
    dispose() {
      try {
        engineOsc?.stop();
        slipOsc?.stop();
        brakeOsc?.stop();
        musicOsc?.stop();
      } catch {
        /* already stopped */
      }
      engineOsc?.disconnect();
      engineGain?.disconnect();
      slipOsc?.disconnect();
      slipGain?.disconnect();
      brakeOsc?.disconnect();
      brakeGain?.disconnect();
      musicOsc?.disconnect();
      musicGain?.disconnect();
      musicBus?.disconnect();
      effectsBus?.disconnect();
      master?.disconnect();
      void ctx?.close();
      ctx = null;
      master = null;
      engineOsc = null;
      engineGain = null;
    },
  };
}
