<script lang="ts">
  import Icon from '../Icon.svelte';
  import { joyRewards } from '../../game/joy/rewards';
  import type { JoyRewardId } from '../../game/joy/state';
  import type { SaveData } from '../../shared/types';

  let { save, only }: { save: SaveData; only?: JoyRewardId } = $props();

  const rows = $derived(joyRewards(save).filter((item) => !only || item.id === only));
  const COLORS: Record<JoyRewardId, string> = {
    'festival-moss': '#6b8e4a',
    'expedition-night-lid': '#4a5d80',
    'rival-ember-lid': '#d4532a',
    'legend-banner': '#e8b423',
  };
</script>

<section data-testid="joy-rewards">
  <h3 class="sr-subhead">{only ? 'Journey reward' : 'Earned by driving'}</h3>
  <ul class="sr-joy-rewards">
    {#each rows as reward (reward.id)}
      <li class={reward.owned ? 'is-owned' : ''} style={`--look:${COLORS[reward.id]}`}>
        <span class="sr-joy-swatch"><Icon name={reward.owned ? 'check' : reward.id === 'festival-moss' ? 'paint' : reward.id === 'legend-banner' ? 'flag' : 'opponent'} size={20} /></span>
        <span class="sr-plate-copy"><strong>{reward.name}</strong><span>{reward.owned ? 'Yours. Find it in the Garage.' : reward.how}</span></span>
        {#if !reward.owned && reward.need > 1}<span class="sr-num">{reward.have}/{reward.need}</span>{/if}
      </li>
    {/each}
  </ul>
</section>
