<script lang="ts">
  import Icon from './Icon.svelte';
  import { SPECIAL_ICONS } from './icons';
  import type { SpecialHud } from '../game/specials/types';

  let { hud }: { hud: SpecialHud } = $props();
</script>

<section class={['sr-special-hud', hud.danger ? 'is-danger' : '']} data-testid="special-hud" aria-label={hud.title}>
  <span class="sr-special-icon"><Icon name={SPECIAL_ICONS[hud.kind]} size={24} /></span>
  <div class="sr-special-copy">
    <strong>{hud.title}</strong>
    <p data-testid="special-detail">{hud.detail}</p>
    {#if hud.meter}
      <div class={['sr-special-meter', `is-${hud.meter.tone}`]} role="meter" aria-label={hud.meter.label} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(hud.meter.value * 100)}>
        <span>{hud.meter.label}</span><i><b style={`width:${Math.round(hud.meter.value * 100)}%`}></b></i>
      </div>
    {/if}
  </div>
  {#if hud.pips}
    <p role="img" class="sr-pips" aria-label={`${hud.pips.label} ${hud.pips.have} of ${hud.pips.need}`} data-testid="special-pips" data-have={hud.pips.have}>
      {#each Array.from({ length: hud.pips.need }) as _, index}<span class={index < hud.pips.have ? 'is-have' : index >= hud.pips.need - hud.pips.lost ? 'is-lost' : ''}></span>{/each}
    </p>
  {/if}
  {#if hud.score != null}
    <p class="sr-special-score"><strong data-testid="special-score">{hud.score.toLocaleString('en')}</strong>{#if hud.combo > 1}<span>x{hud.combo}</span>{/if}</p>
  {/if}
  {#if hud.clock != null}
    <p class="sr-special-clock"><span>{hud.clockLabel}</span><strong data-testid="special-clock">{hud.clock.toFixed(hud.clock < 10 ? 1 : 0)}</strong></p>
  {/if}
</section>
