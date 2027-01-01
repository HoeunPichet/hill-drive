<script lang="ts">
  import BiomeArt from '../BiomeArt.svelte';
  import Icon from '../Icon.svelte';
  import ScreenHead from '../ui/ScreenHead.svelte';
  import UiButton from '../ui/UiButton.svelte';
  import JoyRewards from './JoyRewards.svelte';
  import { VEHICLES } from '../../shared/config';
  import type { SaveData } from '../../shared/types';
  import {
    EXPEDITION_BOLD_BONUS,
    EXPEDITION_STAGES,
    currentExpeditionStage,
    expeditionFinishCoins,
    routeAvailable,
    routeBiome,
    type ExpeditionRoute,
  } from '../../game/joy/expedition';
  import { MODES } from '../../game/modes/modes';
  import { BIOMES } from '../../game/terrain/biomes';

  let {
    save,
    onback,
    onbegin,
    onroute,
    onabandon,
  }: { save: SaveData; onback: () => void; onbegin: () => void; onroute: (route: ExpeditionRoute) => void; onabandon: () => void } = $props();

  let confirmAbandon = $state(false);
  const trip = $derived(save.joy.expedition);
  const stage = $derived(trip.active ? currentExpeditionStage(save) : null);
  const reached = $derived(trip.active ? trip.stageIndex : trip.completed ? EXPEDITION_STAGES.length : 0);
  const vehicle = $derived(VEHICLES[trip.active ? trip.vehicleId : save.selectedVehicle]);

  /** Camps on the mountain, one for each stage, then the summit flag. */
  const CAMPS = [
    [120, 150],
    [356, 113],
    [596, 73],
    [806, 31],
  ] as const;
  const TRAIL = ['M120 236C190 262 250 236 268 212S320 196 356 176', 'M356 176c60 24 110 6 128-20s66-26 112-44', 'M596 112c56 20 92 0 112-22s60-24 98-46'];
</script>

