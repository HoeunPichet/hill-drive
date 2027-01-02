<script lang="ts">
  import type { Snippet } from 'svelte';
  import BiomeArt from '../BiomeArt.svelte';
  import Icon from '../Icon.svelte';
  import { SPECIAL_ICONS } from '../icons';
  import RivalPortrait from '../RivalPortrait.svelte';
  import ScreenHead from '../ui/ScreenHead.svelte';
  import UiButton from '../ui/UiButton.svelte';
  import { VEHICLES } from '../../shared/config';
  import type { SaveData, VehicleId } from '../../shared/types';
  import { SPECIAL_COPY, specialCards, vehicleTip } from '../../game/specials/boards';
  import { POWER_UPS, RACE_POWER_UPS, SOLO_POWER_UPS } from '../../game/specials/powerups';
  import type { SpecialKind } from '../../game/specials/types';

  let {
    save,
    kind,
    error,
    picture,
    onback,
    onstart,
    onvehicle,
  }: {
    save: SaveData;
    kind: SpecialKind;
    error: string | null;
    picture: Snippet<[VehicleId]>;
    onback: () => void;
    onstart: (kind: SpecialKind, id: string) => void;
    onvehicle: (id: VehicleId) => void;
  } = $props();

  const copy = $derived(SPECIAL_COPY[kind]);
  const cards = $derived(specialCards(save, kind));
  const items = $derived(kind === 'arcade' ? SOLO_POWER_UPS : kind === 'elimination' ? RACE_POWER_UPS : []);
  const verbs: Record<SpecialKind, [string, string]> = {
    boss: ['Race', 'Rematch'],
    elimination: ['Race', 'Race'],
    stunt: ['Enter', 'Enter again'],
    cargo: ['Take the job', 'Deliver again'],
    treasure: ['Set out', 'Supply trip'],
    arcade: ['Start', 'Start'],
  };
  const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
</script>

<main class="sr-screen" data-testid={`special-${kind}`}>
  <div class="sr-shell">
    <ScreenHead title={copy.name} kicker={copy.kicker} icon={SPECIAL_ICONS[kind]} {onback} />
    <ul class="sr-rules" data-testid="special-rules">
      {#each copy.rules as rule, index}<li><span>{index + 1}</span>{rule}</li>{/each}
    </ul>
    {#if items.length}
      <ul class="sr-item-list">
        {#each items as id}
          <li><span class="sr-item-chip" style={`--item:${hex(POWER_UPS[id].color)}`}><Icon name={id} size={20} /></span><span><strong>{POWER_UPS[id].name}</strong> {POWER_UPS[id].blurb}</span></li>
        {/each}
      </ul>
    {/if}
    <h3 class="sr-subhead">Vehicle <span class="sr-muted">{vehicleTip(save, kind)}</span></h3>
    <div class="sr-vehicle-strip is-tight" role="group" aria-label="Vehicle">
      {#each save.unlockedVehicles as id}
        <button class={['sr-vehicle-chip', save.selectedVehicle === id ? 'is-selected' : '']} aria-pressed={save.selectedVehicle === id} data-testid={`special-vehicle-${id}`} onclick={() => onvehicle(id)}>
          {@render picture(id)}
          <strong>{VEHICLES[id].name}</strong>
        </button>
      {/each}
    </div>
    {#if error}<p class="text-sm text-amber" role="alert">{error}</p>{/if}
    <div class="sr-contract-board">
      {#each cards as card (card.id)}
        <article class={['sr-contract sr-special', card.locked ? 'is-locked' : '']}>
          <BiomeArt biome={card.biome} />
          {#if card.color}<span class="sr-special-face"><RivalPortrait name={card.title} color={card.color} personality="boss" caption={false} /></span>{:else}<span class="sr-contract-mark"><Icon name={card.locked ? 'lock' : SPECIAL_ICONS[kind]} size={26} /></span>{/if}
          {#if card.done}<span class="sr-contract-stamp">{kind === 'boss' ? 'Beaten' : kind === 'elimination' ? 'Won' : kind === 'stunt' ? 'Gold' : kind === 'arcade' ? '1 km' : 'Done'}</span>{/if}
          <div>
            <p class="sr-kicker">{card.kicker}</p>
            <h3>{card.title}</h3>
            <p class="text-sm">{card.text}</p>
            {#if card.note}<p class="sr-special-note text-sm">{card.note}</p>{/if}
            {#if card.found}
              <ul class="sr-relics" aria-label="Relics">
                {#each card.found as relic}<li class={relic.have ? 'is-found' : ''}>{relic.have ? relic.name : 'Not found'}</li>{/each}
              </ul>
            {/if}
            {#if card.stars != null}
              <p role="img" class="sr-stars" aria-label={`${card.stars} of 3 stars`}>{#each [1, 2, 3] as star}<span class={star <= card.stars ? 'is-on' : ''}><Icon name="mastery" size={18} /></span>{/each}</p>
            {/if}
            {#if card.best}<p class="sr-special-best" data-testid={`special-best-${card.id}`}>{card.best}</p>{/if}
            <p class="sr-contract-pay"><Icon name="coin" size={17} /> {card.pay}</p>
          </div>
          <UiButton variant={card.done ? 'default' : 'primary'} block testid={`special-start-${card.id}`} disabled={Boolean(card.locked)} onclick={() => onstart(kind, card.id)}>
            {card.locked || verbs[kind][card.done ? 1 : 0]}
          </UiButton>
        </article>
      {/each}
    </div>
  </div>
</main>
