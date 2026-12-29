import type { Candidate, Fingerprint } from './types.js';

/** How much each attribute says about identity. Only attributes in the fingerprint count. */
const WEIGHTS = {
  text: 25,
  id: 20,
  name: 20,
  label: 20,
  placeholder: 10,
  classes: 10,
  context: 10,
  tag: 5,
} as const;

/** Below this, the match is a guess. */
export const MIN_SCORE = 0.55;
/** The winner must beat second place by this much, or the choice is ambiguous. */
export const MIN_LEAD = 0.15;

const words = (value: string): string[] => value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Word overlap (Dice coefficient): 1 for the same words, 0 for none in common. */
export function similarity(a: string[], b: string[]): number {
  const left = new Set(a);
  const right = new Set(b);
  if (left.size + right.size === 0) return 0;
  const shared = [...left].filter((word) => right.has(word)).length;
  return (2 * shared) / (left.size + right.size);
}

export function score(expected: Fingerprint, actual: Fingerprint): number {
  // A text box can never stand in for a button, however alike they look.
  if (expected.kind !== actual.kind) return 0;

  let earned = 0;
  let possible = 0;
  for (const [attribute, weight] of Object.entries(WEIGHTS) as [keyof typeof WEIGHTS, number][]) {
    const want = expected[attribute];
    if (want.length === 0) continue;
    const got = actual[attribute];
    possible += weight;
    earned +=
      weight *
      (Array.isArray(want) ? similarity(want, got as string[]) : similarity(words(want), words(got as string)));
  }
  return possible === 0 ? 0 : earned / possible;
}

export interface Ranking {
  best: Candidate | null;
  bestScore: number;
  runnerUpScore: number;
  accepted: boolean;
}

export function rank(expected: Fingerprint, candidates: Candidate[]): Ranking {
  const ranked = candidates
    .filter((candidate) => candidate.visible)
    .map((candidate) => ({ candidate, value: score(expected, candidate) }))
    .sort((a, b) => b.value - a.value);
  const bestScore = ranked[0]?.value ?? 0;
  const runnerUpScore = ranked[1]?.value ?? 0;
  return {
    best: ranked[0]?.candidate ?? null,
    bestScore,
    runnerUpScore,
    accepted: bestScore >= MIN_SCORE && bestScore - runnerUpScore >= MIN_LEAD,
  };
}
