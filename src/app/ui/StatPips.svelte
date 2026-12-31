<script lang="ts">
  let { value, max = 5, label }: { value: number; max?: number; label: string } = $props();
  const filled = $derived(Math.max(0, Math.min(max, Math.round(value))));
</script>

<div class="sr-pips" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={filled}>
  {#each Array.from({ length: max }, (_, i) => i) as i}
    <span class={['sr-pip', i < filled ? 'is-on' : '']}></span>
  {/each}
</div>
