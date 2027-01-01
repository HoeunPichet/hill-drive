import type { BiomeId, ModeId } from '../../shared/types';
import { eventsForCourse, type CourseEvent } from '../events/director';
import { courseSectionAt, heightAt, slopeAt } from '../terrain/height';
import { hash2 } from '../terrain/rng';
import type { EncounterKind } from './state';

export interface Encounter {
  id: string;
  kind: EncounterKind;
  biome: BiomeId;
  name: string;
  warning: string;
  startX: number;
  endX: number;
  warnX: number;
  gripScale: number;
}

const KIND_COPY: Record<Exclude<EncounterKind, 'hazard'>, { name: string; warning: string }> = {
  scenic: { name: 'Scenic recovery', warning: 'Open ridge ahead. Ease off and enjoy the landing.' },
  technical: { name: 'Technical climb', warning: 'Steep climb ahead. Keep the nose down and use short throttle.' },
  stunt: { name: 'Stunt lip', warning: 'Jump lip ahead. Leave it level for a clean landing.' },
  shortcut: { name: 'Risk line', warning: 'A faster drop is coming. Brake if the landing looks steep.' },
  rival: { name: 'Rival pace', warning: 'A rival pace line is marked. Drive cleanly; nobody gets a hidden boost.' },
};

const SECTION_KIND: Record<string, EncounterKind | null> = {
  recovery: 'scenic',
  technical: 'technical',
  stunt: 'stunt',
  rhythm: null,
  rolling: null,
};

export function encountersForCourse(seed: number, biome: BiomeId, mode: ModeId, recent: EncounterKind[] = []): Encounter[] {
  const hazard = eventsForCourse(seed, biome)[0]!;
  const encounters: Encounter[] = [
    {
      id: hazard.id,
      kind: 'hazard',
      biome,
      name: hazard.name,
      warning: hazard.warning,
      startX: hazard.startX,
      endX: hazard.endX,
      warnX: hazard.warnX,
      gripScale: hazard.gripScale,
    },
  ];

  const budget = mode === 'practice' ? 2 : mode === 'race' ? 4 : 5;
  const used = new Set<EncounterKind>(['hazard']);
  const horizon = mode === 'race' ? 920 : 780;
  for (let x = 108; x < horizon && encounters.length < budget + 1; x += 72) {
    if (Math.abs(x - hazard.startX) < 54) continue;
    const kind = kindAt(seed, biome, mode, x, recent, used, encounters.length);
    if (!kind || kind === 'hazard') continue;
    if (used.has(kind) && kind !== 'scenic') continue;
    const copy = KIND_COPY[kind];
    encounters.push({
      id: `${biome}-${kind}-${Math.round(x)}`,
      kind,
      biome,
      name: copy.name,
      warning: copy.warning,
      startX: x,
      endX: x + (kind === 'scenic' ? 36 : 24),
      warnX: x - 38,
      gripScale: 1,
    });
    used.add(kind);
  }

  if (mode === 'race' && !used.has('rival')) {
    const x = 420 + Math.floor(hash2(seed, 19) * 80);
    encounters.push(makeEncounter(biome, 'rival', x));
    used.add('rival');
  }

  const fallback: Array<Exclude<EncounterKind, 'hazard'>> = ['scenic', 'technical', 'stunt', 'shortcut'];
  let cursor = 140;
  while (encounters.length < Math.min(3, budget + 1) && cursor < horizon) {
    const kind = fallback.find((item) => !used.has(item)) ?? 'scenic';
    if (Math.abs(cursor - hazard.startX) >= 54) {
      encounters.push(makeEncounter(biome, kind, cursor));
      used.add(kind);
    }
    cursor += 96;
  }

  return encounters.sort((a, b) => a.startX - b.startX);
}

function makeEncounter(biome: BiomeId, kind: Exclude<EncounterKind, 'hazard'>, x: number): Encounter {
  const copy = KIND_COPY[kind];
  return {
    id: `${biome}-${kind}-${Math.round(x)}`,
    kind,
    biome,
    name: copy.name,
    warning: copy.warning,
    startX: x,
    endX: x + (kind === 'scenic' ? 36 : 24),
    warnX: x - 38,
    gripScale: 1,
  };
}

export function encounterWarningAt(encounters: Encounter[], x: number): Encounter | null {
  return encounters.find((encounter) => x >= encounter.warnX && x < encounter.startX) ?? null;
}

export function encounterAt(encounters: Encounter[], x: number): Encounter | null {
  return encounters.find((encounter) => x >= encounter.startX && x <= encounter.endX) ?? null;
}

export function hazardEventsFromEncounters(encounters: Encounter[]): CourseEvent[] {
  return encounters
    .filter((encounter) => encounter.kind === 'hazard')
    .map((encounter) => ({
      id: encounter.id,
      biome: encounter.biome,
      name: encounter.name,
      warning: encounter.warning,
      startX: encounter.startX,
      endX: encounter.endX,
      warnX: encounter.warnX,
      gripScale: encounter.gripScale,
    }));
}

function kindAt(
  seed: number,
  biome: BiomeId,
  mode: ModeId,
  x: number,
  recent: EncounterKind[],
  used: Set<EncounterKind>,
  placed: number,
): EncounterKind | null {
  const drop = slopeAt(x + 10, seed, 0.6, biome, mode);
  const rise = heightAt(x + 8, seed, biome, mode) - heightAt(x, seed, biome, mode);
  if (drop < -0.28 && rise < 0.15) {
    if (recent[0] === 'shortcut' && placed === 1) return null;
    return 'shortcut';
  }
  const mapped = SECTION_KIND[courseSectionAt(x, seed, biome)];
  if (!mapped) return null;
  if (recent[0] === mapped && placed === 1) return null;
  if (used.has(mapped) && mapped !== 'scenic') return null;
  return mapped;
}
