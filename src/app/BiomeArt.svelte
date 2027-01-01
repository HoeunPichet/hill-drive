<script lang="ts">
  import type { BiomeId } from '../shared/types';

  let { biome, locked = false }: { biome: BiomeId; locked?: boolean } = $props();
</script>

<svg class={['sr-biome-art', locked ? 'is-locked' : '']} viewBox="0 0 320 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  {#if biome === 'countryside'}
    <rect width="320" height="140" fill="#7eb7dc"/>
    <path d="M0 92 48 48l36 28 40-46 52 62 44-30 100 78H0Z" fill="#3f7a3a"/>
    <path d="M0 108c40-18 70-8 110 0 50 10 90-16 140-8 30 4 50 10 70 16v24H0Z" fill="#6a4630"/>
    <path d="M28 108h18l-4-22h-8Z" fill="#2f7a3c"/>
    <rect x="35" y="108" width="4" height="14" fill="#6b4423"/>
    <path d="M250 104h22l-5-26h-10Z" fill="#2f7a3c"/>
    <rect x="259" y="104" width="4" height="16" fill="#6b4423"/>
  {:else if biome === 'desert'}
    <rect width="320" height="140" fill="#e2a15a"/>
    <circle cx="250" cy="32" r="16" fill="#f3d7a1"/>
    <path d="M0 96c40-28 70-10 110 0 36 8 70-22 120-8 30 8 60 4 90 16v36H0Z" fill="#c4a15a"/>
    <path d="M0 118c50-16 90 4 140-2 48-6 90 8 180 4v20H0Z" fill="#b07a3c"/>
    <path d="M70 108c8-18 10-18 18 0" fill="none" stroke="#8a6232" stroke-width="3"/>
  {:else if biome === 'snow'}
    <rect width="320" height="140" fill="#9bb4c9"/>
    <path d="M0 88 60 36l40 30 46-40 58 62 40-22 76 74H0Z" fill="#d7e4ee"/>
    <path d="M0 112c46-10 80 8 130 2 52-6 90 10 190 6v20H0Z" fill="#8ea0ad"/>
    <path d="M40 70h8M36 74h16M40 78h8" stroke="#eef5f8" stroke-width="2"/>
  {:else if biome === 'jungle'}
    <rect width="320" height="140" fill="#4f8f78"/>
    <path d="M0 80c30-24 50-8 80 0 40 10 70-28 120-10 40 14 70 4 120 18v52H0Z" fill="#1f6a38"/>
    <path d="M0 112c40-8 80 10 130 4 60-8 100 8 190 2v22H0Z" fill="#4a3a22"/>
    <path d="M36 112c10-36 18-36 28 0M210 110c12-42 22-42 34 0" fill="#1a5a30"/>
    <rect x="46" y="112" width="5" height="16" fill="#3d2a18"/>
    <rect x="224" y="110" width="5" height="18" fill="#3d2a18"/>
  {:else}
    <rect width="320" height="140" fill="#6a4a52"/>
    <path d="M0 90 70 40l28 22 40-36 54 64 36-18 92 68H0Z" fill="#5a4038"/>
    <path d="M118 48c8 10 10 18 4 28 12-4 18 6 16 16" fill="#c45a32"/>
    <path d="M0 116c50-8 90 8 140 2 54-6 96 10 180 4v18H0Z" fill="#3a2a28"/>
  {/if}
</svg>
