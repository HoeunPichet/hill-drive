<script lang="ts">
  let { name, color, personality }: { name: string; color: string; personality: string } = $props();
</script>

<figure class="sr-rival-portrait" aria-label={`${name}, ${personality}`}>
  <svg viewBox="0 0 72 72" aria-hidden="true">
    <rect width="72" height="72" fill="#101814"/>
    <path d="M8 70c4-16 14-24 28-24s24 8 28 24" fill={color}/>
    <circle cx="36" cy="30" r="15" fill={color}/>
    {#if personality === 'aggressive'}
      <path d="M22 16 36 6l14 10-6 4H28Z" fill="#e8b423"/>
      <path d="M24 30h24v5H24z" fill="#0c1411"/>
    {:else if personality === 'consistent'}
      <rect x="22" y="14" width="28" height="8" fill="#e8b423"/>
      <path d="M23 29h26v6H23z" fill="#0c1411"/>
      <circle cx="36" cy="32" r="2.2" fill="#f3ead4"/>
    {:else}
      <path d="M20 18c8-10 24-10 32 2l-6 3H26Z" fill="#e8b423"/>
      <path d="M22 28h18v6H22z" fill="#0c1411"/>
      <path d="M42 27h10v5H42z" fill="#0c1411"/>
    {/if}
  </svg>
  <figcaption>
    <strong>{name}</strong>
    <span>{personality}</span>
  </figcaption>
</figure>
