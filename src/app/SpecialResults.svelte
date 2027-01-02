<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import { SPECIAL_ICONS } from './icons';
  import RivalPortrait from './RivalPortrait.svelte';
  import { PAINTS } from '../shared/config';
  import { bossById } from '../game/specials/bosses';
  import { BIOMES } from '../game/terrain/biomes';
  import { SPECIAL_COPY } from '../game/specials/boards';
  import type { RunResult } from '../shared/types';
  import type { SpecialResult } from '../game/specials/types';
  import UiButton from './ui/UiButton.svelte';

  let {
    run,
    special,
    currency,
    unlocks,
    onagain,
    onrematch,
    onboard,
    ongarage,
    onmenu,
  }: { run: RunResult; special: SpecialResult; currency: number; unlocks: Snippet; onagain: () => void; onrematch: (seed: number) => void; onboard: () => void; ongarage: () => void; onmenu: () => void } = $props();

  const boss = $derived(special.kind === 'boss' ? bossById(special.id) : null);
  const again = $derived({ boss: special.cleared ? 'Rematch' : 'Try again', elimination: 'New ridge', stunt: 'Another round', cargo: 'Deliver again', treasure: 'Go out again', arcade: 'Run again' }[special.kind]);
</script>

<div class="sr-dialog-scrim" data-testid="results-screen">
  <div class={['sr-results', special.cleared ? 'is-finish' : '', special.cleared && (special.kind === 'boss' || special.kind === 'elimination') ? 'is-win' : '']}>
    <header class="sr-results-head">
      <div>
        <p class="sr-kicker">{SPECIAL_COPY[special.kind].name} · {BIOMES[run.biome].name}</p>
        <h2 class="sr-heading" data-testid="results-heading">{special.headline}</h2>
        <p class="sr-muted">{special.title}</p>
      </div>
      <div class="sr-results-purse">
        <p>Earned <strong class="sr-num" data-testid="results-award">{special.coins}</strong></p>
        <p>Total <span class="sr-num" data-testid="results-currency">{currency}</span></p>
      </div>
    </header>

    <div class="sr-results-main">
      <div class="sr-special-verdict" data-testid="special-result">
        {#if boss}<span class="sr-special-boss"><RivalPortrait name={boss.name} color={`#${PAINTS[boss.paint].color.toString(16).padStart(6, '0')}`} personality="boss" caption={false} /></span>{/if}
        {#if special.grade}
          <p role="img" class={['sr-grade', `is-${special.grade.toLowerCase()}`]} aria-label={`Grade ${special.grade}`}>{special.grade}</p>
        {:else if special.stars != null}
          <p role="img" class="sr-stars is-large" aria-label={`${special.stars} of 3 stars`}>{#each [1, 2, 3] as star}<span class={star <= (special.stars ?? 0) ? 'is-on' : ''}><Icon name="mastery" size={boss ? 32 : 46} /></span>{/each}</p>
        {:else}
          <span class="sr-special-emblem"><Icon name={SPECIAL_ICONS[special.kind]} size={64} /></span>
        {/if}
        {#if special.newBest}<p class="sr-results-flag">New best</p>{/if}
        {#if special.best}<p class="sr-muted text-sm">{special.best}</p>{/if}
      </div>
    </div>

    <div class="sr-results-side">
      <dl class="sr-special-lines">
        {#each special.lines as line}<div><dt>{line.label}</dt><dd>{line.value}</dd></div>{/each}
      </dl>
      {#if special.quote}<blockquote class="sr-rival-quote"><p>{special.quote}</p></blockquote>{/if}
      <p class="sr-muted text-sm" data-testid="special-tip">{special.tip}</p>
    </div>

    {#if special.unlocked.length}
      <ul class="sr-results-achievements" data-testid="special-unlocked">
        {#each special.unlocked as name}<li><Icon name="paint" size={26} /> <span><small>New in the Garage</small>{name}</span></li>{/each}
      </ul>
    {/if}
    {@render unlocks()}

    <div class="sr-results-actions">
      <UiButton variant="primary" testid="results-retry" onclick={onagain}>{again}</UiButton>
      {#if special.seed != null}<UiButton testid="results-same-ridge" onclick={() => onrematch(special.seed!)}>Rematch, same ridge</UiButton>{/if}
      <UiButton testid="results-special" onclick={onboard}>{SPECIAL_COPY[special.kind].name}</UiButton>
      <UiButton testid="results-garage" onclick={ongarage}>Garage</UiButton>
      <UiButton testid="results-menu" onclick={onmenu}>Main menu</UiButton>
    </div>
  </div>
</div>
