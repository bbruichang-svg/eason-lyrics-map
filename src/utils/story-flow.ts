// Story-flow phases for the city-selection sequence. Shared between the page
// (which owns the phase state + timeout chain) and Globe3D (which gates its
// effects off the phase). Keeping them in one place means renaming a phase
// here updates both sides - the two no longer mirror a string union by hand.

export const CITY_PHASES = ['breathing', 'blooming', 'flying', 'petals', 'city'] as const;
export type CityPhase = (typeof CITY_PHASES)[number];

// Numeric ordering used by Globe3D to check "are we at least at phase X".
// Indexed by CITY_PHASES so the order can't drift from the type.
export const CITY_PHASE_ORDER: Record<CityPhase, number> = CITY_PHASES.reduce(
  (acc, phase, i) => ({ ...acc, [phase]: i }),
  {} as Record<CityPhase, number>,
);

export const cityPhaseAtLeast = (phase: CityPhase | undefined, floor: CityPhase): boolean =>
  (CITY_PHASE_ORDER[phase ?? 'breathing'] ?? 0) >= CITY_PHASE_ORDER[floor];

// Per-phase pacing (ms). Tuned so each beat lands before the next starts.
export const PHASE_BLOOMING_MS = 600;
export const PHASE_FLYING_MS = 1000;
export const PHASE_PETALS_MS = 800;
