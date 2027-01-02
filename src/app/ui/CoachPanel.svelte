<script lang="ts">
  import Icon from '../Icon.svelte';
  import type { CoachReport } from '../../game/uncharted/coach';

  let { report }: { report: CoachReport } = $props();

  const widest = $derived(Math.max(0.2, ...report.sectors.map((item) => Math.abs(item.delta))));
  const signed = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(2)} s`;
</script>

<section class="sr-coach" data-testid="results-coach" aria-label="Coach">
  <header><Icon name="ghost" size={22} /><p class="sr-kicker">Coach{report.total != null ? ` · ${signed(report.total)} against your best` : ''}</p></header>
  {#if report.sectors.length}
    <ol class="sr-coach-bars">
      {#each report.sectors as sector}
        <li class={[sector.delta <= 0 ? 'is-ahead' : 'is-behind', sector.from === report.from ? 'is-marked' : '']} title={`${Math.round(sector.from)} to ${Math.round(sector.to)} m`}>
          <i style={`--size:${Math.max(4, (Math.abs(sector.delta) / widest) * 100)}%`}></i>
          <span class="sr-only">{Math.round(sector.from)} to {Math.round(sector.to)} metres: {signed(sector.delta)}</span>
        </li>
      {/each}
    </ol>
  {/if}
  <p><strong>{report.title}</strong> <span class="sr-tag">{Math.round(report.from)} to {Math.round(report.to)} m</span></p>
  <p class="sr-coach-tip">{report.tip}</p>
  {#if report.praise}<p class="sr-coach-praise"><Icon name="check" size={15} /> {report.praise}</p>{/if}
</section>
