<script lang="ts">
  let { compact = false }: { compact?: boolean } = $props();
</script>

<div class={['sr-logo', compact ? 'is-compact' : '']} aria-hidden="true">
  <svg class="sr-logo-mark" viewBox="0 0 72 56" fill="none">
    <path d="M6 8h22l-5 8H6V8Zm28 0h22l-5 8H34V8Z" fill="#e8b423"/>
    <path d="M8 42 24 16l10 12 12-18 18 32H8Z" fill="#2f7a48"/>
    <path d="M8 42h56v6H8z" fill="#6a4630"/>
    <path d="M18 40h34l-3-9H24l-6 9Z" fill="#e8b423"/>
    <circle cx="26" cy="44" r="3.4" fill="#141816"/>
    <circle cx="44" cy="44" r="3.4" fill="#141816"/>
  </svg>
  {#if !compact}
    <div class="sr-logo-type">
      <span class="sr-logo-kicker">Odyssey Plate Motorsport</span>
      <strong>Summit Rush</strong>
    </div>
  {/if}
</div>
