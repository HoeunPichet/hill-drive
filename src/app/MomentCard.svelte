<script lang="ts">
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';
  import type { LegendaryMoment, MomentKind } from '../game/joy/state';

  let { moments }: { moments: LegendaryMoment[] } = $props();

  const ICONS: Record<MomentKind, IconName> = {
    'clean-landing': 'check',
    recovery: 'revival',
    overtake: 'race',
    'close-finish': 'flag',
    'stunt-combo': 'combo',
    'big-air': 'adventure',
    'goal-streak': 'medal',
    'near-miss': 'revival',
    'perfect-landing': 'check',
    'spectacular-jump': 'adventure',
  };
</script>

<section class="sr-moments" data-testid="results-moments">
  <p class="sr-kicker">Moments of this run</p>
  <ol>
    {#each moments as moment}
      <li class={`is-${moment.kind}`}><Icon name={ICONS[moment.kind]} size={20} /><strong>{moment.label}</strong><span class="sr-num">{moment.distance.toFixed(0)} m</span></li>
    {/each}
  </ol>
</section>
