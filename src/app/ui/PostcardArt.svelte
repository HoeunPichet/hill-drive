<script lang="ts">
  import type { Postcard } from '../../game/legends/state';
  import { BIOMES } from '../../game/terrain/biomes';

  let { card }: { card: Postcard } = $props();

  const SKY: Record<string, [string, string]> = {
    countryside: ['#7fb3c4', '#f2d79a'],
    desert: ['#d9895a', '#ffe0a3'],
    snow: ['#6f95b5', '#e6f1f7'],
    jungle: ['#2f6f68', '#d9e59a'],
    volcanic: ['#3a2430', '#f07a3f'],
  };
  const W = 320;
  const H = 168;
  const uid = $props.id();
  const sky = $derived(SKY[card.biome] ?? SKY.countryside!);
  const ground = $derived(`rgb(${BIOMES[card.biome].grass.map((value) => Math.round(value * 190)).join(' ')})`);
  /** Same scale both ways, so a jump looks as high as it was. */
  const scale = $derived.by(() => Math.min(10, 92 / Math.max(6, Math.max(...card.road, ...card.path) / 10)));
  const at = (values: number[], index: number, lift = 0): [number, number] => [(index / (values.length - 1)) * W, H - 26 - ((values[index] ?? 0) / 10 + lift) * scale];
  const road = $derived(card.road.map((_, i) => at(card.road, i).map((value) => value.toFixed(1)).join(' ')).join('L'));
  const path = $derived(card.path.map((_, i) => at(card.path, i).map((value) => value.toFixed(1)).join(' ')).join('L'));
  /** The vehicle is drawn where it was highest above the road. */
  const top = $derived(card.path.reduce((best, _, i) => (card.path[i]! - card.road[i]! > card.path[best]! - card.road[best]! ? i : best), Math.floor(card.path.length * 0.6)));
  const spot = $derived(at(card.path, top));
  const tilt = $derived.by(() => {
    const a = at(card.path, Math.max(0, top - 2));
    const b = at(card.path, Math.min(card.path.length - 1, top + 2));
    return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  });
</script>

<svg class="sr-postcard-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={sky[0]} /><stop offset="1" stop-color={sky[1]} /></linearGradient></defs>
  <rect width={W} height={H} fill={`url(#${uid}-sky)`} />
  <circle cx="258" cy="38" r="17" fill="#fff" opacity="0.55" />
  <path d="M0 120 48 78l36 24 52-46 44 40 46-30 48 42 46-22v80H0Z" fill={ground} opacity="0.35" />
  <path d={`M${road}L${W} ${H}L0 ${H}Z`} fill={ground} />
  <path d={`M${road}`} fill="none" stroke="#14201b" stroke-width="5" stroke-linejoin="round" opacity="0.55" />
  <path d={`M${path}`} fill="none" stroke="#ffcf3f" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round" />
  <g transform={`translate(${spot[0].toFixed(1)} ${spot[1].toFixed(1)}) rotate(${tilt.toFixed(1)})`}>
    <path d="M-17 2v-9h8l4-8h11l5 8h6v9Z" fill="#14201b" />
    <path d="M-3-8 0-13h7l3 5Z" fill="#dfeaf0" />
    <circle cx="-9" cy="3" r="5.4" fill="#14201b" stroke="#f3ead4" stroke-width="1.5" /><circle cx="10" cy="3" r="5.4" fill="#14201b" stroke="#f3ead4" stroke-width="1.5" />
  </g>
</svg>
