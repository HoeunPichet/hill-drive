<script lang="ts">
  import type { BiomeId } from '../shared/types';

  let { biome, locked = false }: { biome: BiomeId; locked?: boolean } = $props();

  const uid = $props.id();

  interface Scene {
    sky: [string, string];
    sun: string;
    far: string;
    mid: string;
    near: string;
    road: string;
    edge: string;
  }

  const SCENES: Record<BiomeId, Scene> = {
    countryside: { sky: ['#3584c6', '#d3ebf5'], sun: '#fff3cf', far: '#8fb9c4', mid: '#4f8f6c', near: '#3a7037', road: '#7a4e2c', edge: '#e8b423' },
    desert: { sky: ['#4f93b4', '#f7dca8'], sun: '#fff0c4', far: '#dba873', mid: '#c27f43', near: '#a8662f', road: '#d9a862', edge: '#fff0c4' },
    snow: { sky: ['#4a7cab', '#e6f0f7'], sun: '#ffffff', far: '#b5cadd', mid: '#dbe8f1', near: '#f4f8fa', road: '#9db3c4', edge: '#d4532a' },
    jungle: { sky: ['#1f6b73', '#bfe0bd'], sun: '#eef8cf', far: '#5c9c83', mid: '#2c6e48', near: '#174d2c', road: '#54401f', edge: '#e8b423' },
    volcanic: { sky: ['#2a1b25', '#d97b4c'], sun: '#ffb067', far: '#6d3c3c', mid: '#432a2e', near: '#281b1f', road: '#5c3a33', edge: '#ff7a3c' },
  };
  const scene = $derived(SCENES[biome]);

  const FAR: Record<BiomeId, string> = {
    countryside: 'M0 104 34 78l26 15 38-37 34 30 30-20 46 34 40-32 34 22 38-18v88H0Z',
    desert: 'M0 100h28l8-28h44l7 28h42l9-42h52l10 42h40l7-20h40l7 20h26v60H0Z',
    snow: 'M0 108 44 52l24 27 40-52 44 58 28-26 42 49 36-34 30 25 32-17v78H0Z',
    jungle: 'M0 96c22-22 46-22 64-4 18-26 48-28 70-4 20-24 54-22 72 2 22-20 46-16 60 2 20-12 38-8 54 4v64H0Z',
    volcanic: 'M0 112 62 84l46-52h34l50 56 44-16 84 42v46H0Z',
  };
</script>

<svg class={['sr-biome-art', locked ? 'is-locked' : '']} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color={scene.sky[0]} />
      <stop offset="0.72" stop-color={scene.sky[1]} />
    </linearGradient>
    <linearGradient id={`${uid}-haze`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color={scene.sky[1]} stop-opacity="0" />
      <stop offset="1" stop-color={scene.sky[1]} stop-opacity="0.75" />
    </linearGradient>
  </defs>
  <rect width="320" height="180" fill={`url(#${uid}-sky)`} />
  <circle cx="244" cy="44" r="26" fill={scene.sun} opacity="0.25" />
  <circle cx="244" cy="44" r="14" fill={scene.sun} />
  <path d={FAR[biome]} fill={scene.far} />
  {#if biome === 'snow'}
    <path d="m44 52 11 12-8-2-6 6-5-5-4 3Zm64-25 15 20-9-4-7 8-7-7-8 6Z" fill="#fff" />
  {:else if biome === 'volcanic'}
    <path d="M110 32h30l-7 9h-5l3 34-9-18-4 27-3-43h-4Z" fill="#ff8a3c" />
    <path d="M112 30c-12-9 2-16-8-27h40c-4 9 8 15-6 27Z" fill="#4a3038" opacity="0.7" />
  {/if}
  <rect y="60" width="320" height="64" fill={`url(#${uid}-haze)`} />
  <path d="M0 122c38-20 72-16 108-4 44 14 76-20 122-14 36 5 60 14 90 8v68H0Z" fill={scene.mid} />
  {#if biome === 'countryside' || biome === 'snow' || biome === 'jungle'}
    {#each [[22, 116, 1], [40, 112, 0.8], [56, 114, 1.15], [196, 108, 0.9], [214, 104, 1.2], [290, 110, 1.1], [306, 108, 0.85]] as [x, y, s]}
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <rect x="-1.6" y="0" width="3.2" height="8" fill="#3d2a18" />
        {#if biome === 'jungle'}
          <path d="M0-18c12 0 17 7 15 15-9 5-21 5-30 0-2-8 3-15 15-15Z" fill="#0f3d23" />
        {:else}
          <path d="m0-26 7 12H4l6 14h-20l6-14h-3Z" fill={biome === 'snow' ? '#4d6b78' : '#1f5a34'} />
          {#if biome === 'snow'}<path d="m0-26 7 12-4-2-3 3-3-3-4 2Z" fill="#fff" />{/if}
        {/if}
      </g>
    {/each}
  {:else if biome === 'desert'}
    {#each [[40, 116, 1], [284, 110, 1.2]] as [x, y, s]}
      <path transform={`translate(${x} ${y}) scale(${s})`} d="M-2 8v-30a3 3 0 0 1 6 0v12h4v-7a2 2 0 0 1 4 0v11H4V8Zm0-10h-8v-10a2 2 0 0 1 4 0v6h4Z" fill="#5c6b34" />
    {/each}
  {:else}
    <path d="m30 122 9-20 8 8 6-4 7 16Zm236-10 10-22 9 12 7-4 6 14Z" fill="#1c1216" />
  {/if}
  <path d="M0 152c60-22 104-10 150-10 56 0 104-26 170-20v58H0Z" fill={scene.near} />
  <path d="M0 180c40-18 96-20 146-24 66-5 116-24 174-26v14c-54 4-92 20-128 36Z" fill={scene.road} />
  <path d="M0 180c40-18 96-20 146-24 66-5 116-24 174-26" fill="none" stroke={scene.edge} stroke-width="1.6" stroke-dasharray="7 6" />
</svg>
