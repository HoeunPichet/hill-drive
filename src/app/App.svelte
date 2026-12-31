<script lang="ts">
  import { onMount } from 'svelte';
  import type { Game } from '../game/core/Game';
  import type { GaragePreview } from '../game/rendering/garagePreview';
  import {
    CONTROL_LAYOUTS,
    GAME_TITLE,
    PAINTS,
    TUNING_PRESETS,
    UPGRADE_MAX_LEVEL,
    VEHICLES,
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
    QualityPreset,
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
  import { BIOMES, GENERATOR_VERSION, recordKey } from '../game/terrain/biomes';
  import { createSaveStore, type SaveStore } from '../storage/save';
  import { defaultSave } from '../storage/schema';
  import Icon from './Icon.svelte';
  import { BIOME_ICONS, MODE_ICONS, UPGRADE_ICONS, VEHICLE_ICONS, iconFor } from './icons';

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
    objective: '',
    hint: '',
    quality: 'medium',
  });
  let perf = $state<PerfSnapshot | null>(null);
  let result = $state<RunResult | null>(null);
  let canvas: HTMLCanvasElement | undefined = $state();
  let garageCanvas: HTMLCanvasElement | undefined = $state();
  let game: Game | null = null;
  let preview: GaragePreview | null = null;
  let throttleHeld = $state(false);
  let brakeHeld = $state(false);
  let confirmReset = $state(false);
  let portrait = $state(false);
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

  const upgrades: { id: UpgradeId; label: string; blurb: string }[] = [
    { id: 'engine', label: 'Engine', blurb: 'Stronger pull on climbs' },
    { id: 'grip', label: 'Tires', blurb: 'More traction on loose ground' },
    { id: 'suspension', label: 'Suspension', blurb: 'Softer landings' },
    { id: 'brakes', label: 'Brakes', blurb: 'Shorter stops before reverse' },
    { id: 'fuel', label: 'Fuel tank', blurb: 'Longer runs' },
  ];

  function updatePortrait() {
    portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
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
    save = await store.load();
    previewVehicle = save.selectedVehicle;
    screen = 'menu';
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
          onPerf: (next) => {
            perf = next;
          },
        },
      });
      await game.init();
      await game.unlockAudio();
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Failed to start the game engine.';
      screen = 'error';
      game?.dispose();
      game = null;
    }
  }

  async function startRun() {
    stopPreview();
    await ensureGame();
    if (!game) return;
    game.applySave(save);
    game.restart();
    screen = 'playing';
  }

  async function startFreeRun() {
    const mode = save.selectedMode === 'practice' ? 'adventure' : save.selectedMode;
    await persist({ ...save, selectedMode: mode, selectedChallenge: null, selectedRotationDate: null, selectedWeeklyKey: null, selectedCustomId: null });
    await startRun();
  }

  async function startPractice() {
    await persist({ ...save, selectedMode: 'practice', selectedChallenge: null, selectedRotationDate: null, selectedWeeklyKey: null, selectedCustomId: null });
    await startRun();
  }

  async function startCareer(id: string) {
    const next = selectChallenge(save, id);
    if (!save.unlockedBiomes.includes(next.selectedBiome) && next.selectedBiome !== 'countryside') {
      const unlocked = [...next.unlockedBiomes];
      if (!unlocked.includes(next.selectedBiome)) unlocked.push(next.selectedBiome);
      await persist({ ...next, unlockedBiomes: unlocked });
    } else {
      await persist(next);
    }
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
    throttleHeld = false;
    brakeHeld = false;
    game?.setTouch(false, false);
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
    game?.resume();
    screen = 'playing';
  }

  function restartRun() {
    game?.applySave(save);
    game?.restart();
    screen = 'playing';
  }

  async function handleRunEnd(runResult: RunResult) {
    result = runResult;
    const live = game?.currentSave() ?? save;
    const next =
      live.lastSettledRunId === runResult.runId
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
    if (next !== save) await persist(next);
  }

  async function unlock(id: VehicleId) {
    const next = unlockVehicle(save, id);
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

  async function startPreview() {
    if (!garageCanvas) return;
    const module = await import('../game/rendering/garagePreview');
    if (screen !== 'garage' || !garageCanvas) return;
    preview = new module.GaragePreview();
    preview.mount(garageCanvas);
    preview.show(previewVehicle, save.cosmetics.paint, save.cosmetics.wheels);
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

  $effect(() => {
    if (screen === 'garage' && garageCanvas) {
      void startPreview();
      return () => stopPreview();
    }
    return undefined;
  });

  onMount(() => {
    updatePortrait();
    window.addEventListener('resize', updatePortrait);
    void boot();
    return () => {
      window.removeEventListener('resize', updatePortrait);
      stopPreview();
      game?.dispose();
      game = null;
    };
  });
</script>

<div class="relative h-full w-full bg-ridge text-sand">
  <canvas
    bind:this={canvas}
    class={[
      'absolute inset-0 h-full w-full',
      screen === 'menu' || screen === 'boot' || screen === 'garage' || screen === 'settings' || screen === 'maps' || screen === 'career' || screen === 'records' ? 'opacity-0' : '',
    ]}
    data-testid="game-canvas"
  ></canvas>

  {#if screen === 'boot' || screen === 'loading'}
    <div class="absolute inset-0 z-20 flex items-center justify-center bg-ridge/90" data-testid="loading-screen">
      <p class="text-lg tracking-wide">{screen === 'boot' ? 'Loading save…' : 'Preparing the ridge…'}</p>
    </div>
  {/if}

  {#if persistWarning && screen !== 'playing'}
    <p class="absolute top-3 left-1/2 z-30 w-[min(92vw,36rem)] -translate-x-1/2 rounded-lg bg-danger/90 px-3 py-2 text-center text-sm text-white" role="status">
      {persistWarning}
    </p>
  {/if}

  {#if screen === 'menu'}
    <main class="absolute inset-0 z-10 overflow-auto bg-[radial-gradient(circle_at_top,#3d6b48,transparent_42%),linear-gradient(#1b2a1c,#243326)] px-5 py-6" data-testid="main-menu">
      <div class="mx-auto flex min-h-full w-full max-w-lg flex-col items-center justify-center gap-4">
      <img src="/favicon.svg" alt="" class="h-16 w-16" />
      <p class="text-sm uppercase tracking-[0.28em] text-leaf">{BIOMES[save.selectedBiome].name} · {MODES[save.selectedMode].name}</p>
      <h1 class="font-display text-5xl font-bold tracking-tight text-amber sm:text-6xl">{GAME_TITLE}</h1>
      <p class="max-w-md text-center text-muted">Climb, jump, and stretch every litre of fuel. Best distance: {save.bestDistance.toFixed(0)} m</p>
      {#if nextChallenge(save)}
        <p class="text-sm text-leaf">Next career: {nextChallenge(save)?.name}</p>
      {/if}
      <p class="text-sm text-muted">Daily: {rotationHistory()[0]?.challenge.name}</p>
      <p class="flex items-center gap-2 text-sm text-muted"><Icon name="weekly" size={16} /> Weekly: {weeklyChallenge(localWeekKey()).name}</p>
      <div class="grid w-full max-w-lg grid-cols-1 gap-3 sm:grid-cols-2">
        <button class="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-amber px-5 py-3 text-lg font-semibold text-ridge sm:col-span-2" data-testid="start-run" onclick={() => void startFreeRun()}>
          <Icon name="play" /> Start run
        </button>
        <button class="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-panel-2 px-5 py-3 text-lg" data-testid="start-practice" onclick={() => void startPractice()}>
          <Icon name="practice" /> Practice course
        </button>
        <button class="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-panel-2 px-5 py-3 text-lg" data-testid="open-career" onclick={() => (screen = 'career')}>
          <Icon name="career" /> Career
        </button>
        <button class="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-panel-2 px-5 py-3 text-lg" data-testid="open-maps" onclick={() => (screen = 'maps')}>
          <Icon name="maps" /> Maps & modes
        </button>
        <button class="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-panel-2 px-5 py-3 text-lg" data-testid="open-garage" onclick={() => (screen = 'garage')}>
          <Icon name="garage" /> Garage
        </button>
        <button class="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-panel-2 px-5 py-3 text-lg" data-testid="open-records" onclick={() => (screen = 'records')}>
          <Icon name="records" /> Records
        </button>
        <button class="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-panel-2 px-5 py-3 text-lg" data-testid="open-settings" onclick={() => (screen = 'settings')}>
          <Icon name="settings" /> Settings
        </button>
      </div>
      <p class="flex items-center gap-2 text-sm text-muted"><Icon name="coin" /> Currency: <span data-testid="menu-currency">{save.currency}</span></p>
      </div>
    </main>
  {/if}

  {#if screen === 'career'}
    <main class="absolute inset-0 z-10 overflow-auto bg-ridge px-4 py-6" data-testid="career-screen">
      <div class="mx-auto flex max-w-3xl flex-col gap-5">
        <h2 class="flex items-center gap-2 text-3xl font-semibold"><Icon name="career" size={28} /> Career</h2>
        <p class="text-sm text-muted">Twelve seeded challenges. Free play stays available from Maps & modes.</p>
        {#if nextChallenge(save)}
          <section class="rounded-2xl bg-panel p-4" data-testid="career-next">
            <h3 class="text-xl">Next recommended</h3>
            <p class="mt-1">{nextChallenge(save)?.name} · {nextChallenge(save)?.blurb}</p>
            <p class="mt-1 text-sm text-muted">Reward {nextChallenge(save)?.reward} · Best {save.career.medals[nextChallenge(save)?.id ?? ''] ?? 'none'}</p>
            <button class="mt-3 min-h-12 rounded-xl bg-amber px-4 py-2 font-semibold text-ridge" data-testid="career-next-start" onclick={() => void startCareer(nextChallenge(save)!.id)}>
              Start {nextChallenge(save)?.name}
            </button>
          </section>
        {/if}
        <section class="rounded-2xl bg-panel p-4" data-testid="weekly-panel">
          <h3 class="flex items-center gap-2 text-xl"><Icon name="weekly" /> Weekly challenge</h3>
          <p class="mt-1 text-sm text-muted">Local ISO week {localWeekKey()} picks one seeded course. Completing it awards {WEEKLY_REWARD} coins once for that week. Replay does not pay again.</p>
          <div class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-panel-2 px-3 py-2">
            <p class="text-sm">
              {weeklyChallenge(localWeekKey()).name}
              {#if save.weeklyClaimed.includes(localWeekKey())} · claimed{/if}
            </p>
            <button class="min-h-12 rounded-xl bg-moss px-4 py-2" data-testid="weekly-current" onclick={() => void startWeekly(localWeekKey())}>
              {save.weeklyClaimed.includes(localWeekKey()) ? 'Replay' : 'Drive'}
            </button>
          </div>
        </section>
        <section class="rounded-2xl bg-panel p-4" data-testid="rotation-panel">
          <h3 class="flex items-center gap-2 text-xl"><Icon name="flag" /> Daily rotation</h3>
          <p class="mt-1 text-sm text-muted">Local date picks one seeded course. Completing it awards {ROTATION_REWARD} coins once for that date. Clock changes cannot reclaim a date.</p>
          <div class="mt-3 grid gap-2">
            {#each rotationHistory() as row}
              <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-panel-2 px-3 py-2">
                <p class="text-sm">
                  {row.dateKey === localDateKey() ? 'Today' : row.dateKey} · {row.challenge.name}
                  {#if save.rotationClaimed.includes(row.dateKey)} · claimed{/if}
                </p>
                <button
                  class="min-h-12 rounded-xl bg-moss px-4 py-2"
                  data-testid={row.dateKey === localDateKey() ? 'rotation-today' : `rotation-${row.dateKey}`}
                  onclick={() => void startRotation(row.dateKey)}
                >
                  {save.rotationClaimed.includes(row.dateKey) ? 'Replay' : 'Drive'}
                </button>
              </div>
            {/each}
          </div>
        </section>
        <section class="rounded-2xl bg-panel p-4" data-testid="custom-panel">
          <h3 class="flex items-center gap-2 text-xl"><Icon name="flag" /> Local challenges</h3>
          <p class="mt-1 text-sm text-muted">Create a validated local course from a biome, mode, and seed. Local runs do not award career, daily, or weekly rewards.</p>
          <div class="mt-3 grid gap-3 sm:grid-cols-3">
            <label class="flex flex-col gap-2 text-sm">
              Biome
              <select class="min-h-12 rounded-xl bg-panel-2 px-3" bind:value={customBiome} data-testid="custom-biome">
                {#each Object.values(BIOMES) as biome}
                  <option value={biome.id} disabled={!save.unlockedBiomes.includes(biome.id) && biome.id !== 'countryside'}>{biome.name}</option>
                {/each}
              </select>
            </label>
            <label class="flex flex-col gap-2 text-sm">
              Mode
              <select class="min-h-12 rounded-xl bg-panel-2 px-3" bind:value={customMode} data-testid="custom-mode">
                <option value="adventure">Endless Adventure</option>
                <option value="challenge">Hill Challenge</option>
                <option value="time-trial">Time Trial</option>
              </select>
            </label>
            <label class="flex flex-col gap-2 text-sm">
              Seed
              <input class="min-h-12 rounded-xl bg-panel-2 px-3" type="number" min="1" max="99999" bind:value={customSeed} data-testid="custom-seed" />
            </label>
          </div>
          {#if customError}
            <p class="mt-2 text-sm text-amber">{customError}</p>
          {/if}
          <button class="mt-3 min-h-12 rounded-xl bg-amber px-4 py-2 font-semibold text-ridge" data-testid="custom-drive" onclick={() => void saveAndDriveCustom()}>
            Save and drive
          </button>
          {#if save.customChallenges.length}
            <div class="mt-3 grid gap-2">
              {#each save.customChallenges as item}
                <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-panel-2 px-3 py-2">
                  <p class="text-sm">{item.name}</p>
                  <button class="min-h-12 rounded-xl bg-moss px-4 py-2" onclick={() => void persist({ ...save, selectedCustomId: item.id, selectedChallenge: null, selectedRotationDate: null, selectedWeeklyKey: null, selectedBiome: item.biome, selectedMode: item.mode }).then(() => startRun())}>Drive</button>
                </div>
              {/each}
            </div>
          {/if}
        </section>
        {#each ['introductory', 'intermediate', 'advanced'] as tier}
          <section class="grid gap-3">
            <h3 class="text-xl capitalize">{tier}</h3>
            {#each CAREER_CHALLENGES.filter((item) => item.tier === tier) as challenge}
              <article class="rounded-2xl bg-panel p-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p class="flex items-center gap-2 text-lg">
                      <Icon name={iconFor(BIOME_ICONS, challenge.biome, 'countryside')} />
                      {challenge.name}
                      {#if save.career.completed.includes(challenge.id)}<Icon name="check" label="Completed" />{/if}
                    </p>
                    <p class="text-sm text-muted">{challenge.blurb}</p>
                    <p class="mt-1 text-sm">Reward {challenge.reward} · Best {save.career.medals[challenge.id] ?? 'none'} · {save.career.best[challenge.id]?.distance?.toFixed(0) ?? 0} m</p>
                    <p class="text-sm text-muted">{medalTargets(challenge)}</p>
                    {#if !challengeUnlocked(save, challenge)}
                      <p class="text-sm text-amber">Complete the previous challenge to unlock.</p>
                    {/if}
                  </div>
                  <button
                    class="min-h-12 rounded-xl bg-moss px-4 py-2 disabled:opacity-50"
                    data-testid={`career-${challenge.id}`}
                    disabled={!challengeUnlocked(save, challenge)}
                    onclick={() => void startCareer(challenge.id)}
                  >
                    {save.career.completed.includes(challenge.id) ? 'Replay' : 'Start'}
                  </button>
                </div>
              </article>
            {/each}
          </section>
        {/each}
        <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" onclick={() => (screen = 'menu')}>Back</button>
      </div>
    </main>
  {/if}

  {#if screen === 'records'}
    <main class="absolute inset-0 z-10 overflow-auto bg-ridge px-4 py-6" data-testid="records-screen">
      <div class="mx-auto flex max-w-3xl flex-col gap-5">
        <h2 class="flex items-center gap-2 text-3xl font-semibold"><Icon name="records" size={28} /> Personal records</h2>
        <div class="flex flex-wrap gap-3">
          <label class="flex flex-col gap-1 text-sm">
            Biome
            <select class="min-h-12 rounded-xl bg-panel px-3" bind:value={recordBiome}>
              <option value="all">All</option>
              {#each Object.values(BIOMES) as biome}
                <option value={biome.id}>{biome.name}</option>
              {/each}
            </select>
          </label>
          <label class="flex flex-col gap-1 text-sm">
            Mode
            <select class="min-h-12 rounded-xl bg-panel px-3" bind:value={recordMode}>
              <option value="all">All</option>
              {#each Object.values(MODES) as mode}
                <option value={mode.id}>{mode.name}</option>
              {/each}
            </select>
          </label>
        </div>
        <section class="rounded-2xl bg-panel p-4" data-testid="stats-panel">
          <h3 class="text-xl">Local statistics</h3>
          <p class="mt-2 text-sm">Runs settled: {save.stats.totalRuns}</p>
          <p class="text-sm">Best flips: {save.stats.bestFlips}</p>
          <p class="text-sm">Best clean landings: {save.stats.bestCleanLandings}</p>
          <p class="text-sm">Best stunt chains: {save.stats.bestStuntChains}</p>
          <p class="text-sm">Local challenges saved: {save.customChallenges.length} / 8</p>
          <div class="mt-3 grid gap-2">
            {#each Object.values(VEHICLES) as vehicle}
              <p class="text-sm">{vehicle.name}: {save.mastery[vehicle.id]?.runs ?? 0} runs · best {(save.mastery[vehicle.id]?.bestDistance ?? 0).toFixed(0)} m</p>
            {/each}
          </div>
        </section>
        <ul class="grid gap-2">
          {#each recordRows() as row}
            <li class="rounded-xl bg-panel px-4 py-3 text-sm">
              {row.biome} · {row.mode}{row.vehicle ? ` · ${row.vehicle}` : ''}{row.gen && row.gen !== `g${GENERATOR_VERSION}` ? ` · ${row.gen}` : ''} — {row.bestDistance.toFixed(0)} m
              {#if row.bestTime != null} · {row.bestTime.toFixed(1)} s{/if}
              · {row.medal}
            </li>
          {:else}
            <li class="text-muted">No records yet.</li>
          {/each}
        </ul>
        <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" onclick={() => (screen = 'menu')}>Back</button>
      </div>
    </main>
  {/if}

  {#if screen === 'maps'}
    <main class="absolute inset-0 z-10 overflow-auto bg-ridge px-4 py-6" data-testid="maps-screen">
      <div class="mx-auto flex max-w-3xl flex-col gap-5">
        <h2 class="flex items-center gap-2 text-3xl font-semibold"><Icon name="maps" size={28} /> Maps & modes</h2>
        <section class="grid gap-3">
          {#each Object.values(BIOMES) as biome}
            <article class="rounded-2xl bg-panel p-4">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 class="flex items-center gap-2 text-xl"><Icon name={iconFor(BIOME_ICONS, biome.id, 'countryside')} /> {biome.name}</h3>
                  <p class="text-sm text-muted">{biome.blurb}</p>
                  <p class="mt-2 text-sm">Best: {(save.records[recordKey(biome.id, save.selectedMode, save.selectedVehicle)]?.bestDistance ?? save.records[recordKey(biome.id, save.selectedMode)]?.bestDistance ?? 0).toFixed(0)} m · Grip {Math.round(biome.grip * 100)}%</p>
                  {#if !save.unlockedBiomes.includes(biome.id)}
                    <p class="flex items-center gap-1 text-sm text-amber"><Icon name="lock" size={16} /> Unlocks at {biome.unlockDistance} m best distance</p>
                  {/if}
                </div>
                <button
                  class="min-h-12 rounded-xl bg-moss px-4 py-2 disabled:opacity-50"
                  data-testid={`map-${biome.id}`}
                  disabled={!save.unlockedBiomes.includes(biome.id)}
                  onclick={() => void chooseMap(biome.id, save.selectedMode)}
                >
                  {save.selectedBiome === biome.id ? 'Selected' : save.unlockedBiomes.includes(biome.id) ? 'Select' : 'Locked'}
                </button>
              </div>
            </article>
          {/each}
        </section>
        <section class="grid gap-3">
          <h3 class="text-xl">Mode</h3>
          {#each Object.values(MODES).filter((mode) => mode.id !== 'practice') as mode}
            <article class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-panel p-4">
              <div>
                <p class="flex items-center gap-2 text-lg"><Icon name={iconFor(MODE_ICONS, mode.id, 'adventure')} /> {mode.name}</p>
                <p class="text-sm text-muted">{mode.blurb}</p>
              </div>
              <button class="min-h-12 rounded-xl bg-moss px-4 py-2" data-testid={`mode-${mode.id}`} onclick={() => void chooseMap(save.selectedBiome, mode.id)}>
                {save.selectedMode === mode.id ? 'Selected' : 'Select'}
              </button>
            </article>
          {/each}
        </section>
        <button class="min-h-12 rounded-xl bg-amber px-4 py-3 font-semibold text-ridge" data-testid="maps-start" onclick={() => void persist({ ...save, selectedChallenge: null, selectedCustomId: null, selectedRotationDate: null, selectedWeeklyKey: null }).then(() => startRun())}>Drive selected map</button>
        <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" onclick={() => (screen = 'menu')}>Back</button>
      </div>
    </main>
  {/if}

  {#if screen === 'playing' || screen === 'paused'}
    <div class="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]" data-testid="hud">
      <div class="rounded-xl bg-ridge/75 px-3 py-2 text-sm shadow-lg">
        <p class="flex items-center gap-2"><Icon name="distance" size={16} /> Distance <strong data-testid="hud-distance">{hud.distance.toFixed(0)} m</strong></p>
        <p>Best {hud.bestDistance.toFixed(0)} m</p>
        <p class="flex items-center gap-2"><Icon name="speed" size={16} /> {hud.speedKph.toFixed(0)} km/h</p>
        <p class="flex items-center gap-2"><Icon name="coin" size={16} /> {hud.coins}</p>
        <p class="max-w-44 text-muted">{hud.surface} · {hud.objective}</p>
        {#if hud.mode !== 'adventure' && hud.mode !== 'practice'}
          <p class="flex items-center gap-2"><Icon name="timer" size={16} /> {hud.elapsed.toFixed(1)} s</p>
        {/if}
        {#if hud.stuntLabel}
          <p class="flex items-center gap-2 text-amber" data-testid="hud-stunt"><Icon name="combo" size={16} /> {hud.stuntLabel}</p>
        {/if}
        {#if hud.stuntChains > 0}
          <p class="flex items-center gap-2 text-amber"><Icon name="combo" size={16} /> Combo {hud.stuntChains}</p>
        {/if}
        {#if hud.ghostVisible}
          <p class="flex items-center gap-2 text-sand"><Icon name="ghost" size={16} /> Ghost</p>
        {/if}
      </div>
      <div class="min-w-36 rounded-xl bg-ridge/75 px-3 py-2 text-sm shadow-lg">
        <p class="mb-1 flex items-center gap-2"><Icon name="fuel" size={16} /> Fuel</p>
        <div class="h-3 overflow-hidden rounded-full bg-black/40">
          <div class="h-full bg-fuel" style={`width:${Math.max(0, (hud.fuel / hud.fuelCapacity) * 100)}%`}></div>
        </div>
        <p class="mt-1" data-testid="hud-fuel">{hud.fuel.toFixed(0)} / {hud.fuelCapacity.toFixed(0)}</p>
      </div>
      <button class="pointer-events-auto flex min-h-12 min-w-12 items-center justify-center rounded-xl bg-ridge/80 px-3 py-2" data-testid="pause-button" onclick={pauseGame} aria-label="Pause">
        <Icon name="pause" />
      </button>
    </div>
    {#if hud.stuntLabel && screen === 'playing'}
      <p class="pointer-events-none absolute top-24 left-1/2 z-10 -translate-x-1/2 rounded-xl bg-ridge/80 px-4 py-2 text-lg font-semibold text-amber" data-testid="score-popup">{hud.stuntLabel}</p>
    {/if}
    {#if hud.hint && screen === 'playing'}
      <div class="absolute top-[9.5rem] left-1/2 z-10 flex w-[min(92vw,28rem)] -translate-x-1/2 flex-col items-center gap-2">
        <p class="flex items-center justify-center gap-2 rounded-xl bg-ridge/85 px-4 py-2 text-center text-sm" data-testid="tutorial-hint"><Icon name={hud.hint.includes('ferry') ? 'ferry' : 'tutorial'} size={16} /> {hud.hint}</p>
        {#if !save.settings.tutorialSeen}
          <button class="pointer-events-auto min-h-12 rounded-xl bg-panel-2 px-4 py-2 text-sm" data-testid="tutorial-skip" onclick={() => void skipTutorial()}>Skip lesson</button>
        {/if}
      </div>
    {/if}
  {/if}

  {#if screen === 'playing'}
    <div class="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <button
        class={['flex items-center justify-center gap-2 rounded-2xl px-5 py-4 text-lg font-semibold', brakeHeld ? 'bg-danger' : 'bg-panel-2/90']}
        style={`min-height:${5 * save.settings.touchScale}rem; min-width:${6 * save.settings.touchScale}rem`}
        data-testid="brake-pedal"
        aria-label="Brake or reverse"
        onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setPedal('brake', true); }}
        onpointerup={() => setPedal('brake', false)}
        onpointercancel={() => setPedal('brake', false)}
        onpointerleave={() => setPedal('brake', false)}
      ><Icon name="brake" /> Brake</button>
      <p class="hidden pb-3 text-sm text-sand/80 sm:block">{CONTROL_LAYOUTS[save.settings.controlLayout].label} · Esc pause</p>
      <button
        class={['flex items-center justify-center gap-2 rounded-2xl px-5 py-4 text-lg font-semibold', throttleHeld ? 'bg-leaf' : 'bg-moss/90']}
        style={`min-height:${5 * save.settings.touchScale}rem; min-width:${6 * save.settings.touchScale}rem`}
        data-testid="gas-pedal"
        aria-label="Accelerate"
        onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setPedal('gas', true); }}
        onpointerup={() => setPedal('gas', false)}
        onpointercancel={() => setPedal('gas', false)}
        onpointerleave={() => setPedal('gas', false)}
      ><Icon name="gas" /> Gas</button>
    </div>
  {/if}

  {#if screen === 'paused'}
    <div class="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4" data-testid="pause-menu">
      <div class="w-full max-w-sm rounded-2xl bg-panel p-5 shadow-xl">
        <h2 class="mb-4 text-2xl font-semibold">Paused</h2>
        <div class="flex flex-col gap-3">
          <button class="min-h-12 rounded-xl bg-amber px-4 py-3 font-semibold text-ridge" data-testid="resume-button" onclick={resumeGame}>Resume</button>
          <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" data-testid="restart-button" onclick={restartRun}>Restart</button>
          <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" onclick={() => { game?.pause(); if (game) void persist(game.currentSave()); result = null; screen = save.selectedChallenge ? 'career' : 'menu'; }}>
            {save.selectedChallenge ? 'Career' : 'Main menu'}
          </button>
        </div>
      </div>
    </div>
  {/if}

  {#if screen === 'results' && result}
    <div class="absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-4" data-testid="results-screen">
      <div class="w-full max-w-md rounded-2xl bg-panel p-5 shadow-xl">
        <h2 class="text-2xl font-semibold">{result.reason === 'finish' ? 'Course complete' : result.practice ? 'Practice over' : 'Run over'}</h2>
        <p class="mt-1 text-muted">
          {result.practice ? 'Practice awards no currency.' : result.reason === 'fuel' ? 'The tank ran dry.' : result.reason === 'rollover' ? 'The vehicle rolled and could not recover.' : result.reason === 'finish' ? 'You reached the finish gate.' : 'The vehicle crashed.'}
        </p>
        {#if result.challengeId}
          <p class="mt-2 text-sm">{result.challengeComplete ? 'Challenge complete.' : 'Challenge not yet complete.'}</p>
          <p class="text-sm text-muted">{result.objectiveProgress}</p>
        {/if}
        <ul class="mt-4 space-y-1 text-sm">
          <li>Distance: {result.distance.toFixed(0)} m {result.newBest ? '· New best' : ''}</li>
          <li>Best: {result.bestDistance.toFixed(0)} m</li>
          {#if result.mode !== 'adventure' && result.mode !== 'practice'}
            <li class="flex items-center gap-2"><Icon name="medal" size={16} /> Time: {result.elapsed.toFixed(1)} s · Medal: {result.medal}</li>
          {/if}
          <li class="flex items-center gap-2"><Icon name="coin" size={16} /> Coins collected: {result.coinsCollected}</li>
          <li>Distance bonus: {result.distanceBonus}</li>
          <li>Airtime bonus: {result.airtimeBonus}</li>
          <li>Flip bonus: {result.flipBonus}</li>
          <li>Clean landing bonus: {result.landingBonus}</li>
          <li>Stunt chain bonus: {result.stuntBonus}</li>
          {#if result.careerBonus}
            <li>Career reward: {result.careerBonus}</li>
          {/if}
          {#if result.rotationBonus}
            <li>Daily reward: {result.rotationBonus}</li>
          {/if}
          {#if result.weeklyBonus}
            <li>Weekly reward: {result.weeklyBonus}</li>
          {/if}
          <li>Clean landings: {result.cleanLandings} · Flips: {result.flips} · Combos: {result.stuntChains} · Fuel left: {result.fuelLeft.toFixed(0)}</li>
          <li class="pt-2 text-lg">Awarded: <strong data-testid="results-award">{result.totalAward}</strong></li>
          <li>Currency: <span data-testid="results-currency">{save.currency}</span></li>
          {#if result.newAchievements.length}
            <li>Achievements: {result.newAchievements.join(', ')}</li>
          {/if}
        </ul>
        <div class="mt-5 flex flex-col gap-3">
          <button class="min-h-12 rounded-xl bg-amber px-4 py-3 font-semibold text-ridge" data-testid="results-retry" onclick={() => void startRun()}>Drive again</button>
          <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" data-testid="results-garage" onclick={() => (screen = 'garage')}>Garage</button>
          {#if nextChallenge(save)}
            <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" data-testid="results-next" onclick={() => void startCareer(nextChallenge(save)!.id)}>Next: {nextChallenge(save)?.name}</button>
          {/if}
          {#if result.challengeId}
            <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" onclick={() => { result = null; screen = 'career'; }}>Career</button>
          {/if}
          <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" onclick={() => { result = null; screen = 'menu'; }}>Main menu</button>
        </div>
      </div>
    </div>
  {/if}

  {#if screen === 'garage'}
    <main class="absolute inset-0 z-10 overflow-auto bg-ridge px-4 py-6" data-testid="garage-screen">
      <div class="mx-auto flex max-w-3xl flex-col gap-5">
        <div class="flex items-center justify-between gap-3">
          <h2 class="flex items-center gap-2 text-3xl font-semibold"><Icon name="garage" size={28} /> Garage</h2>
          <p class="flex items-center gap-2"><Icon name="coin" /> <strong data-testid="garage-currency">{save.currency}</strong></p>
        </div>
        <canvas bind:this={garageCanvas} class="h-64 w-full rounded-2xl bg-panel sm:h-72" data-testid="garage-preview"></canvas>
        <section class="grid gap-3 sm:grid-cols-2">
          {#each upgrades as item}
            <article class="rounded-2xl bg-panel p-4">
              <h3 class="flex items-center gap-2 text-xl"><Icon name={iconFor(UPGRADE_ICONS, item.id, 'engine')} /> {item.label}</h3>
              <p class="text-sm text-muted">{item.blurb}</p>
              <p class="mt-2">Level {save.upgrades[item.id]} / {UPGRADE_MAX_LEVEL}</p>
              <p class="text-sm text-muted" data-testid={`upgrade-preview-${item.id}`}>{upgradePreview(item.id)}</p>
              <button
                class="mt-3 min-h-12 w-full rounded-xl bg-amber px-4 py-2 font-semibold text-ridge disabled:cursor-not-allowed disabled:opacity-50"
                data-testid={`upgrade-${item.id}`}
                disabled={!canBuyUpgrade(save, item.id)}
                onclick={() => void purchase(item.id)}
              >
                {save.upgrades[item.id] >= UPGRADE_MAX_LEVEL ? 'Maxed' : `Upgrade · ${upgradeCost(item.id, save.upgrades[item.id])}`}
              </button>
            </article>
          {/each}
        </section>
        <section class="grid gap-3">
          <h3 class="text-xl">Tuning preset</h3>
          <div class="grid gap-3 sm:grid-cols-3">
            {#each Object.values(TUNING_PRESETS) as preset}
              <button
                class={['min-h-12 rounded-xl px-3 py-2 text-left', save.tuningPreset === preset.id ? 'bg-amber text-ridge' : 'bg-panel']}
                data-testid={`tuning-${preset.id}`}
                onclick={() => void chooseTuning(preset.id)}
              >
                <span class="block font-semibold">{preset.name}</span>
                <span class="block text-sm opacity-80">{preset.blurb}</span>
              </button>
            {/each}
          </div>
        </section>
        <section class="grid gap-3">
          <h3 class="text-xl">Vehicles</h3>
          {#each Object.values(VEHICLES) as vehicle}
            <article class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-panel p-4">
              <div>
                <p class="flex items-center gap-2 text-lg"><Icon name={iconFor(VEHICLE_ICONS, vehicle.id, 'jeep')} /> {vehicle.name}</p>
                <p class="text-sm text-muted">{vehicle.blurb}</p>
                <p class="text-sm text-muted">Speed {vehicle.maxSpeed.toFixed(1)} · Torque {vehicle.engineForce.toFixed(0)} · Grip {vehicle.frictionSlip.toFixed(1)}</p>
                <p class="text-sm text-muted">Clearance {(vehicle.wheelRadius + vehicle.suspensionRest).toFixed(2)} · Travel {vehicle.maxSuspensionTravel.toFixed(2)}</p>
                <p class="text-sm text-muted">{save.unlockedVehicles.includes(vehicle.id) ? 'Unlocked' : `Unlock · ${vehicle.unlockCost}`}</p>
                <p class="text-sm text-muted">Mastery runs: {save.mastery[vehicle.id]?.runs ?? 0}</p>
              </div>
              {#if save.unlockedVehicles.includes(vehicle.id)}
                <button class="min-h-12 rounded-xl bg-moss px-4 py-2" disabled={save.selectedVehicle === vehicle.id} onclick={() => void chooseVehicle(vehicle.id)}>
                  {save.selectedVehicle === vehicle.id ? 'Selected' : 'Select'}
                </button>
              {:else}
                <button class="flex min-h-12 items-center gap-2 rounded-xl bg-amber px-4 py-2 font-semibold text-ridge disabled:opacity-50" disabled={!canUnlockVehicle(save, vehicle.id)} onclick={() => void unlock(vehicle.id)}>
                  <Icon name="lock" size={16} /> Unlock
                </button>
              {/if}
            </article>
          {/each}
        </section>
        <section class="grid gap-3 sm:grid-cols-2">
          <div class="rounded-2xl bg-panel p-4">
            <h3 class="flex items-center gap-2 text-xl"><Icon name="paint" /> Paint</h3>
            <div class="mt-3 flex flex-wrap gap-2">
              {#each Object.values(PAINTS) as paint}
                <button
                  class="min-h-12 rounded-xl bg-panel-2 px-3 py-2 disabled:opacity-50"
                  disabled={!save.cosmetics.unlockedPaints.includes(paint.id) && !canBuyPaint(save, paint.id)}
                  onclick={() => void choosePaint(paint.id)}
                >
                  <span class="mr-2 inline-block h-4 w-4 rounded-full border border-white/30" style={`background:#${(paint.id === 'stock' ? VEHICLES[save.selectedVehicle].color : paint.color).toString(16).padStart(6, '0')}`}></span>
                  {save.cosmetics.paint === paint.id ? `${paint.name} · on` : save.cosmetics.unlockedPaints.includes(paint.id) ? paint.name : `${paint.name} · ${paint.cost}`}
                </button>
              {/each}
            </div>
          </div>
          <div class="rounded-2xl bg-panel p-4">
            <h3 class="flex items-center gap-2 text-xl"><Icon name="wheels" /> Wheels</h3>
            <div class="mt-3 flex flex-wrap gap-2">
              {#each Object.values(WHEEL_STYLES) as wheels}
                <button
                  class="min-h-12 rounded-xl bg-panel-2 px-3 py-2 disabled:opacity-50"
                  disabled={!save.cosmetics.unlockedWheels.includes(wheels.id) && !canBuyWheels(save, wheels.id)}
                  onclick={() => void chooseWheels(wheels.id)}
                >
                  {save.cosmetics.wheels === wheels.id ? `${wheels.name} · on` : save.cosmetics.unlockedWheels.includes(wheels.id) ? wheels.name : `${wheels.name} · ${wheels.cost}`}
                </button>
              {/each}
            </div>
          </div>
        </section>
        <section class="rounded-2xl bg-panel p-4">
          <h3 class="flex items-center gap-2 text-xl"><Icon name="trophy" /> Achievements</h3>
          <ul class="mt-2 space-y-1 text-sm">
            {#each ACHIEVEMENTS as item}
              <li class={['flex items-center gap-2', save.achievements.includes(item.id) ? 'text-leaf' : 'text-muted']}>
                <Icon name={save.achievements.includes(item.id) ? 'trophy' : 'lock'} size={14} />
                {item.name}: {item.blurb}
              </li>
            {/each}
          </ul>
        </section>
        <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" data-testid="garage-back" onclick={() => (screen = result ? 'results' : 'menu')}>Back</button>
      </div>
    </main>
  {/if}

  {#if screen === 'settings'}
    <main class="absolute inset-0 z-10 overflow-auto bg-ridge px-4 py-6" data-testid="settings-screen">
      <div class="mx-auto flex max-w-lg flex-col gap-5">
        <h2 class="flex items-center gap-2 text-3xl font-semibold"><Icon name="settings" size={28} /> Settings</h2>
        <label class="flex flex-col gap-2">
          <span class="flex items-center gap-2"><Icon name="audio" /> Master volume</span>
          <input type="range" min="0" max="1" step="0.05" value={save.settings.masterVolume} oninput={(e) => void updateSettings({ masterVolume: Number(e.currentTarget.value) })} />
        </label>
        <label class="flex flex-col gap-2">
          <span class="flex items-center gap-2"><Icon name="audio" /> Music volume</span>
          <input type="range" min="0" max="1" step="0.05" value={save.settings.musicVolume} oninput={(e) => void updateSettings({ musicVolume: Number(e.currentTarget.value) })} />
        </label>
        <label class="flex flex-col gap-2">
          <span class="flex items-center gap-2"><Icon name="audio" /> Effects volume</span>
          <input type="range" min="0" max="1" step="0.05" value={save.settings.effectsVolume} oninput={(e) => void updateSettings({ effectsVolume: Number(e.currentTarget.value) })} />
        </label>
        <label class="flex min-h-12 items-center gap-3">
          <input type="checkbox" checked={save.settings.mute} onchange={(e) => void updateSettings({ mute: e.currentTarget.checked })} />
          Mute
        </label>
        <label class="flex min-h-12 items-center gap-3">
          <input type="checkbox" checked={save.settings.cameraShake} onchange={(e) => void updateSettings({ cameraShake: e.currentTarget.checked })} />
          Camera shake
        </label>
        <label class="flex min-h-12 items-center gap-3">
          <input type="checkbox" checked={save.settings.reducedMotion} onchange={(e) => void updateSettings({ reducedMotion: e.currentTarget.checked })} />
          <span class="flex items-center gap-2"><Icon name="access" /> Reduced motion</span>
        </label>
        <label class="flex min-h-12 items-center gap-3">
          <input type="checkbox" checked={save.settings.adaptiveQuality} onchange={(e) => void updateSettings({ adaptiveQuality: e.currentTarget.checked })} />
          Adaptive graphics
        </label>
        <label class="flex flex-col gap-2">
          Control layout
          <select class="min-h-12 rounded-xl bg-panel px-3" value={save.settings.controlLayout} onchange={(e) => void updateSettings({ controlLayout: e.currentTarget.value as ControlLayout })}>
            <option value="standard">WASD / arrows</option>
            <option value="arrows">Arrows only</option>
          </select>
        </label>
        <label class="flex flex-col gap-2">
          Touch control size
          <input type="range" min="0.85" max="1.3" step="0.05" value={save.settings.touchScale} oninput={(e) => void updateSettings({ touchScale: Number(e.currentTarget.value) })} />
        </label>
        <label class="flex flex-col gap-2">
          <span class="flex items-center gap-2"><Icon name="graphics" /> Graphics quality</span>
          <select class="min-h-12 rounded-xl bg-panel px-3" value={save.settings.quality} onchange={(e) => void updateSettings({ quality: e.currentTarget.value as QualityPreset })}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
        <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" onclick={() => void updateSettings({ tutorialSeen: false, tutorialSkipped: false })}>Replay tutorial hints</button>
        {#if !confirmReset}
          <button class="min-h-12 rounded-xl bg-danger px-4 py-3" data-testid="reset-progress" onclick={() => (confirmReset = true)}>Reset progress</button>
        {:else}
          <div class="rounded-xl bg-panel p-4">
            <p>Reset currency, upgrades, unlocks, cosmetics, career, and records?</p>
            <div class="mt-3 flex gap-3">
              <button class="min-h-12 flex-1 rounded-xl bg-danger px-4" data-testid="confirm-reset" onclick={() => void resetProgress()}>Confirm reset</button>
              <button class="min-h-12 flex-1 rounded-xl bg-panel-2 px-4" onclick={() => (confirmReset = false)}>Cancel</button>
            </div>
          </div>
        {/if}
        <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" onclick={() => (screen = 'menu')}>Back</button>
      </div>
    </main>
  {/if}

  {#if screen === 'error'}
    <div class="absolute inset-0 z-30 flex items-center justify-center bg-ridge p-6" data-testid="error-screen">
      <div class="max-w-md rounded-2xl bg-panel p-5">
        <h2 class="text-2xl">Unable to start</h2>
        <p class="mt-2 text-muted">{errorMessage}</p>
        <button class="mt-4 min-h-12 rounded-xl bg-amber px-4 py-3 font-semibold text-ridge" onclick={() => (screen = 'menu')}>Back to menu</button>
      </div>
    </div>
  {/if}

  {#if portrait && (screen === 'playing' || screen === 'paused')}
    <div class="absolute inset-x-0 top-24 z-20 mx-auto w-[min(92vw,24rem)] rounded-xl bg-ridge/90 px-4 py-3 text-center text-sm" data-testid="rotate-hint">
      Landscape gives a wider view of the ridge. You can still drive in portrait.
    </div>
  {/if}

  {#if showPerf && perf && (screen === 'playing' || screen === 'paused')}
    <pre class="pointer-events-none absolute left-3 top-[11.5rem] z-20 rounded-lg bg-black/60 p-2 text-xs text-leaf sm:bottom-28 sm:top-auto" data-testid="perf-overlay">{`FPS ${perf.fps.toFixed(0)}
Frame ${perf.frameMs.toFixed(1)} ms
Draws ${perf.drawCalls}
Tris ${perf.triangles}
Chunks ${perf.chunks}
Bodies ${perf.bodies}
Quality ${perf.quality}`}</pre>
  {/if}
</div>
