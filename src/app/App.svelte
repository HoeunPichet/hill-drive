<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { Game } from '../game/core/Game';
  import type { GaragePreview } from '../game/rendering/garagePreview';
  import {
    CONTROL_LAYOUTS,
    GAME_TITLE,
    PAINTS,
    TUNING_PRESETS,
    UPGRADE_MAX_LEVEL,
    VEHICLES,
    VEHICLE_PERSONALITY,
    WHEEL_STYLES,
    applyUpgrades,
    upgradeCost,
    ROTATION_REWARD,
    WEEKLY_REWARD,
    wantsPerfOverlay,
    wantsDebugOverlay,
  } from '../shared/config';
  import type {
    BiomeId,
    ControlLayout,
    HudSnapshot,
    ModeId,
    PaintId,
    PerfSnapshot,
    DebugSnapshot,
    QualityPreset,
    RaceConfig,
    RaceDifficulty,
    RunResult,
    SaveData,
    ScreenId,
    TuningPreset,
    UpgradeId,
    VehicleId,
    WheelStyleId,
  } from '../shared/types';
  import {
    buyPaint,
    buyUpgrade,
    buyWheels,
    canBuyPaint,
    canBuyUpgrade,
    canBuyWheels,
    canUnlockVehicle,
    sanitizeFreePlay,
    selectBiome,
    selectChallenge,
    selectMode,
    selectRotation,
    selectWeekly,
    selectTuning,
    selectVehicle,
    settleRun,
    unlockVehicle,
  } from '../game/gameplay/economy';
  import { ACHIEVEMENTS } from '../game/progression/achievements';
  import { CAREER_CHALLENGES, challengeUnlocked, nextChallenge } from '../game/progression/career';
  import { makeCustomChallenge, upsertCustomChallenge } from '../game/progression/custom';
  import { localDateKey, localWeekKey, rotationHistory, weeklyChallenge } from '../game/progression/rotation';
  import { MODES } from '../game/modes/modes';
  import {
    RACE_DISTANCE_PRESETS,
    RACE_DIFFICULTIES,
    RACE_DIFFICULTY_COPY,
    RACE_MAX_DISTANCE,
    RACE_MIN_DISTANCE,
    validateRaceDistance,
  } from '../game/race/config';
  import { formatRaceStanding, formatRaceTime } from '../game/race/progress';
  import { BIOMES, GENERATOR_VERSION, recordKey } from '../game/terrain/biomes';
  import { createSaveStore, type SaveStore } from '../storage/save';
  import { defaultSave } from '../storage/schema';
  import Icon from './Icon.svelte';
  import { BIOME_ICONS, MODE_ICONS, UPGRADE_ICONS, VEHICLE_ICONS, iconFor } from './icons';
  import UiButton from './ui/UiButton.svelte';
  import Meter from './ui/Meter.svelte';
  import Dialog from './ui/Dialog.svelte';

  let screen = $state<ScreenId>('boot');
  let save = $state<SaveData>(defaultSave());
  let store: SaveStore | null = null;
  let persistWarning = $state<string | null>(null);
  let errorMessage = $state<string | null>(null);
  let hud = $state<HudSnapshot>({
    speedKph: 0,
    fuel: 100,
    fuelCapacity: 100,
    distance: 0,
    coins: 0,
    currency: 0,
    airtime: 0,
    flips: 0,
    fps: 0,
    bestDistance: 0,
    elapsed: 0,
    stuntLabel: '',
    stuntChains: 0,
    ghostVisible: false,
    mode: 'adventure',
    biome: 'countryside',
    surface: 'grass',
    weather: 'Clear',
    weatherEffect: '',
    flow: 0,
    flowLabel: '',
    personality: '',
    objective: '',
    hint: '',
    quality: 'medium',
    racePlace: 0,
    raceField: 0,
    raceRemaining: 0,
    raceCountdown: '',
    raceRevival: 0,
    racePhase: '',
    raceRacers: [],
  });
  let debug = $state<DebugSnapshot | null>(null);
  let perf = $state<PerfSnapshot | null>(null);
  let result = $state<RunResult | null>(null);
  let canvas: HTMLCanvasElement | undefined = $state();
  let garageCanvas: HTMLCanvasElement | undefined = $state();
  let menuCanvas: HTMLCanvasElement | undefined = $state();
  let canvasEpoch = $state(0);
  let game: Game | null = null;
  let engineLive = $state(false);
  let preview: GaragePreview | null = null;
  let throttleHeld = $state(false);
  let brakeHeld = $state(false);
  let confirmReset = $state(false);
  let confirmRestart = $state(false);
  let pendingUpgrade = $state<UpgradeId | null>(null);
  let pendingUnlock = $state<VehicleId | null>(null);
  let settingsReturn = $state<ScreenId>('menu');
  let portrait = $state(false);
  let rotateHintDismissed = $state(false);
  let previewVehicle = $state<VehicleId>('ridge-runner');
  let persistQueue: Promise<void> = Promise.resolve();
  let recordBiome = $state<BiomeId | 'all'>('all');
  let recordMode = $state<ModeId | 'all'>('all');
  let customBiome = $state<BiomeId>('countryside');
  let customMode = $state<ModeId>('challenge');
  let customSeed = $state(42);
  let customError = $state<string | null>(null);
  const showPerf = wantsPerfOverlay();
  const showDebug = wantsDebugOverlay();
  let raceDistanceInput = $state('1000');
  let raceDistanceError = $state<string | null>(null);
  let raceDifficulty = $state<RaceDifficulty>('medium');
  let raceOpponents = $state(3);
  let raceBiome = $state<BiomeId>('countryside');
  let raceVehicle = $state<VehicleId>('ridge-runner');

  const upgrades: { id: UpgradeId; label: string; blurb: string }[] = [
    { id: 'engine', label: 'Engine', blurb: 'Stronger pull on climbs' },
    { id: 'grip', label: 'Tires', blurb: 'More traction on loose ground' },
    { id: 'suspension', label: 'Suspension', blurb: 'Softer landings' },
    { id: 'brakes', label: 'Brakes', blurb: 'Shorter stops before reverse' },
    { id: 'fuel', label: 'Fuel tank', blurb: 'Longer runs' },
  ];

  const fuelRatio = $derived(hud.fuel / Math.max(1, hud.fuelCapacity));
  const fuelLow = $derived(fuelRatio <= 0.22);

  function updatePortrait() {
    portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
  }

  function biomeSwatch(id: BiomeId): string {
    const [r, g, b] = BIOMES[id].grass;
    return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`;
  }

  function releasePedals() {
    throttleHeld = false;
    brakeHeld = false;
    game?.setTouch(false, false);
  }

  async function persist(next: SaveData) {
    save = next;
    if (!store) return;
    const current = store;
    persistQueue = persistQueue.then(async () => {
      try {
        await current.save(next);
      } catch {
        persistWarning = 'Could not write the local save. Progress may not survive a reload.';
      }
    });
    await persistQueue;
  }

  async function boot() {
    store = await createSaveStore();
    persistWarning = store.warning;
    save = sanitizeFreePlay(await store.load());
    previewVehicle = save.selectedVehicle;
    raceDifficulty = save.raceConfig.difficulty;
    raceDistanceInput = String(save.raceConfig.distance);
    raceOpponents = save.raceConfig.opponents;
    raceBiome = save.unlockedBiomes.includes(save.raceConfig.biome) ? save.raceConfig.biome : save.selectedBiome;
    raceVehicle = save.unlockedVehicles.includes(save.raceConfig.vehicleId) ? save.raceConfig.vehicleId : save.selectedVehicle;
    screen = 'menu';
    void persist(save);
    void import('../game/rendering/garagePreview');
  }

  async function ensureGame() {
    if (game || !canvas) return;
    screen = 'loading';
    errorMessage = null;
    try {
      const module = await import('../game/core/Game');
      game = new module.Game({
        canvas,
        save,
        showPerf,
        showDebug,
        events: {
          onHud: (next) => {
            hud = next;
          },
          onRunEnd: (runResult) => {
            void handleRunEnd(runResult);
          },
          onPauseRequest: () => {
            if (screen === 'playing') pauseGame();
            else if (screen === 'paused') resumeGame();
          },
          onRestartRequest: () => {
            if (screen === 'playing') pauseGame();
            if (screen === 'paused') confirmRestart = true;
          },
          onPerf: (next) => {
            perf = next;
          },
          onDebug: (next) => {
            debug = next;
          },
        },
      });
      await game.init();
      await game.unlockAudio();
      engineLive = true;
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Failed to start the game engine.';
      screen = 'error';
      disposeGame();
    }
  }

  function disposeGame() {
    game?.dispose();
    game = null;
    engineLive = false;
    canvas = undefined;
    canvasEpoch += 1;
    releasePedals();
  }

  function leaveGameplay(next: ScreenId) {
    disposeGame();
    result = null;
    confirmRestart = false;
    if (next === 'menu') void returnToMenu();
    else screen = next;
  }

  async function returnToMenu() {
    await persist(sanitizeFreePlay(save));
    screen = 'menu';
  }

  async function startRun() {
    stopPreview();
    confirmRestart = false;
    await tick();
    await ensureGame();
    if (!game) return;
    game.unsuspend();
    game.clearRaceMode();
    game.applySave(save);
    game.restart();
    screen = 'playing';
  }

  function currentRaceConfig(): RaceConfig | null {
    const checked = validateRaceDistance(raceDistanceInput);
    if (!checked.ok) {
      raceDistanceError = checked.error;
      return null;
    }
    raceDistanceError = null;
    return {
      difficulty: raceDifficulty,
      distance: checked.distance,
      opponents: raceOpponents,
      biome: raceBiome,
      vehicleId: raceVehicle,
    };
  }

  async function startRace() {
    const config = currentRaceConfig();
    if (!config) return;
    stopPreview();
    confirmRestart = false;
    const nextVehicle = save.unlockedVehicles.includes(config.vehicleId) ? config.vehicleId : save.selectedVehicle;
    const nextBiome = save.unlockedBiomes.includes(config.biome) ? config.biome : save.selectedBiome;
    await persist({
      ...sanitizeFreePlay(save),
      selectedVehicle: nextVehicle,
      selectedBiome: nextBiome,
      raceConfig: { ...config, vehicleId: nextVehicle, biome: nextBiome },
    });
    await tick();
    await ensureGame();
    if (!game) return;
    game.unsuspend();
    game.applySave(save);
    game.beginRace(save.raceConfig);
    screen = 'playing';
  }

  function openRaceSetup() {
    raceDifficulty = save.raceConfig.difficulty;
    raceDistanceInput = String(save.raceConfig.distance);
    raceOpponents = save.raceConfig.opponents;
    raceBiome = save.unlockedBiomes.includes(save.raceConfig.biome) ? save.raceConfig.biome : save.selectedBiome;
    raceVehicle = save.unlockedVehicles.includes(save.raceConfig.vehicleId) ? save.raceConfig.vehicleId : save.selectedVehicle;
    raceDistanceError = null;
    screen = 'race';
  }

  async function startFreeRun() {
    const mode = save.selectedMode === 'practice' ? 'adventure' : save.selectedMode;
    await persist(sanitizeFreePlay({ ...save, selectedMode: mode }));
    await startRun();
  }

  async function startPractice() {
    await persist({ ...sanitizeFreePlay(save), selectedMode: 'practice' });
    await startRun();
  }

  async function startCareer(id: string) {
    await persist(selectChallenge(save, id));
    await startRun();
  }

  async function startRotation(dateKey: string) {
    await persist(selectRotation(save, dateKey));
    await startRun();
  }

  async function startWeekly(weekKey: string) {
    await persist(selectWeekly(save, weekKey));
    await startRun();
  }

  async function saveAndDriveCustom() {
    customError = null;
    if (!save.unlockedBiomes.includes(customBiome) && customBiome !== 'countryside') {
      customError = 'Unlock that biome before creating a local challenge.';
      return;
    }
    const made = makeCustomChallenge(customBiome, customMode, customSeed);
    if (!made) {
      customError = 'That seed failed terrain validation. Try another seed.';
      return;
    }
    await persist({
      ...save,
      customChallenges: upsertCustomChallenge(save.customChallenges, made),
      selectedCustomId: made.id,
      selectedChallenge: null,
      selectedRotationDate: null,
      selectedWeeklyKey: null,
      selectedBiome: made.biome,
      selectedMode: made.mode,
    });
    await startRun();
  }

  function vehicleStats(id: VehicleId): string {
    const tuned = applyUpgrades(VEHICLES[id], save.upgrades, save.tuningPreset);
    return `${VEHICLE_PERSONALITY[id]} · Speed ${tuned.maxSpeed.toFixed(1)} · Torque ${tuned.engineForce.toFixed(0)} · Grip ${tuned.frictionSlip.toFixed(1)}`;
  }

  function upgradePreview(id: UpgradeId): string {
    const vehicle = VEHICLES[save.selectedVehicle];
    const current = applyUpgrades(vehicle, save.upgrades, save.tuningPreset);
    if (save.upgrades[id] >= UPGRADE_MAX_LEVEL) return 'Already at the maximum level.';
    const next = applyUpgrades(vehicle, { ...save.upgrades, [id]: save.upgrades[id] + 1 }, save.tuningPreset);
    if (id === 'engine') return `Torque ${current.engineForce.toFixed(0)} → ${next.engineForce.toFixed(0)}`;
    if (id === 'grip') return `Grip ${current.frictionSlip.toFixed(1)} → ${next.frictionSlip.toFixed(1)}`;
    if (id === 'suspension') return `Suspension ${current.suspensionStiffness.toFixed(0)} → ${next.suspensionStiffness.toFixed(0)}`;
    if (id === 'brakes') return `Brakes ${current.brakeForce.toFixed(0)} → ${next.brakeForce.toFixed(0)}`;
    return `Fuel ${current.fuelCapacity.toFixed(0)} → ${next.fuelCapacity.toFixed(0)}`;
  }

  async function skipTutorial() {
    game?.skipTutorial();
    await persist(game?.currentSave() ?? { ...save, settings: { ...save.settings, tutorialSeen: true, tutorialSkipped: true } });
  }

  function pauseGame() {
    game?.pause();
    releasePedals();
    if (game) void persist(game.currentSave());
    screen = 'paused';
  }

  function medalTargets(challenge: (typeof CAREER_CHALLENGES)[number]): string {
    if (challenge.objective === 'time' || challenge.objective === 'finish') {
      return `Gold ${challenge.gold}s · Silver ${challenge.silver}s · Bronze ${challenge.bronze}s`;
    }
    if (challenge.objective === 'landings') {
      return `Gold ${challenge.gold} · Silver ${challenge.silver} · Bronze ${challenge.bronze} landings`;
    }
    if (challenge.objective === 'fuel') {
      return `Gold ${challenge.gold} · Silver ${challenge.silver} · Bronze ${challenge.bronze} fuel`;
    }
    return `Gold ${challenge.gold} m · Silver ${challenge.silver} m · Bronze ${challenge.bronze} m`;
  }

  function resumeGame() {
    confirmRestart = false;
    game?.resume();
    screen = 'playing';
  }

  function restartRun() {
    confirmRestart = false;
    if (hud.mode === 'race') {
      game?.applySave(save);
      game?.beginRace(save.raceConfig);
    } else {
      game?.clearRaceMode();
      game?.applySave(save);
      game?.restart();
    }
    screen = 'playing';
  }

  async function handleRunEnd(runResult: RunResult) {
    result = runResult;
    const live = game?.currentSave() ?? save;
    const next =
      live.lastSettledRunId === runResult.runId || runResult.mode === 'race'
        ? live
        : settleRun(live, runResult.runId, runResult.practice ? 0 : runResult.totalAward - runResult.careerBonus - runResult.rotationBonus - runResult.weeklyBonus, runResult.distance, {
            biome: runResult.biome,
            mode: runResult.mode,
            elapsed: runResult.elapsed,
            medal: runResult.medal,
            vehicleId: live.selectedVehicle,
            cleanLandings: runResult.cleanLandings,
            flips: runResult.flips,
            finished: runResult.reason === 'finish',
            fuelLeft: runResult.fuelLeft,
            challengeId: runResult.challengeId,
            practice: runResult.practice,
            rotationDate: live.selectedRotationDate,
            weeklyKey: live.selectedWeeklyKey,
            stuntChains: runResult.stuntChains,
          });
    await persist(next);
    screen = 'results';
  }

  async function purchase(id: UpgradeId) {
    const next = buyUpgrade(save, id);
    pendingUpgrade = null;
    if (next !== save) await persist(next);
  }

  async function unlock(id: VehicleId) {
    const next = unlockVehicle(save, id);
    pendingUnlock = null;
    if (next !== save) {
      previewVehicle = id;
      await persist(next);
    }
  }

  async function chooseVehicle(id: VehicleId) {
    const next = selectVehicle(save, id);
    previewVehicle = id;
    if (next !== save) await persist(next);
    preview?.show(id, save.cosmetics.paint, save.cosmetics.wheels);
  }

  async function choosePaint(id: PaintId) {
    const next = buyPaint(save, id);
    if (next !== save) await persist(next);
    preview?.show(previewVehicle, save.cosmetics.paint, save.cosmetics.wheels);
  }

  async function chooseWheels(id: WheelStyleId) {
    const next = buyWheels(save, id);
    if (next !== save) await persist(next);
    preview?.show(previewVehicle, save.cosmetics.paint, save.cosmetics.wheels);
  }

  async function chooseTuning(id: TuningPreset) {
    await persist(selectTuning(save, id));
    preview?.show(previewVehicle, save.cosmetics.paint, save.cosmetics.wheels);
  }

  async function chooseMap(biome: BiomeId, mode: ModeId) {
    let next = selectBiome(save, biome);
    next = selectMode(next, mode);
    next = { ...next, selectedRotationDate: null, selectedChallenge: null };
    await persist(next);
  }

  async function updateSettings(partial: Partial<SaveData['settings']>) {
    const next = { ...save, settings: { ...save.settings, ...partial } };
    await persist(next);
    game?.applySave(next);
  }

  async function resetProgress() {
    const fresh = defaultSave();
    fresh.settings = save.settings;
    await persist(fresh);
    confirmReset = false;
    previewVehicle = fresh.selectedVehicle;
    game?.applySave(fresh);
  }

  function setPedal(kind: 'gas' | 'brake', held: boolean) {
    if (kind === 'gas') throttleHeld = held;
    else brakeHeld = held;
    game?.setTouch(throttleHeld, brakeHeld);
  }

  async function startPreview(target: HTMLCanvasElement, expected: ScreenId) {
    const module = await import('../game/rendering/garagePreview');
    if (screen !== expected) return;
    preview = new module.GaragePreview();
    preview.mount(target);
    preview.setReducedMotion(save.settings.reducedMotion);
    preview.show(expected === 'menu' ? save.selectedVehicle : expected === 'race' ? raceVehicle : previewVehicle, save.cosmetics.paint, save.cosmetics.wheels);
    preview.start();
  }

  function stopPreview() {
    preview?.dispose();
    preview = null;
  }

  function recordRows() {
    return Object.entries(save.records)
      .map(([key, value]) => {
        const [biome, mode, gen, vehicle] = key.split(':');
        return { key, biome, mode, gen, vehicle, ...value };
      })
      .filter((row) => (recordBiome === 'all' || row.biome === recordBiome) && (recordMode === 'all' || row.mode === recordMode))
      .sort((a, b) => Number(b.gen === `g${GENERATOR_VERSION}`) - Number(a.gen === `g${GENERATOR_VERSION}`));
  }

  function openSettings(from: ScreenId) {
    settingsReturn = from;
    screen = 'settings';
  }

  $effect(() => {
    if (screen === 'garage' && garageCanvas) {
      void startPreview(garageCanvas, 'garage');
      return () => stopPreview();
    }
    if ((screen === 'menu' || screen === 'race') && menuCanvas) {
      void startPreview(menuCanvas, screen);
      return () => stopPreview();
    }
    return undefined;
  });

  onMount(() => {
    updatePortrait();
    const onBlur = () => releasePedals();
    const onVisibility = () => {
      if (document.hidden) releasePedals();
    };
    window.addEventListener('resize', updatePortrait);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    void boot();
    return () => {
      window.removeEventListener('resize', updatePortrait);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      stopPreview();
      disposeGame();
    };
  });
</script>

<div class="relative h-full w-full bg-ridge text-sand">
  {#key canvasEpoch}
    <canvas
      bind:this={canvas}
      class={[
        'absolute inset-0 h-full w-full',
        screen === 'menu' || screen === 'boot' || screen === 'garage' || screen === 'settings' || screen === 'maps' || screen === 'career' || screen === 'records' || screen === 'race' ? 'opacity-0' : '',
      ]}
      data-testid="game-canvas"
      data-engine-live={engineLive ? 'true' : 'false'}
    ></canvas>
  {/key}

  {#if screen === 'boot' || screen === 'loading'}
    <div class="absolute inset-0 z-20 flex items-center justify-center bg-ridge" data-testid="loading-screen">
      <div class="text-center">
        <p class="sr-kicker">{GAME_TITLE}</p>
        <p class="mt-3 text-lg tracking-wide">{screen === 'boot' ? 'Loading save…' : 'Preparing the ridge…'}</p>
      </div>
    </div>
  {/if}

  {#if persistWarning && screen !== 'playing'}
    <p class="absolute top-3 left-1/2 z-30 w-[min(92vw,36rem)] -translate-x-1/2 border border-danger bg-danger px-3 py-2 text-center text-sm text-white" role="status">
      {persistWarning}
    </p>
  {/if}

  {#if screen === 'menu'}
    <main class="sr-screen" data-testid="main-menu">
      <div class="sr-shell sr-menu">
        <section>
          <p class="sr-kicker">{BIOMES[save.selectedBiome].name} · {MODES[save.selectedMode].name}</p>
          <h1 class="sr-title mt-2">{GAME_TITLE}</h1>
          <p class="sr-muted mt-3 max-w-md">Climb the ridge, manage fuel, and race local rivals on the same machine.</p>
          <canvas bind:this={menuCanvas} class="sr-preview mt-4" data-testid="menu-preview" aria-label="Selected vehicle preview"></canvas>
          <p class="mt-3 text-sm">{VEHICLES[save.selectedVehicle].name} · Best {save.bestDistance.toFixed(0)} m</p>
          {#if save.raceStats.races > 0}
            <p class="sr-muted mt-1 text-sm">Bot Race · {save.raceStats.wins} win{save.raceStats.wins === 1 ? '' : 's'} · {save.raceStats.races} race{save.raceStats.races === 1 ? '' : 's'}</p>
          {/if}
        </section>
        <section class="flex flex-col gap-3">
          <UiButton variant="primary" block testid="start-run" onclick={() => void startFreeRun()}>
            <Icon name="play" /> Play
          </UiButton>
          <UiButton variant="primary" block testid="open-race" onclick={openRaceSetup}>
            <Icon name="race" /> Bot Race
          </UiButton>
          <UiButton block testid="start-practice" onclick={() => void startPractice()}>
            <Icon name="practice" /> Practice course
          </UiButton>
          <div class="sr-nav">
            <UiButton testid="open-career" onclick={() => (screen = 'career')}><Icon name="career" /> Career</UiButton>
            <UiButton testid="open-maps" onclick={() => (screen = 'maps')}><Icon name="maps" /> Maps</UiButton>
            <UiButton testid="open-garage" onclick={() => (screen = 'garage')}><Icon name="garage" /> Garage</UiButton>
            <UiButton testid="open-records" onclick={() => (screen = 'records')}><Icon name="records" /> Records</UiButton>
            <div class="col-span-2">
              <UiButton block testid="open-settings" onclick={() => openSettings('menu')}><Icon name="settings" /> Settings</UiButton>
            </div>
          </div>
          {#if nextChallenge(save)}
            <p class="text-sm">Next career: {nextChallenge(save)?.name}</p>
          {/if}
          <p class="sr-muted text-sm">Daily: {rotationHistory()[0]?.challenge.name} · Weekly: {weeklyChallenge(localWeekKey()).name}</p>
          <p class="flex items-center gap-2 text-sm"><Icon name="coin" /> <span data-testid="menu-currency">{save.currency}</span></p>
        </section>
      </div>
    </main>
  {/if}

  {#if screen === 'race'}
    <main class="sr-screen" data-testid="race-setup">
      <div class="sr-shell sr-race-setup">
        <section>
          <p class="sr-kicker">Offline rivals</p>
          <h2 class="sr-heading mt-2 flex items-center gap-2"><Icon name="race" size={28} /> Bot Race</h2>
          <p class="sr-muted mt-2">Matched class: every racer uses your selected vehicle and upgrades. Automatic revival is always on.</p>
          <canvas bind:this={menuCanvas} class="sr-preview mt-4" data-testid="race-preview" aria-label="Race vehicle preview"></canvas>
          <p class="mt-3 text-sm">{VEHICLES[raceVehicle].name} · {BIOMES[raceBiome].name}</p>
        </section>
        <section class="flex flex-col gap-4">
          <label class="flex flex-col gap-2 text-sm">
            Distance (meters)
            <input
              class="sr-input"
              data-testid="race-distance"
              inputmode="numeric"
              bind:value={raceDistanceInput}
              oninput={() => {
                const checked = validateRaceDistance(raceDistanceInput);
                raceDistanceError = checked.ok ? null : checked.error;
              }}
            />
          </label>
          <div class="flex flex-wrap gap-2">
            {#each RACE_DISTANCE_PRESETS as preset}
              <button
                class={['sr-btn', Number(raceDistanceInput) === preset ? 'sr-btn-primary' : '']}
                data-testid={`race-preset-${preset}`}
                onclick={() => { raceDistanceInput = String(preset); raceDistanceError = null; }}
              >
                {preset.toLocaleString()} m
              </button>
            {/each}
          </div>
          {#if raceDistanceError}
            <p class="text-sm text-amber" data-testid="race-distance-error">{raceDistanceError}</p>
          {:else}
            <p class="sr-muted text-sm">Minimum {RACE_MIN_DISTANCE.toLocaleString()} m · Maximum {RACE_MAX_DISTANCE.toLocaleString()} m</p>
          {/if}
          <fieldset>
            <legend class="sr-kicker">Difficulty</legend>
            <div class="sr-opponent-picks mt-2">
              {#each RACE_DIFFICULTIES as difficulty}
                <button
                  class={['sr-choice', raceDifficulty === difficulty ? 'is-selected' : '']}
                  data-testid={`race-difficulty-${difficulty}`}
                  onclick={() => (raceDifficulty = difficulty)}
                >
                  <strong>{RACE_DIFFICULTY_COPY[difficulty].name}</strong>
                </button>
              {/each}
            </div>
            <p class="sr-muted mt-2 text-sm">{RACE_DIFFICULTY_COPY[raceDifficulty].blurb}</p>
          </fieldset>
          <fieldset>
            <legend class="sr-kicker">Opponents</legend>
            <div class="sr-opponent-picks mt-2" data-testid="race-opponents">
              {#each [1, 2, 3] as count}
                <button
                  class={['sr-choice', raceOpponents === count ? 'is-selected' : '']}
                  data-testid={`race-opponents-${count}`}
                  onclick={() => (raceOpponents = count)}
                >
                  <strong>{count}</strong>
                  <span>{count === 1 ? 'bot' : 'bots'}</span>
                </button>
              {/each}
            </div>
            <p class="sr-muted mt-2 text-sm">Revival 3 s · race clock keeps running</p>
          </fieldset>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="flex flex-col gap-2 text-sm">
              Environment
              <select class="sr-select" bind:value={raceBiome} data-testid="race-biome">
                {#each Object.values(BIOMES) as biome}
                  <option value={biome.id} disabled={!save.unlockedBiomes.includes(biome.id)}>{biome.name}</option>
                {/each}
              </select>
            </label>
            <label class="flex flex-col gap-2 text-sm">
              Vehicle
              <select class="sr-select" bind:value={raceVehicle} data-testid="race-vehicle">
                {#each save.unlockedVehicles as id}
                  <option value={id}>{VEHICLES[id].name}</option>
                {/each}
              </select>
            </label>
          </div>
          <p class="text-sm">Automatic revival: always enabled for every racer.</p>
          <div class="sr-maps-spacer" aria-hidden="true"></div>
          <div class="sr-sticky-actions">
            <UiButton variant="primary" block testid="start-race" disabled={Boolean(raceDistanceError)} onclick={() => void startRace()}>
              Start Race
            </UiButton>
            <UiButton block onclick={() => void returnToMenu()}>Back</UiButton>
          </div>
        </section>
      </div>
    </main>
  {/if}

  {#if screen === 'career'}
    <main class="sr-screen" data-testid="career-screen">
      <div class="sr-shell">
        <h2 class="sr-heading flex items-center gap-2"><Icon name="career" size={28} /> Career</h2>
        <p class="sr-muted text-sm">Twelve seeded challenges. Free play stays on Maps. Bot Race is launched from the main menu.</p>
        {#if nextChallenge(save)}
          <section data-testid="career-next">
            <p class="sr-kicker">Next recommended</p>
            <p class="mt-1 text-xl">{nextChallenge(save)?.name}</p>
            <p class="sr-muted">{nextChallenge(save)?.blurb}</p>
            <p class="mt-1 text-sm">Reward {nextChallenge(save)?.reward} · Best {save.career.medals[nextChallenge(save)?.id ?? ''] ?? 'none'}</p>
            <div class="mt-3">
              <UiButton variant="primary" testid="career-next-start" onclick={() => void startCareer(nextChallenge(save)!.id)}>
                Start {nextChallenge(save)?.name}
              </UiButton>
            </div>
          </section>
        {/if}
        <section data-testid="weekly-panel">
          <h3 class="flex items-center gap-2 text-xl"><Icon name="weekly" /> Weekly challenge</h3>
          <p class="sr-muted mt-1 text-sm">Local ISO week {localWeekKey()} picks one seeded course. Completing it awards {WEEKLY_REWARD} coins once for that week. Replay does not pay again.</p>
          <div class="sr-row">
            <p>{weeklyChallenge(localWeekKey()).name}{#if save.weeklyClaimed.includes(localWeekKey())} · claimed{/if}</p>
            <UiButton testid="weekly-current" onclick={() => void startWeekly(localWeekKey())}>
              {save.weeklyClaimed.includes(localWeekKey()) ? 'Replay' : 'Drive'}
            </UiButton>
          </div>
        </section>
        <section data-testid="rotation-panel">
          <h3 class="flex items-center gap-2 text-xl"><Icon name="flag" /> Daily rotation</h3>
          <p class="sr-muted mt-1 text-sm">Local date picks one seeded course. Completing it awards {ROTATION_REWARD} coins once for that date. Clock changes cannot reclaim a date.</p>
          {#each rotationHistory() as row}
            <div class="sr-row">
              <p class="text-sm">
                {row.dateKey === localDateKey() ? 'Today' : row.dateKey} · {row.challenge.name}
                {#if save.rotationClaimed.includes(row.dateKey)} · claimed{/if}
              </p>
              <UiButton
                testid={row.dateKey === localDateKey() ? 'rotation-today' : `rotation-${row.dateKey}`}
                onclick={() => void startRotation(row.dateKey)}
              >
                {save.rotationClaimed.includes(row.dateKey) ? 'Replay' : 'Drive'}
              </UiButton>
            </div>
          {/each}
        </section>
        <section data-testid="custom-panel">
          <h3 class="flex items-center gap-2 text-xl"><Icon name="flag" /> Local challenges</h3>
          <p class="sr-muted mt-1 text-sm">Create a validated local course from a biome, mode, and seed. Local runs do not award career, daily, or weekly rewards.</p>
          <div class="mt-3 grid gap-3 sm:grid-cols-3">
            <label class="flex flex-col gap-2 text-sm">
              Biome
              <select class="sr-select" bind:value={customBiome} data-testid="custom-biome">
                {#each Object.values(BIOMES) as biome}
                  <option value={biome.id} disabled={!save.unlockedBiomes.includes(biome.id) && biome.id !== 'countryside'}>{biome.name}</option>
                {/each}
              </select>
            </label>
            <label class="flex flex-col gap-2 text-sm">
              Mode
              <select class="sr-select" bind:value={customMode} data-testid="custom-mode">
                <option value="adventure">Endless Adventure</option>
                <option value="challenge">Hill Challenge</option>
                <option value="time-trial">Time Trial</option>
              </select>
            </label>
            <label class="flex flex-col gap-2 text-sm">
              Seed
              <input class="sr-input" type="number" min="1" max="99999" bind:value={customSeed} data-testid="custom-seed" />
            </label>
          </div>
          {#if customError}
            <p class="mt-2 text-sm text-amber">{customError}</p>
          {/if}
          <div class="mt-3">
            <UiButton variant="primary" testid="custom-drive" onclick={() => void saveAndDriveCustom()}>Save and drive</UiButton>
          </div>
          {#each save.customChallenges as item}
            <div class="sr-row">
              <p class="text-sm">{item.name}</p>
              <UiButton onclick={() => void persist({ ...save, selectedCustomId: item.id, selectedChallenge: null, selectedRotationDate: null, selectedWeeklyKey: null, selectedBiome: item.biome, selectedMode: item.mode }).then(() => startRun())}>Drive</UiButton>
            </div>
          {/each}
        </section>
        {#each ['introductory', 'intermediate', 'advanced'] as tier}
          <section>
            <h3 class="sr-kicker">{tier}</h3>
            {#each CAREER_CHALLENGES.filter((item) => item.tier === tier) as challenge}
              <article class="sr-row">
                <div>
                  <p class="flex items-center gap-2 text-lg">
                    <Icon name={iconFor(BIOME_ICONS, challenge.biome, 'countryside')} />
                    {challenge.name}
                    {#if save.career.completed.includes(challenge.id)}<Icon name="check" label="Completed" />{/if}
                  </p>
                  <p class="sr-muted text-sm">{challenge.blurb}</p>
                  <p class="mt-1 text-sm">Reward {challenge.reward} · Best {save.career.medals[challenge.id] ?? 'none'} · {save.career.best[challenge.id]?.distance?.toFixed(0) ?? 0} m</p>
                  <p class="sr-muted text-sm">{medalTargets(challenge)}</p>
                  {#if !challengeUnlocked(save, challenge)}
                    <p class="text-sm text-amber">Complete the previous challenge to unlock.</p>
                  {/if}
                </div>
                <button
                  class="sr-btn"
                  data-testid={`career-${challenge.id}`}
                  disabled={!challengeUnlocked(save, challenge)}
                  onclick={() => void startCareer(challenge.id)}
                >
                  {save.career.completed.includes(challenge.id) ? 'Replay' : 'Start'}
                </button>
              </article>
            {/each}
          </section>
        {/each}
        <UiButton onclick={() => void returnToMenu()}>Back</UiButton>
      </div>
    </main>
  {/if}

  {#if screen === 'records'}
    <main class="sr-screen" data-testid="records-screen">
      <div class="sr-shell">
        <h2 class="sr-heading flex items-center gap-2"><Icon name="records" size={28} /> Personal records</h2>
        <div class="flex flex-wrap gap-3">
          <label class="flex flex-col gap-1 text-sm">
            Biome
            <select class="sr-select" bind:value={recordBiome}>
              <option value="all">All</option>
              {#each Object.values(BIOMES) as biome}
                <option value={biome.id}>{biome.name}</option>
              {/each}
            </select>
          </label>
          <label class="flex flex-col gap-1 text-sm">
            Mode
            <select class="sr-select" bind:value={recordMode}>
              <option value="all">All</option>
              {#each Object.values(MODES) as mode}
                <option value={mode.id}>{mode.name}</option>
              {/each}
            </select>
          </label>
        </div>
        <section data-testid="stats-panel">
          <h3 class="text-xl">Local statistics</h3>
          <p class="mt-2 text-sm">Runs settled: {save.stats.totalRuns}</p>
          <p class="text-sm">Best flips: {save.stats.bestFlips}</p>
          <p class="text-sm">Best clean landings: {save.stats.bestCleanLandings}</p>
          <p class="text-sm">Best stunt chains: {save.stats.bestStuntChains}</p>
          <p class="text-sm">Local challenges saved: {save.customChallenges.length} / 8</p>
          <p class="text-sm">Bot Race: {save.raceStats.races} {save.raceStats.races === 1 ? 'race' : 'races'} · {save.raceStats.wins} {save.raceStats.wins === 1 ? 'win' : 'wins'} · {save.raceStats.podiums} {save.raceStats.podiums === 1 ? 'podium' : 'podiums'}</p>
          {#each Object.values(VEHICLES) as vehicle}
            <p class="text-sm">{vehicle.name}: {save.mastery[vehicle.id]?.runs ?? 0} runs · best {(save.mastery[vehicle.id]?.bestDistance ?? 0).toFixed(0)} m</p>
          {/each}
        </section>
        <ul>
          {#each Object.entries(save.raceStats.bestTimes) as [key, time]}
            <li class="sr-row text-sm">
              <span>Bot Race · {key}</span>
              <span>{time.toFixed(2)} s</span>
            </li>
          {/each}
          {#each recordRows() as row}
            <li class="sr-row text-sm">
              <span>{BIOMES[row.biome as BiomeId]?.name ?? row.biome} · {MODES[row.mode as ModeId]?.name ?? row.mode}{row.vehicle ? ` · ${VEHICLES[row.vehicle as VehicleId]?.name ?? row.vehicle}` : ''}{row.gen && row.gen !== `g${GENERATOR_VERSION}` ? ` · ${row.gen}` : ''}</span>
              <span>{row.bestDistance.toFixed(0)} m{#if row.bestTime != null} · {row.bestTime.toFixed(1)} s{/if} · {row.medal}</span>
            </li>
          {:else}
            <li class="sr-muted">No records yet.</li>
          {/each}
        </ul>
        <UiButton onclick={() => void returnToMenu()}>Back</UiButton>
      </div>
    </main>
  {/if}

  {#if screen === 'maps'}
    <main class="sr-screen" data-testid="maps-screen">
      <div class="sr-shell">
        <h2 class="sr-heading flex items-center gap-2"><Icon name="maps" size={28} /> Maps & modes</h2>
        <p class="sr-muted text-sm">Choose a biome and a free-play mode. Bot Race uses its own setup screen.</p>
        {#each Object.values(BIOMES) as biome}
          <article class={['sr-row', save.selectedBiome === biome.id ? 'is-selected' : '']}>
            <div class="flex items-start gap-3">
              <span class="mt-1 inline-block h-10 w-10 shrink-0" style={`background:${biomeSwatch(biome.id)}`} aria-hidden="true"></span>
              <div>
                <h3 class="flex items-center gap-2 text-xl"><Icon name={iconFor(BIOME_ICONS, biome.id, 'countryside')} /> {biome.name}</h3>
                <p class="sr-muted text-sm">{biome.blurb}</p>
                <p class="mt-1 text-sm">Best this setup: {(save.records[recordKey(biome.id, save.selectedMode, save.selectedVehicle)]?.bestDistance ?? save.records[recordKey(biome.id, save.selectedMode)]?.bestDistance ?? 0).toFixed(0)} m · Grip {Math.round(biome.grip * 100)}%</p>
                {#if !save.unlockedBiomes.includes(biome.id)}
                  <p class="flex items-center gap-1 text-sm text-amber"><Icon name="lock" size={16} /> Unlocks at {biome.unlockDistance} m best distance</p>
                {/if}
              </div>
            </div>
            <button
              class="sr-btn"
              data-testid={`map-${biome.id}`}
              disabled={!save.unlockedBiomes.includes(biome.id)}
              onclick={() => void chooseMap(biome.id, save.selectedMode)}
            >
              {save.selectedBiome === biome.id ? 'Selected' : save.unlockedBiomes.includes(biome.id) ? 'Select' : 'Locked'}
            </button>
          </article>
        {/each}
        <h3 class="text-xl">Mode</h3>
        {#each Object.values(MODES).filter((mode) => mode.id !== 'practice' && mode.id !== 'race') as mode}
          <article class={['sr-row', save.selectedMode === mode.id ? 'is-selected' : '']}>
            <div>
              <p class="flex items-center gap-2 text-lg"><Icon name={iconFor(MODE_ICONS, mode.id, 'adventure')} /> {mode.name}</p>
              <p class="sr-muted text-sm">{mode.blurb}</p>
            </div>
            <button class="sr-btn" data-testid={`mode-${mode.id}`} onclick={() => void chooseMap(save.selectedBiome, mode.id)}>
              {save.selectedMode === mode.id ? 'Selected' : 'Select'}
            </button>
          </article>
        {/each}
        <div class="sr-maps-spacer" aria-hidden="true"></div>
        <div class="sr-sticky-actions">
          <UiButton variant="primary" block testid="maps-start" onclick={() => void persist(sanitizeFreePlay(save)).then(() => startRun())}>Drive selected map</UiButton>
          <UiButton block onclick={() => void returnToMenu()}>Back</UiButton>
        </div>
      </div>
    </main>
  {/if}

  {#if screen === 'playing' || screen === 'paused'}
    <div class="sr-hud" data-testid="hud">
      <div class="sr-hud-cluster">
        <p>DIST <strong data-testid="hud-distance">{hud.distance.toFixed(0)} m</strong></p>
        <p>{hud.speedKph.toFixed(0)} km/h</p>
        <p class="flex items-center gap-1"><Icon name="coin" size={16} /> {hud.coins}</p>
        {#if hud.mode === 'race'}
          <p data-testid="hud-place">{hud.racePlace}/{hud.raceField}</p>
          <p data-testid="hud-remain">{hud.raceRemaining.toFixed(0)} m left</p>
          <p>{hud.elapsed.toFixed(1)} s</p>
        {:else if hud.mode !== 'adventure' && hud.mode !== 'practice'}
          <p>{hud.elapsed.toFixed(1)} s</p>
        {/if}
        <p class="sr-muted">{hud.objective}</p>
        <p class="sr-muted" data-testid="hud-surface">{hud.surface} · {hud.weather}{#if hud.weatherEffect} · {hud.weatherEffect}{/if}</p>
        {#if hud.flow >= 8}
          <p data-testid="hud-flow">Flow {hud.flow.toFixed(0)}</p>
        {/if}
        {#if hud.stuntLabel}
          <p class="text-amber" data-testid="hud-stunt">{hud.stuntLabel}</p>
        {/if}
        {#if hud.flowLabel}
          <p class="text-amber" data-testid="hud-flow-label">{hud.flowLabel}</p>
        {/if}
        {#if hud.ghostVisible}
          <p>Rival ghost</p>
        {/if}
      </div>
      <div class="sr-hud-cluster min-w-36 flex-col items-stretch">
        <p class="flex items-center gap-1"><Icon name="fuel" size={16} /> Fuel {#if fuelLow}<strong>LOW</strong>{/if}</p>
        <Meter value={hud.fuel} max={hud.fuelCapacity} low={fuelLow} label="Fuel" />
        <p data-testid="hud-fuel">{hud.fuel.toFixed(0)} / {hud.fuelCapacity.toFixed(0)}</p>
      </div>
      <button class="pointer-events-auto sr-btn min-w-12 px-3" data-testid="pause-button" onclick={pauseGame} aria-label="Pause">
        <Icon name="pause" />
      </button>
    </div>
    {#if hud.mode === 'race'}
      <div class="sr-race-strip" data-testid="race-strip">
        {#each hud.raceRacers as racer}
          <p class={['sr-race-chip', racer.isPlayer ? 'is-player' : '']}>
            <strong>{racer.mark}</strong>
            <span>{racer.name}</span>
            <span>{racer.finished ? 'FIN' : `${racer.remaining.toFixed(0)} m`}</span>
            {#if racer.reviving}<span>REV</span>{/if}
          </p>
        {/each}
      </div>
    {/if}
    {#if hud.raceCountdown && screen === 'playing'}
      <p class="sr-countdown" data-testid="race-countdown">{hud.raceCountdown}</p>
    {/if}
    {#if hud.raceRevival > 0 && screen === 'playing'}
      <p class="sr-revival" data-testid="race-revival">Revival {hud.raceRevival.toFixed(1)} s</p>
    {/if}
    {#if hud.mode === 'race' && hud.hint && screen === 'playing' && !hud.raceCountdown && hud.raceRevival <= 0}
      <p class="sr-revival" data-testid="race-hint">{hud.hint}</p>
    {/if}
    {#if hud.hint && screen === 'playing' && hud.mode !== 'race'}
      <div class="absolute top-20 left-1/2 z-10 flex w-[min(92vw,28rem)] -translate-x-1/2 flex-col items-center gap-2">
        <p class="bg-ridge/90 px-4 py-2 text-center text-sm" data-testid="tutorial-hint">{hud.hint}</p>
        {#if !save.settings.tutorialSeen}
          <button class="pointer-events-auto sr-btn" data-testid="tutorial-skip" onclick={() => void skipTutorial()}>Skip lesson</button>
        {/if}
      </div>
    {/if}
  {/if}

  {#if screen === 'playing'}
    <div class="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <button
        class={['sr-pedal', brakeHeld ? 'is-held-brake' : '']}
        style={`min-height:${5 * save.settings.touchScale}rem; min-width:${6.4 * save.settings.touchScale}rem`}
        data-testid="brake-pedal"
        aria-label="Brake or reverse"
        onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setPedal('brake', true); }}
        onpointerup={() => setPedal('brake', false)}
        onpointercancel={() => setPedal('brake', false)}
        onlostpointercapture={() => setPedal('brake', false)}
      ><Icon name="brake" /> Brake</button>
      <p class="hidden pb-3 text-sm text-sand/80 sm:block">{CONTROL_LAYOUTS[save.settings.controlLayout].label} · Esc pause</p>
      <button
        class={['sr-pedal', throttleHeld ? 'is-held-gas' : '']}
        style={`min-height:${5 * save.settings.touchScale}rem; min-width:${6.4 * save.settings.touchScale}rem`}
        data-testid="gas-pedal"
        aria-label="Accelerate"
        onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setPedal('gas', true); }}
        onpointerup={() => setPedal('gas', false)}
        onpointercancel={() => setPedal('gas', false)}
        onlostpointercapture={() => setPedal('gas', false)}
      ><Icon name="gas" /> Gas</button>
    </div>
  {/if}

  {#if screen === 'paused'}
    <Dialog title="Paused" testid="pause-menu">
      <div class="mt-4 flex flex-col gap-3">
        <UiButton variant="primary" block testid="resume-button" onclick={resumeGame}>Resume</UiButton>
        {#if !confirmRestart}
          <UiButton block testid="restart-button" onclick={() => (confirmRestart = true)}>Restart</UiButton>
        {:else}
          <p class="text-sm">{hud.mode === 'race' ? 'Restart this race? Current standings and time will be lost.' : 'Restart this run? Current distance and time will be lost.'}</p>
          <UiButton variant="danger" block testid="restart-confirm" onclick={restartRun}>Confirm restart</UiButton>
          <UiButton block onclick={() => (confirmRestart = false)}>Cancel</UiButton>
        {/if}
        <UiButton block onclick={() => { game?.suspend(); openSettings('paused'); }}>Settings</UiButton>
        <UiButton block onclick={() => { if (game) void persist(game.currentSave()); leaveGameplay(save.selectedChallenge ? 'career' : hud.mode === 'race' ? 'race' : 'menu'); }}>
          {save.selectedChallenge ? 'Career' : hud.mode === 'race' ? 'Race settings' : 'Main menu'}
        </UiButton>
      </div>
    </Dialog>
  {/if}

  {#if screen === 'results' && result}
    <div class="sr-dialog-scrim" data-testid="results-screen">
      <div class="sr-dialog w-[min(100%,28rem)]">
        {#if result.mode === 'race'}
          <p class="sr-kicker">Bot Race · {result.raceDifficulty} · {result.raceDistance?.toFixed(0)} m</p>
          <h2 class="sr-heading mt-1">{result.racePlace === 1 && result.reason === 'finish' ? 'Victory' : result.reason === 'finish' ? `Place ${result.racePlace}` : 'Race over'}</h2>
          <p class="sr-muted mt-1">Matched class. Automatic revival was enabled for every racer.</p>
          <ol class="sr-podium mt-4" data-testid="race-podium">
            {#each result.raceStandings ?? [] as row}
              <li class={['sr-row', row.isPlayer ? 'is-selected' : '']}>
                <span>{row.place}. {row.mark} · {row.name}</span>
                <span>{formatRaceStanding(row, result.raceDistance ?? 0)} · {row.revivals} revival{row.revivals === 1 ? '' : 's'}</span>
              </li>
            {/each}
          </ol>
          <ul class="mt-3 space-y-1 text-sm">
            <li>Your time: {formatRaceTime(result.elapsed, result.reason === 'finish')}</li>
            <li>Best time: {result.raceBestTime != null ? `${result.raceBestTime.toFixed(2)} s` : '—'} {result.raceNewBest ? '· New best' : ''}</li>
            <li>Revivals: {result.raceRevivals ?? 0}</li>
            <li class="pt-2 text-lg">Awarded: <strong data-testid="results-award">{result.totalAward}</strong></li>
            <li>Currency: <span data-testid="results-currency">{save.currency}</span></li>
          </ul>
          <div class="mt-5 flex flex-col gap-3">
            <UiButton variant="primary" block testid="results-retry" onclick={() => void startRace()}>Rematch</UiButton>
            <UiButton block testid="race-change" onclick={() => leaveGameplay('race')}>Change Race Settings</UiButton>
            <UiButton block onclick={() => leaveGameplay('menu')}>Main menu</UiButton>
          </div>
        {:else}
        <p class="sr-kicker">{result.reason === 'finish' ? 'Finish' : 'Run over'}</p>
        <h2 class="sr-heading mt-1">{result.reason === 'finish' ? 'Course complete' : result.practice ? 'Practice over' : 'Try again'}</h2>
        <p class="sr-muted mt-1">
          {result.practice ? 'Practice awards no currency.' : result.reason === 'fuel' ? 'The tank ran dry.' : result.reason === 'rollover' ? 'The vehicle rolled and could not recover.' : result.reason === 'finish' ? 'You reached the finish gate.' : 'The vehicle crashed.'}
        </p>
        {#if result.challengeId}
          <p class="mt-2 text-sm">{result.challengeComplete ? 'Challenge complete.' : 'Challenge not yet complete.'}</p>
          <p class="sr-muted text-sm">{result.objectiveProgress}</p>
        {/if}
        <p class="mt-4 font-display text-4xl tracking-wide">{result.distance.toFixed(0)} m {result.newBest ? '· New best' : ''}</p>
        <ul class="mt-3 space-y-1 text-sm">
          {#if result.mode === 'adventure' || result.mode === 'practice'}
            <li>Best: {result.bestDistance.toFixed(0)} m</li>
          {:else}
            <li>Best time: {result.bestTime != null ? `${result.bestTime.toFixed(1)} s` : '—'}</li>
          {/if}
          {#if result.mode !== 'adventure' && result.mode !== 'practice'}
            <li class="flex items-center gap-2"><Icon name="medal" size={16} /> Time: {result.elapsed.toFixed(1)} s · Medal: {result.medal}</li>
          {/if}
          <li class="flex items-center gap-2"><Icon name="coin" size={16} /> Coins collected: {result.coinsCollected}</li>
          <li>Distance bonus: {result.distanceBonus}</li>
          <li>Airtime bonus: {result.airtimeBonus}</li>
          <li>Flip bonus: {result.flipBonus}</li>
          <li>Clean landing bonus: {result.landingBonus}</li>
          <li>Stunt chain bonus: {result.stuntBonus}</li>
          {#if result.flowBonus}<li>Apex flow bonus: {result.flowBonus}</li>{/if}
          <li>Flow peak: {result.flowPeak.toFixed(0)}</li>
          {#if result.careerBonus}<li>Career reward: {result.careerBonus}</li>{/if}
          {#if result.rotationBonus}<li>Daily reward: {result.rotationBonus}</li>{/if}
          {#if result.weeklyBonus}<li>Weekly reward: {result.weeklyBonus}</li>{/if}
          <li>Skill: {result.cleanLandings} clean landing{result.cleanLandings === 1 ? '' : 's'} · {result.flips} flip{result.flips === 1 ? '' : 's'} · {result.stuntChains} combo{result.stuntChains === 1 ? '' : 's'} · {result.fuelLeft.toFixed(0)} fuel left</li>
          <li class="pt-2 text-lg">Awarded: <strong data-testid="results-award">{result.totalAward}</strong></li>
          <li>Currency: <span data-testid="results-currency">{save.currency}</span></li>
          {#if result.newAchievements.length}
            <li>Achievements: {result.newAchievements.map((id) => ACHIEVEMENTS.find((item) => item.id === id)?.name ?? id).join(', ')}</li>
          {/if}
        </ul>
        <div class="mt-5 flex flex-col gap-3">
          <UiButton variant="primary" block testid="results-retry" onclick={() => void startRun()}>Drive again</UiButton>
          <UiButton block testid="results-garage" onclick={() => { game?.suspend(); screen = 'garage'; }}>Garage</UiButton>
          {#if nextChallenge(save)}
            <UiButton block testid="results-next" onclick={() => void startCareer(nextChallenge(save)!.id)}>Next: {nextChallenge(save)?.name}</UiButton>
          {/if}
          {#if result.challengeId}
            <UiButton block onclick={() => leaveGameplay('career')}>Career</UiButton>
          {/if}
          <UiButton block onclick={() => leaveGameplay('menu')}>Main menu</UiButton>
        </div>
        {/if}
      </div>
    </div>
  {/if}

  {#if screen === 'garage'}
    <main class="sr-screen" data-testid="garage-screen">
      <div class="sr-shell">
        <div class="flex items-center justify-between gap-3">
          <h2 class="sr-heading flex items-center gap-2"><Icon name="garage" size={28} /> Garage</h2>
          <p class="flex items-center gap-2"><Icon name="coin" /> <strong data-testid="garage-currency">{save.currency}</strong></p>
        </div>
        <div class="sr-garage">
          <section>
            <canvas bind:this={garageCanvas} class="sr-preview" data-testid="garage-preview"></canvas>
            <p class="mt-2 text-sm sr-muted">Drag to orbit the vehicle.</p>
            <h3 class="mt-4 text-xl">Vehicles</h3>
            {#each Object.values(VEHICLES) as vehicle}
              <article class={['sr-row', previewVehicle === vehicle.id ? 'is-selected' : '']}>
                <div>
                  <p class="flex items-center gap-2 text-lg"><Icon name={iconFor(VEHICLE_ICONS, vehicle.id, 'jeep')} /> {vehicle.name}</p>
                  <p class="sr-muted text-sm">{vehicle.blurb}</p>
                  <p class="sr-muted text-sm">{vehicleStats(vehicle.id)}</p>
                  <p class="sr-muted text-sm">{save.unlockedVehicles.includes(vehicle.id) ? `${save.mastery[vehicle.id]?.runs ?? 0} runs · best ${(save.mastery[vehicle.id]?.bestDistance ?? 0).toFixed(0)} m` : `Unlock · ${vehicle.unlockCost}`}</p>
                </div>
                {#if save.unlockedVehicles.includes(vehicle.id)}
                  <button class="sr-btn" disabled={save.selectedVehicle === vehicle.id} onclick={() => void chooseVehicle(vehicle.id)}>
                    {save.selectedVehicle === vehicle.id ? 'Selected' : 'Select'}
                  </button>
                {:else}
                  <button class="sr-btn sr-btn-primary" disabled={!canUnlockVehicle(save, vehicle.id)} onclick={() => (pendingUnlock = vehicle.id)}>
                    Unlock
                  </button>
                {/if}
              </article>
            {/each}
          </section>
          <section>
            <h3 class="text-xl">Upgrades</h3>
            {#each upgrades as item}
              <article class="sr-row">
                <div>
                  <h3 class="flex items-center gap-2 text-lg"><Icon name={iconFor(UPGRADE_ICONS, item.id, 'engine')} /> {item.label}</h3>
                  <p class="sr-muted text-sm">{item.blurb}</p>
                  <p>Level {save.upgrades[item.id]} / {UPGRADE_MAX_LEVEL}</p>
                  <p class="sr-muted text-sm" data-testid={`upgrade-preview-${item.id}`}>{upgradePreview(item.id)}</p>
                </div>
                <button
                  class="sr-btn sr-btn-primary"
                  data-testid={`upgrade-${item.id}`}
                  disabled={!canBuyUpgrade(save, item.id)}
                  onclick={() => (pendingUpgrade = item.id)}
                >
                  {save.upgrades[item.id] >= UPGRADE_MAX_LEVEL ? 'Maxed' : `Upgrade · ${upgradeCost(item.id, save.upgrades[item.id])}`}
                </button>
              </article>
            {/each}
            <h3 class="mt-4 text-xl">Tuning preset</h3>
            {#each Object.values(TUNING_PRESETS) as preset}
              <button
                class={['sr-btn sr-btn-block mt-2 text-left', save.tuningPreset === preset.id ? 'sr-btn-primary' : '']}
                data-testid={`tuning-${preset.id}`}
                onclick={() => void chooseTuning(preset.id)}
              >
                <span class="block">{preset.name}</span>
                <span class="block text-sm opacity-80">{preset.blurb}</span>
              </button>
            {/each}
            <h3 class="mt-4 flex items-center gap-2 text-xl"><Icon name="paint" /> Paint</h3>
            <div class="mt-2 flex flex-wrap gap-2">
              {#each Object.values(PAINTS) as paint}
                <button
                  class="sr-btn"
                  disabled={!save.cosmetics.unlockedPaints.includes(paint.id) && !canBuyPaint(save, paint.id)}
                  onclick={() => void choosePaint(paint.id)}
                >
                  <span class="mr-2 inline-block h-4 w-4 border border-white/30" style={`background:#${(paint.id === 'stock' ? VEHICLES[save.selectedVehicle].color : paint.color).toString(16).padStart(6, '0')}`}></span>
                  {save.cosmetics.paint === paint.id ? `${paint.name} · on` : save.cosmetics.unlockedPaints.includes(paint.id) ? paint.name : `${paint.name} · ${paint.cost}`}
                </button>
              {/each}
            </div>
            <h3 class="mt-4 flex items-center gap-2 text-xl"><Icon name="wheels" /> Wheels</h3>
            <div class="mt-2 flex flex-wrap gap-2">
              {#each Object.values(WHEEL_STYLES) as wheels}
                <button
                  class="sr-btn"
                  disabled={!save.cosmetics.unlockedWheels.includes(wheels.id) && !canBuyWheels(save, wheels.id)}
                  onclick={() => void chooseWheels(wheels.id)}
                >
                  {save.cosmetics.wheels === wheels.id ? `${wheels.name} · on` : save.cosmetics.unlockedWheels.includes(wheels.id) ? wheels.name : `${wheels.name} · ${wheels.cost}`}
                </button>
              {/each}
            </div>
            <h3 class="mt-4 flex items-center gap-2 text-xl"><Icon name="trophy" /> Achievements</h3>
            <ul class="mt-2 space-y-1 text-sm">
              {#each ACHIEVEMENTS as item}
                <li class={['flex items-center gap-2', save.achievements.includes(item.id) ? 'text-leaf' : 'sr-muted']}>
                  <Icon name={save.achievements.includes(item.id) ? 'trophy' : 'lock'} size={14} />
                  {item.name}: {item.blurb}
                </li>
              {/each}
            </ul>
          </section>
        </div>
        <button class="sr-btn" data-testid="garage-back" onclick={() => { if (result) { game?.unsuspend(); screen = 'results'; } else void returnToMenu(); }}>Back</button>
      </div>
    </main>
  {/if}

  {#if pendingUpgrade}
    <Dialog title="Confirm upgrade" testid="upgrade-dialog">
      <p class="mt-3">{upgrades.find((item) => item.id === pendingUpgrade)?.label}: {upgradePreview(pendingUpgrade)}</p>
      <p class="sr-muted mt-1 text-sm">Cost {upgradeCost(pendingUpgrade, save.upgrades[pendingUpgrade])} coins.</p>
      <div class="mt-4 flex flex-col gap-3">
        <UiButton variant="primary" block testid="upgrade-confirm" onclick={() => void purchase(pendingUpgrade!)}>Confirm purchase</UiButton>
        <UiButton block onclick={() => (pendingUpgrade = null)}>Cancel</UiButton>
      </div>
    </Dialog>
  {/if}

  {#if pendingUnlock}
    <Dialog title="Confirm unlock" testid="unlock-dialog">
      <p class="mt-3">Unlock {VEHICLES[pendingUnlock].name} for {VEHICLES[pendingUnlock].unlockCost} coins?</p>
      <div class="mt-4 flex flex-col gap-3">
        <UiButton variant="primary" block testid="unlock-confirm" onclick={() => void unlock(pendingUnlock!)}>Confirm unlock</UiButton>
        <UiButton block onclick={() => (pendingUnlock = null)}>Cancel</UiButton>
      </div>
    </Dialog>
  {/if}

  {#if screen === 'settings'}
    <main class="sr-screen" data-testid="settings-screen">
      <div class="sr-shell max-w-xl">
        <h2 class="sr-heading flex items-center gap-2"><Icon name="settings" size={28} /> Settings</h2>
        <section>
          <h3 class="sr-kicker">Audio</h3>
          <label class="mt-3 flex flex-col gap-2">
            <span class="flex items-center gap-2"><Icon name="audio" /> Master volume</span>
            <input class="sr-range" type="range" min="0" max="1" step="0.05" value={save.settings.masterVolume} oninput={(e) => void updateSettings({ masterVolume: Number(e.currentTarget.value) })} />
          </label>
          <label class="mt-3 flex flex-col gap-2">
            <span>Music volume</span>
            <input class="sr-range" type="range" min="0" max="1" step="0.05" value={save.settings.musicVolume} oninput={(e) => void updateSettings({ musicVolume: Number(e.currentTarget.value) })} />
          </label>
          <label class="mt-3 flex flex-col gap-2">
            <span>Effects volume</span>
            <input class="sr-range" type="range" min="0" max="1" step="0.05" value={save.settings.effectsVolume} oninput={(e) => void updateSettings({ effectsVolume: Number(e.currentTarget.value) })} />
          </label>
          <label class="mt-3 flex min-h-12 items-center gap-3">
            <input type="checkbox" checked={save.settings.mute} onchange={(e) => void updateSettings({ mute: e.currentTarget.checked })} />
            Mute
          </label>
        </section>
        <section>
          <h3 class="sr-kicker">Graphics</h3>
          <label class="mt-3 flex min-h-12 items-center gap-3">
            <input type="checkbox" checked={save.settings.adaptiveQuality} onchange={(e) => void updateSettings({ adaptiveQuality: e.currentTarget.checked })} />
            Adaptive graphics
          </label>
          <p class="sr-muted text-sm">Adaptive graphics lowers visual cost if the frame rate drops. It does not change physics.</p>
          <label class="mt-3 flex flex-col gap-2">
            <span class="flex items-center gap-2"><Icon name="graphics" /> Graphics quality</span>
            <select class="sr-select" value={save.settings.quality} onchange={(e) => void updateSettings({ quality: e.currentTarget.value as QualityPreset })}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
        </section>
        <section>
          <h3 class="sr-kicker">Controls and accessibility</h3>
          <label class="mt-3 flex min-h-12 items-center gap-3">
            <input type="checkbox" checked={save.settings.cameraShake} onchange={(e) => void updateSettings({ cameraShake: e.currentTarget.checked })} />
            Camera shake
          </label>
          <label class="mt-3 flex min-h-12 items-center gap-3">
            <input type="checkbox" checked={save.settings.reducedMotion} onchange={(e) => void updateSettings({ reducedMotion: e.currentTarget.checked })} />
            <span class="flex items-center gap-2"><Icon name="access" /> Reduced motion</span>
          </label>
          <label class="mt-3 flex flex-col gap-2">
            Control layout
            <select class="sr-select" value={save.settings.controlLayout} onchange={(e) => void updateSettings({ controlLayout: e.currentTarget.value as ControlLayout })}>
              <option value="standard">WASD / arrows</option>
              <option value="arrows">Arrows only</option>
            </select>
          </label>
          <label class="mt-3 flex flex-col gap-2">
            Touch control size
            <input class="sr-range" type="range" min="0.85" max="1.3" step="0.05" value={save.settings.touchScale} oninput={(e) => void updateSettings({ touchScale: Number(e.currentTarget.value) })} />
          </label>
        </section>
        <UiButton block onclick={() => void updateSettings({ tutorialSeen: false, tutorialSkipped: false })}>Replay tutorial hints</UiButton>
        {#if !confirmReset}
          <UiButton variant="danger" block testid="reset-progress" onclick={() => (confirmReset = true)}>Reset progress</UiButton>
        {:else}
          <div class="border border-line p-4">
            <p>Reset currency, upgrades, unlocks, cosmetics, career, and records?</p>
            <div class="mt-3 flex gap-3">
              <button class="sr-btn sr-btn-danger flex-1" data-testid="confirm-reset" onclick={() => void resetProgress()}>Confirm reset</button>
              <button class="sr-btn flex-1" onclick={() => (confirmReset = false)}>Cancel</button>
            </div>
          </div>
        {/if}
        <UiButton onclick={() => { if (settingsReturn === 'paused') { game?.unsuspend(); screen = 'paused'; } else void returnToMenu(); }}>Back</UiButton>
      </div>
    </main>
  {/if}

  {#if screen === 'error'}
    <div class="absolute inset-0 z-30 flex items-center justify-center bg-ridge p-6" data-testid="error-screen">
      <div class="sr-dialog">
        <h2 class="sr-heading">Unable to start</h2>
        <p class="sr-muted mt-2">{errorMessage}</p>
        <div class="mt-4">
          <UiButton variant="primary" onclick={() => (screen = 'menu')}>Back to menu</UiButton>
        </div>
      </div>
    </div>
  {/if}

  {#if portrait && !rotateHintDismissed && (screen === 'playing' || screen === 'paused')}
    <div class="absolute inset-x-0 bottom-28 z-20 mx-auto flex w-[min(92vw,24rem)] items-center gap-2 bg-ridge/90 px-4 py-2 text-center text-sm" data-testid="rotate-hint">
      <p class="flex-1">Landscape gives a wider view of the ridge. You can still drive in portrait.</p>
      <button class="pointer-events-auto sr-btn min-h-11 px-3" type="button" onclick={() => (rotateHintDismissed = true)}>Dismiss</button>
    </div>
  {/if}

  {#if showPerf && perf && (screen === 'playing' || screen === 'paused')}
    <pre class="pointer-events-none absolute left-3 top-[8.5rem] z-20 bg-black/60 p-2 text-xs text-leaf sm:bottom-28 sm:top-auto" data-testid="perf-overlay">{`FPS ${perf.fps.toFixed(0)}
Frame ${perf.frameMs.toFixed(1)} ms
Draws ${perf.drawCalls}
Tris ${perf.triangles}
Chunks ${perf.chunks}
Bodies ${perf.bodies}
Quality ${perf.quality}`}</pre>
  {/if}

  {#if showDebug && debug && (screen === 'playing' || screen === 'paused')}
    <pre class="pointer-events-none absolute right-3 top-[8.5rem] z-20 bg-black/60 p-2 text-xs text-sand" data-testid="debug-overlay">{`Seed ${debug.seed}
X ${debug.x.toFixed(1)}  Y ${debug.y.toFixed(2)}
Terrain ${debug.terrain.toFixed(2)}
Speed ${debug.speed.toFixed(2)}
Slip ${debug.slip.toFixed(2)}
Grounded ${debug.grounded}
Weather ${debug.weather}
Flow ${debug.flow.toFixed(0)}
Contacts ${debug.contacts.map((item) => (item ? '1' : '0')).join('')}
Susp ${debug.suspension.map((item) => item.toFixed(2)).join(' ')}
Geo ${debug.geometries}  Tex ${debug.textures}
Course ${debug.courseOk ? 'ok' : 'check'}`}</pre>
  {/if}
</div>
