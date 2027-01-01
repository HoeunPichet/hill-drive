<script lang="ts">
  let {
    name,
    color,
    personality,
    suit = color,
    blurb = '',
    caption = true,
  }: { name: string; color: string; personality: string; suit?: string; blurb?: string; caption?: boolean } = $props();

  const uid = $props.id();
</script>

<figure class={['sr-portrait', caption ? '' : 'is-bare']} style={`--rival:${color}`} aria-label={`${name}, ${personality}`}>
  <svg viewBox="0 0 120 108" aria-hidden="true">
    <defs>
      <linearGradient id={`${uid}-shell`} x1="0" y1="0" x2="0.5" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0.38" />
        <stop offset="0.45" stop-color="#fff" stop-opacity="0" />
        <stop offset="1" stop-color="#000" stop-opacity="0.45" />
      </linearGradient>
      <linearGradient id={`${uid}-visor`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#5d7c8c" />
        <stop offset="0.4" stop-color="#16242c" />
        <stop offset="1" stop-color="#060a0c" />
      </linearGradient>
    </defs>
    <path d="M10 108c3-17 15-25 33-28h35c17 3 29 11 32 28Z" fill={suit} />
    <path d="M10 108c3-17 15-25 33-28h35c17 3 29 11 32 28Z" fill="#000" opacity="0.38" />
    <path d="M44 78h34l6 30H38Z" fill={suit} />
    <path d="M58 80h6v28h-6z" fill="#0c1411" opacity="0.55" />
    <path id={`${uid}-h`} d="M26 50C26 26 42 12 63 12c22 0 36 15 36 36v11c0 2-1 4-2 5l-7 15c-2 4-5 6-9 6H50c-5 0-9-2-12-6C31 71 26 62 26 50Z" fill={color} />
    {#if personality === 'aggressive'}
      <path d="M30 34C36 20 48 12 63 12l-3 9 12-7-4 9 12-5c-15 0-33 4-50 16Z" fill="#f0c43a" />
    {:else if personality === 'consistent'}
      <path d="M56 12h14l4 22H52Z" fill="#f3ead4" />
    {:else if personality === 'risk'}
      <path d="M27 42c12-4 22-14 27-29l9-1c-3 18-16 33-36 40Z" fill="#14181a" />
    {:else}
      <path d="M28 40c14-12 42-18 68-7l2 7c-24-9-50-5-71 8Z" fill="#f3ead4" opacity="0.85" />
    {/if}
    <path d="M26 50C26 26 42 12 63 12c22 0 36 15 36 36v11c0 2-1 4-2 5l-7 15c-2 4-5 6-9 6H50c-5 0-9-2-12-6C31 71 26 62 26 50Z" fill={`url(#${uid}-shell)`} />
    <path d="M45 42c0-4 3-7 7-7h40c4 3 6 8 7 14v6c0 4-3 7-7 7H60c-9 0-15-8-15-20Z" fill={`url(#${uid}-visor)`} />
    <path d="M52 38h22l-9 21h-6c-7-2-10-10-10-17 0-2 1-4 3-4Z" fill="#fff" opacity="0.14" />
    <path d="M72 68h20M74 73h16" stroke="#0c1411" stroke-width="2.4" stroke-linecap="round" opacity="0.7" />
  </svg>
  {#if caption}
    <figcaption>
      <strong>{name}</strong>
      <span>{personality === 'risk' ? 'risk taker' : personality}</span>
      {#if blurb}<small>{blurb}</small>{/if}
    </figcaption>
  {/if}
</figure>
