import type { HealingEvent } from '../healing/types.js';

export type TestStatus = 'passed' | 'failed' | 'flaky' | 'skipped';

export interface TestRecord {
  id: string;
  title: string;
  file: string;
  line: number;
  project: string;
  status: TestStatus;
  /** The test breaks the page on purpose, so its healing says nothing about the real site. */
  simulated: boolean;
  durationMs: number;
  attempts: number;
  error: string | null;
  steps: string[];
  healing: HealingEvent[];
  trace: string | null;
  screenshot: string | null;
  jira: { key: string; url: string } | null;
}

export interface RunTotals {
  total: number;
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  healed: number;
}

export interface RunRecord {
  id: string;
  startedAt: string;
  durationMs: number;
  branch: string | null;
  commit: string | null;
  trigger: string;
  ciUrl: string | null;
  totals: RunTotals;
  /** Problems outside any test, such as a file that does not compile. */
  errors: string[];
  tests: TestRecord[];
}
