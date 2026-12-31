<script lang="ts">
  let { value, max, low = false, label }: { value: number; max: number; low?: boolean; label: string } = $props();
  const pct = $derived(Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100)));
</script>

<div class={['sr-meter', low ? 'is-low' : '']} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value)}>
  <span style={`width:${pct}%`}></span>
</div>
