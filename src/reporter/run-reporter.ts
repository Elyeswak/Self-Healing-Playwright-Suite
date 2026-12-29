import { mkdirSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult, TestStep } from '@playwright/test/reporter';
import type { HealingEvent } from '../healing/types.js';
import type { RunRecord, TestRecord, TestStatus } from './run-types.js';

const STATUS: Record<ReturnType<TestCase['outcome']>, TestStatus> = {
  expected: 'passed',
  unexpected: 'failed',
  flaky: 'flaky',
  skipped: 'skipped',
};

const toPosix = (path: string) => relative(process.cwd(), path).replaceAll('\\', '/');

/** Results are published, so local folder names are removed. */
const cleanText = (text: string) =>
  stripVTControlCharacters(text).replaceAll(process.cwd(), '.').replaceAll(process.cwd().replaceAll('\\', '/'), '.');

const errorText = (error: TestError | undefined) => (error ? cleanText(error.message ?? error.value ?? 'Unknown error') : null);

/** The named steps, in order. These become "Steps to reproduce" in Jira. */
function stepTitles(steps: TestStep[]): string[] {
  return steps.flatMap((step) => (step.category === 'test.step' ? [cleanText(step.title)] : stepTitles(step.steps)));
}

function healingEvents(result: TestResult): HealingEvent[] {
  const body = result.attachments.find((attachment) => attachment.name === 'healing-events')?.body;
  return body ? (JSON.parse(body.toString('utf8')) as HealingEvent[]) : [];
}

const attachmentPath = (result: TestResult, name: string) => {
  const path = result.attachments.find((attachment) => attachment.name === name)?.path;
  return path ? toPosix(path) : null;
};

export default class RunReporter implements Reporter {
  private suite!: Suite;
  private readonly errors: string[] = [];

  onBegin(_config: FullConfig, suite: Suite) {
    this.suite = suite;
  }

  onError(error: TestError) {
    this.errors.push(errorText(error)!);
  }

  onEnd(result: FullResult) {
    const tests = this.suite.allTests().map((test) => this.record(test));
    const count = (status: TestStatus) => tests.filter((test) => test.status === status).length;
    const { env } = process;
    const run: RunRecord = {
      id: env.GITHUB_RUN_ID ? `${env.GITHUB_RUN_ID}-${env.GITHUB_RUN_ATTEMPT ?? '1'}` : `local-${result.startTime.getTime()}`,
      startedAt: result.startTime.toISOString(),
      durationMs: Math.round(result.duration),
      branch: env.GITHUB_HEAD_REF || env.GITHUB_REF_NAME || null,
      commit: env.GITHUB_SHA ?? null,
      trigger: env.GITHUB_EVENT_NAME ?? 'local',
      ciUrl: env.GITHUB_RUN_ID ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}` : null,
      totals: {
        total: tests.length,
        passed: count('passed'),
        failed: count('failed'),
        flaky: count('flaky'),
        skipped: count('skipped'),
        healed: tests.filter((test) => test.healing.length > 0 && !test.simulated).length,
      },
      errors: this.errors,
      tests,
    };
    mkdirSync('results', { recursive: true });
    writeFileSync('results/run.json', JSON.stringify(run, null, 2));
  }

  private record(test: TestCase): TestRecord {
    const last = test.results.at(-1);
    // A flaky test ends with a pass, so its error is in an earlier attempt.
    const failure = test.results.findLast((result) => result.error);
    const [, project = '', , ...titles] = test.titlePath();
    return {
      id: test.id,
      title: titles.join(' › '),
      file: toPosix(test.location.file),
      line: test.location.line,
      project,
      status: STATUS[test.outcome()],
      simulated: test.tags.includes('@simulated'),
      durationMs: last?.duration ?? 0,
      attempts: test.results.length,
      error: errorText(failure?.error),
      steps: failure ? stepTitles(failure.steps) : [],
      healing: last ? healingEvents(last) : [],
      trace: failure ? attachmentPath(failure, 'trace') : null,
      screenshot: failure ? attachmentPath(failure, 'screenshot') : null,
      jira: null,
    };
  }
}
