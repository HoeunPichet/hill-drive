<script lang="ts">
  let { compact = false }: { compact?: boolean } = $props();
</script>

<div class={['sr-logo', compact ? 'is-compact' : '']} aria-hidden="true">
  <svg class="sr-logo-mark" viewBox="0 0 72 56" fill="none">
    <path d="M2 50 26 12l9 13 11-19 24 44H54L45 33l-5 9-6-8-10 16Z" fill="#e8b423" />
    <path d="m46 6 9 17-7-3-4 5-4-7Z" fill="#f3ead4" />
    <path d="M30 50c8-1 12-5 14-11 3 5 6 8 10 11Z" fill="#d4532a" />
  </svg>
  {#if !compact}
    <div class="sr-logo-type">
      <strong><span>Summit</span> Rush</strong>
      <span class="sr-logo-kicker">Hill climb racing</span>
    </div>
  {/if}
</div>