<main class="sr-screen" data-testid="expedition-screen">
  <div class="sr-shell">
    <ScreenHead title="Expedition" kicker={trip.active ? `Stage ${trip.stageIndex + 1} of 3 · ${vehicle.name}` : 'Three stages to the summit'} icon="expedition" {onback} />

    <figure class="sr-trek" aria-label={`${reached} of 3 stages finished`}>
      <svg viewBox="0 0 900 190" aria-hidden="true">
        <defs>
          <linearGradient id="trek-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b3a4d" /><stop offset="0.75" stop-color="#d98a4c" /><stop offset="1" stop-color="#f0c27a" /></linearGradient>
        </defs>
        <rect width="900" height="300" fill="url(#trek-sky)" />
        <circle cx="250" cy="52" r="24" fill="#ffe3a8" />
        <g transform="translate(0 4) scale(1 0.62)">
        <path d="M0 210 90 158l70 30 110-74 96 62 120-92 84 46 90-78 78 40 92-70 70 54v224H0Z" fill="#7a5a5c" opacity="0.7" />
        <path d="M0 262c90-34 170-22 250-50s150-10 232-52 150-30 226-78 90-44 110-50l82 62v206H0Z" fill="#33503f" />
        <path d="m690 92 118-62 92 72v40c-50-26-92-22-120-40s-60 4-90-10Z" fill="#e9f1f5" />
        <path d="M0 290c120-30 260-10 400-34s300-12 500-44v88H0Z" fill="#1c3227" />
        {#each TRAIL as path, index}
          <path d={path} fill="none" stroke={index < reached ? '#ffcf3f' : '#f3ead4'} stroke-width={index < reached ? 7 : 4} stroke-linecap="round" stroke-dasharray={index < reached ? undefined : '3 12'} />
        {/each}
        </g>
        {#each CAMPS as [x, y], index}
          {#if index === 3}
            <path d={`M${x - 2} ${y}v-36h5V${y}Zm5-36h30l-9 9 9 9h-30Z`} fill={reached === 3 ? '#ffcf3f' : '#f3ead4'} />
          {:else}
            <g transform={`translate(${x} ${y})`}>
              {#if trip.active && index === reached}<circle r="27" fill="none" stroke="#ffcf3f" stroke-width="3" class="sr-trek-pulse" />{/if}
              <path d="M0-20 20 0 0 20-20 0Z" fill={index < reached ? '#ffcf3f' : index === reached && trip.active ? '#fff' : '#0c1411'} stroke="#0c1411" stroke-width="3" />
              <text y="7" text-anchor="middle" fill={index <= reached && (trip.active || index < reached) ? '#0c1411' : '#f3ead4'}>{index + 1}</text>
            </g>
          {/if}
        {/each}
      </svg>
      <figcaption>
        {#each EXPEDITION_STAGES as item, index}
          <span class={[index < reached ? 'is-done' : '', trip.active && index === reached ? 'is-now' : '']}>{#if index < reached}<Icon name="check" size={15} />{/if} {item.title}</span>
        {/each}
      </figcaption>
    </figure>

    {#if stage}
      <div class="sr-route-pair is-three">
        {#each stage.routes as route (route.id)}
          <article class={['sr-route', `is-${route.id}`]}>
            <BiomeArt biome={routeBiome(save, route)} />
            <div class="sr-route-copy">
              <p class="sr-kicker">{route.difficulty} · {MODES[route.mode].name} · {BIOMES[routeBiome(save, route)].name}</p>
              <h3>{route.title}</h3>
              <p>{route.blurb}</p>
              {#if routeBiome(save, route) !== route.biome}<p class="sr-muted text-sm">{BIOMES[route.biome].name} is still locked, so this stage runs on {BIOMES[routeBiome(save, route)].name}.</p>{/if}
            </div>
            <ul class="sr-route-pay">
              <li><Icon name="coin" size={17} /> <strong class="sr-num">{route.coins}</strong> now</li>
              {#if route.id === 'bold'}<li><Icon name="flag" size={17} /> <strong class="sr-num">+{EXPEDITION_BOLD_BONUS}</strong> at the summit</li>{/if}
              {#if route.id === 'explore'}<li><Icon name="maps" size={17} /> Discovery route</li>{/if}
            </ul>
            <UiButton variant={route.id === 'bold' ? 'primary' : 'default'} block testid={`expedition-route-${route.id}`} disabled={!routeAvailable(save, route)} onclick={() => onroute(route)}>{routeAvailable(save, route) ? 'Take this route' : 'Vehicle locked'}</UiButton>
            <p class="sr-muted text-sm">Risk: {route.id === 'safe' ? 'Low' : route.id === 'bold' ? 'High' : 'Medium'} · Reward: {route.coins} coins</p>
          </article>
        {/each}
      </div>
      <p class="sr-muted">Summit purse so far: <strong class="sr-num">{expeditionFinishCoins(trip.bolds)}</strong> coins. A run that falls short costs nothing. Try it again or take another route.</p>
      <div class="sr-route-exit">
        <UiButton testid="expedition-exit" onclick={onback}>Leave for now</UiButton>
        {#if confirmAbandon}
          <UiButton variant="danger" testid="expedition-abandon-confirm" onclick={() => { confirmAbandon = false; onabandon(); }}>End this Expedition</UiButton>
          <UiButton onclick={() => (confirmAbandon = false)}>Keep going</UiButton>
        {:else}
          <UiButton variant="ghost" testid="expedition-abandon" onclick={() => (confirmAbandon = true)}>End Expedition</UiButton>
        {/if}
      </div>
    {:else}
      <section class="sr-trek-start">
        <div>
          <h3 class="sr-subhead">{trip.completed ? 'You reached the summit' : 'How it works'}</h3>
          <p>
            {trip.completed
              ? 'Every Expedition uses new ground, and a trip of three bold routes pays the most.'
              : 'Each stage offers three routes: a calm one, a harder one that pays more, and an exploration line. Your progress is kept between stages, so you can stop at any camp.'}
          </p>
          <p class="sr-muted">{vehicle.name} makes the whole trip. Pick another one in the Garage first if you like.</p>
        </div>
        <UiButton variant="primary" testid="expedition-start" onclick={onbegin}>{trip.completed ? 'Start a new Expedition' : 'Begin Expedition'}</UiButton>
      </section>
      <JoyRewards {save} only="expedition-night-lid" />
    {/if}
  </div>
</main>
