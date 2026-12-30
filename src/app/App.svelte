<script lang="ts">
  import { onMount } from 'svelte';
  import type { Game } from '../game/core/Game';
  import { GAME_TITLE, UPGRADE_MAX_LEVEL, VEHICLES, upgradeCost } from '../shared/config';
  import type {
    HudSnapshot,
    PerfSnapshot,
    QualityPreset,
    RunResult,
    SaveData,
    ScreenId,
    UpgradeId,
    VehicleId,
  } from '../shared/types';
  import { buyUpgrade, canBuyUpgrade, canUnlockVehicle, selectVehicle, settleRun, unlockVehicle } from '../game/gameplay/economy';
  import { createSaveStore, type SaveStore } from '../storage/save';
  import { defaultSave } from '../storage/schema';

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
  });
  let perf = $state<PerfSnapshot | null>(null);
  let result = $state<RunResult | null>(null);
  let canvas: HTMLCanvasElement | undefined = $state();
  let game: Game | null = null;
  let throttleHeld = $state(false);
  let brakeHeld = $state(false);
  let confirmReset = $state(false);
  let portrait = $state(false);
  const showPerf = import.meta.env.DEV;

  const upgrades: { id: UpgradeId; label: string; blurb: string }[] = [
    { id: 'engine', label: 'Engine', blurb: 'Stronger pull on climbs' },
    { id: 'grip', label: 'Grip', blurb: 'More traction on dirt' },
    { id: 'suspension', label: 'Suspension', blurb: 'Softer landings' },
    { id: 'fuel', label: 'Fuel tank', blurb: 'Longer runs' },
  ];

  function updatePortrait() {
    portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
  }

  async function persist(next: SaveData) {
    save = next;
    if (!store) return;
    try {
      await store.save(next);
    } catch {
      persistWarning = 'Could not write the local save. Progress may not survive a reload.';
    }
  }

  async function boot() {
    store = await createSaveStore();
    persistWarning = store.warning;
    save = await store.load();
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
    await ensureGame();
    if (!game) return;
    game.applySave(save);
    game.restart();
    screen = 'playing';
  }

  function pauseGame() {
    game?.pause();
    throttleHeld = false;
    brakeHeld = false;
    game?.setTouch(false, false);
    screen = 'paused';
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
    const next = settleRun(save, runResult.runId, runResult.totalAward, runResult.distance);
    await persist(next);
    screen = 'results';
  }

  async function purchase(id: UpgradeId) {
    const next = buyUpgrade(save, id);
    if (next !== save) await persist(next);
  }

  async function unlock(id: VehicleId) {
    const next = unlockVehicle(save, id);
    if (next !== save) await persist(next);
  }

  async function chooseVehicle(id: VehicleId) {
    const next = selectVehicle(save, id);
    if (next !== save) await persist(next);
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
    game?.applySave(fresh);
  }

  function setPedal(kind: 'gas' | 'brake', held: boolean) {
    if (kind === 'gas') throttleHeld = held;
    else brakeHeld = held;
    game?.setTouch(throttleHeld, brakeHeld);
  }

  onMount(() => {
    updatePortrait();
    window.addEventListener('resize', updatePortrait);
    void boot();
    return () => {
      window.removeEventListener('resize', updatePortrait);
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
      screen === 'menu' || screen === 'boot' || screen === 'garage' || screen === 'settings' ? 'opacity-0' : '',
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
    <main class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-[radial-gradient(circle_at_top,#3d6b48,transparent_42%),linear-gradient(#1b2a1c,#243326)] px-5" data-testid="main-menu">
      <p class="text-sm uppercase tracking-[0.28em] text-leaf">Countryside hill climb</p>
      <h1 class="font-display text-5xl font-bold tracking-tight text-amber sm:text-6xl">{GAME_TITLE}</h1>
      <p class="max-w-md text-center text-muted">Climb, jump, and stretch every litre of fuel. Best distance: {save.bestDistance.toFixed(0)} m</p>
      <div class="flex w-full max-w-sm flex-col gap-3">
        <button class="min-h-12 rounded-xl bg-amber px-5 py-3 text-lg font-semibold text-ridge" data-testid="start-run" onclick={() => void startRun()}>Start run</button>
        <button class="min-h-12 rounded-xl bg-panel-2 px-5 py-3 text-lg" data-testid="open-garage" onclick={() => (screen = 'garage')}>Garage</button>
        <button class="min-h-12 rounded-xl bg-panel-2 px-5 py-3 text-lg" data-testid="open-settings" onclick={() => (screen = 'settings')}>Settings</button>
      </div>
      <p class="text-sm text-muted">Currency: <span data-testid="menu-currency">{save.currency}</span></p>
    </main>
  {/if}

  {#if screen === 'playing' || screen === 'paused'}
    <div class="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]" data-testid="hud">
      <div class="rounded-xl bg-ridge/75 px-3 py-2 text-sm shadow-lg">
        <p>Distance <strong data-testid="hud-distance">{hud.distance.toFixed(0)} m</strong></p>
        <p>Speed {hud.speedKph.toFixed(0)} km/h</p>
        <p>Coins {hud.coins}</p>
      </div>
      <div class="min-w-36 rounded-xl bg-ridge/75 px-3 py-2 text-sm shadow-lg">
        <p class="mb-1">Fuel</p>
        <div class="h-3 overflow-hidden rounded-full bg-black/40">
          <div class="h-full bg-fuel" style={`width:${Math.max(0, (hud.fuel / hud.fuelCapacity) * 100)}%`}></div>
        </div>
        <p class="mt-1" data-testid="hud-fuel">{hud.fuel.toFixed(0)} / {hud.fuelCapacity.toFixed(0)}</p>
      </div>
      <button class="pointer-events-auto min-h-12 min-w-12 rounded-xl bg-ridge/80 px-3 py-2" data-testid="pause-button" onclick={pauseGame} aria-label="Pause">Pause</button>
    </div>
  {/if}

  {#if screen === 'playing'}
    <div class="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <button
        class={['min-h-20 min-w-24 rounded-2xl px-5 py-4 text-lg font-semibold', brakeHeld ? 'bg-danger' : 'bg-panel-2/90']}
        data-testid="brake-pedal"
        aria-label="Brake or reverse"
        onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setPedal('brake', true); }}
        onpointerup={() => setPedal('brake', false)}
        onpointercancel={() => setPedal('brake', false)}
      >Brake</button>
      <p class="hidden pb-3 text-sm text-sand/80 sm:block">A / Left brake · D / Right gas · Esc pause</p>
      <button
        class={['min-h-20 min-w-24 rounded-2xl px-5 py-4 text-lg font-semibold', throttleHeld ? 'bg-leaf' : 'bg-moss/90']}
        data-testid="gas-pedal"
        aria-label="Accelerate"
        onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setPedal('gas', true); }}
        onpointerup={() => setPedal('gas', false)}
        onpointercancel={() => setPedal('gas', false)}
      >Gas</button>
    </div>
  {/if}

  {#if screen === 'paused'}
    <div class="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4" data-testid="pause-menu">
      <div class="w-full max-w-sm rounded-2xl bg-panel p-5 shadow-xl">
        <h2 class="mb-4 text-2xl font-semibold">Paused</h2>
        <div class="flex flex-col gap-3">
          <button class="min-h-12 rounded-xl bg-amber px-4 py-3 font-semibold text-ridge" data-testid="resume-button" onclick={resumeGame}>Resume</button>
          <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" data-testid="restart-button" onclick={restartRun}>Restart</button>
          <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" onclick={() => { game?.pause(); result = null; screen = 'menu'; }}>Main menu</button>
        </div>
      </div>
    </div>
  {/if}

  {#if screen === 'results' && result}
    <div class="absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-4" data-testid="results-screen">
      <div class="w-full max-w-md rounded-2xl bg-panel p-5 shadow-xl">
        <h2 class="text-2xl font-semibold">Run over</h2>
        <p class="mt-1 text-muted">
          {result.reason === 'fuel' ? 'The tank ran dry.' : result.reason === 'rollover' ? 'The vehicle rolled and could not recover.' : 'The vehicle crashed.'}
        </p>
        <ul class="mt-4 space-y-1 text-sm">
          <li>Distance: {result.distance.toFixed(0)} m {result.newBest ? '· New best' : ''}</li>
          <li>Coins collected: {result.coinsCollected}</li>
          <li>Distance bonus: {result.distanceBonus}</li>
          <li>Airtime bonus: {result.airtimeBonus}</li>
          <li>Flip bonus: {result.flipBonus}</li>
          <li class="pt-2 text-lg">Awarded: <strong data-testid="results-award">{result.totalAward}</strong></li>
          <li>Currency: <span data-testid="results-currency">{save.currency}</span></li>
        </ul>
        <div class="mt-5 flex flex-col gap-3">
          <button class="min-h-12 rounded-xl bg-amber px-4 py-3 font-semibold text-ridge" data-testid="results-retry" onclick={() => void startRun()}>Drive again</button>
          <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" data-testid="results-garage" onclick={() => (screen = 'garage')}>Garage</button>
          <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" onclick={() => { result = null; screen = 'menu'; }}>Main menu</button>
        </div>
      </div>
    </div>
  {/if}

  {#if screen === 'garage'}
    <main class="absolute inset-0 z-10 overflow-auto bg-ridge px-4 py-6" data-testid="garage-screen">
      <div class="mx-auto flex max-w-3xl flex-col gap-5">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-3xl font-semibold">Garage</h2>
          <p>Currency: <strong data-testid="garage-currency">{save.currency}</strong></p>
        </div>
        <section class="grid gap-3 sm:grid-cols-2">
          {#each upgrades as item}
            <article class="rounded-2xl bg-panel p-4">
              <h3 class="text-xl">{item.label}</h3>
              <p class="text-sm text-muted">{item.blurb}</p>
              <p class="mt-2">Level {save.upgrades[item.id]} / {UPGRADE_MAX_LEVEL}</p>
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
          <h3 class="text-xl">Vehicles</h3>
          {#each Object.values(VEHICLES) as vehicle}
            <article class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-panel p-4">
              <div>
                <p class="text-lg">{vehicle.name}</p>
                <p class="text-sm text-muted">{save.unlockedVehicles.includes(vehicle.id) ? 'Unlocked' : `Unlock · ${vehicle.unlockCost}`}</p>
              </div>
              {#if save.unlockedVehicles.includes(vehicle.id)}
                <button class="min-h-12 rounded-xl bg-moss px-4 py-2" disabled={save.selectedVehicle === vehicle.id} onclick={() => void chooseVehicle(vehicle.id)}>
                  {save.selectedVehicle === vehicle.id ? 'Selected' : 'Select'}
                </button>
              {:else}
                <button class="min-h-12 rounded-xl bg-amber px-4 py-2 font-semibold text-ridge disabled:opacity-50" disabled={!canUnlockVehicle(save, vehicle.id)} onclick={() => void unlock(vehicle.id)}>
                  Unlock
                </button>
              {/if}
            </article>
          {/each}
        </section>
        <button class="min-h-12 rounded-xl bg-panel-2 px-4 py-3" data-testid="garage-back" onclick={() => (screen = result ? 'results' : 'menu')}>Back</button>
      </div>
    </main>
  {/if}

  {#if screen === 'settings'}
    <main class="absolute inset-0 z-10 overflow-auto bg-ridge px-4 py-6" data-testid="settings-screen">
      <div class="mx-auto flex max-w-lg flex-col gap-5">
        <h2 class="text-3xl font-semibold">Settings</h2>
        <label class="flex flex-col gap-2">
          Master volume
          <input type="range" min="0" max="1" step="0.05" value={save.settings.masterVolume} oninput={(e) => void updateSettings({ masterVolume: Number(e.currentTarget.value) })} />
        </label>
        <label class="flex min-h-12 items-center gap-3">
          <input type="checkbox" checked={save.settings.mute} onchange={(e) => void updateSettings({ mute: e.currentTarget.checked })} />
          Mute
        </label>
        <label class="flex flex-col gap-2">
          Graphics quality
          <select class="min-h-12 rounded-xl bg-panel px-3" value={save.settings.quality} onchange={(e) => void updateSettings({ quality: e.currentTarget.value as QualityPreset })}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
        {#if !confirmReset}
          <button class="min-h-12 rounded-xl bg-danger px-4 py-3" data-testid="reset-progress" onclick={() => (confirmReset = true)}>Reset progress</button>
        {:else}
          <div class="rounded-xl bg-panel p-4">
            <p>Reset currency, upgrades, unlocks, and records?</p>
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
    <pre class="pointer-events-none absolute bottom-28 left-3 z-20 rounded-lg bg-black/60 p-2 text-xs text-leaf" data-testid="perf-overlay">{`FPS ${perf.fps.toFixed(0)}
Frame ${perf.frameMs.toFixed(1)} ms
Draws ${perf.drawCalls}
Tris ${perf.triangles}
Chunks ${perf.chunks}
Bodies ${perf.bodies}`}</pre>
  {/if}
</div>
