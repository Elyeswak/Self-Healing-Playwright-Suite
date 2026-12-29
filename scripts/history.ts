import type { HealingEvent } from '../src/healing/types.js';
import type { RunRecord } from '../src/reporter/run-types.js';

export const MAX_RUNS = 100;

export type RunSummary = Omit<RunRecord, 'tests' | 'errors'> & {
  /** Kept here so the dashboard can show drift across runs without loading each run. */
  healing: (HealingEvent & { simulated: boolean })[];
};

/** Newest first. Publishing the same run twice replaces it. */
export function addToHistory(history: RunSummary[], run: RunRecord): { kept: RunSummary[]; dropped: RunSummary[] } {
  const { tests, errors: _errors, ...rest } = run;
  const healing = tests.flatMap((test) => test.healing.map((event) => ({ ...event, simulated: test.simulated })));
  const all = [{ ...rest, healing }, ...history.filter(({ id }) => id !== run.id)].sort((a, b) =>
    b.startedAt.localeCompare(a.startedAt),
  );
  return { kept: all.slice(0, MAX_RUNS), dropped: all.slice(MAX_RUNS) };
}
