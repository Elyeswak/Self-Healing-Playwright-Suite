import type { Candidate } from '../src/healing/types.js';
import type { RunRecord, TestRecord } from '../src/reporter/run-types.js';

export const candidate = (overrides: Partial<Candidate> = {}): Candidate => ({
  kind: 'click',
  tag: 'button',
  id: '',
  name: '',
  text: '',
  label: '',
  placeholder: '',
  classes: [],
  context: '',
  visible: true,
  selector: 'button',
  ...overrides,
});

export const testRecord = (overrides: Partial<TestRecord> = {}): TestRecord => ({
  id: 'id',
  title: 'Cart › totals',
  file: 'tests/cart.spec.ts',
  line: 1,
  project: 'chromium',
  status: 'passed',
  simulated: false,
  durationMs: 1,
  attempts: 1,
  error: null,
  steps: [],
  healing: [],
  trace: null,
  screenshot: null,
  jira: null,
  ...overrides,
});

export const failed = (overrides: Partial<TestRecord> = {}) =>
  testRecord({ status: 'failed', error: 'Error: expected 1', ...overrides });

export const runRecord = (tests: TestRecord[], overrides: Partial<RunRecord> = {}): RunRecord => ({
  id: 'run-1',
  startedAt: '2026-01-01T00:00:00.000Z',
  durationMs: 1,
  branch: 'main',
  commit: 'abcdef123456',
  trigger: 'push',
  ciUrl: 'https://github.com/o/r/actions/runs/1',
  totals: { total: tests.length, passed: 0, failed: 0, flaky: 0, skipped: 0, healed: 0 },
  errors: [],
  tests,
  ...overrides,
});
