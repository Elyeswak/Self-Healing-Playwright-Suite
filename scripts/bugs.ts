import { createHash } from 'node:crypto';
import type { RunRecord, TestRecord } from '../src/reporter/run-types.js';
import type { JiraClient, NewBug } from './jira-client.js';

/** With this many failures, making up more than half the run, the cause is almost surely shared. */
const OUTAGE_MIN_FAILURES = 3;
const MAX_BUGS_PER_RUN = 10;

export interface Bug extends NewBug {
  /** Identifies the same failure across runs. */
  label: string;
  comment: object;
  tests: TestRecord[];
  attachments: string[];
}

/** Removes parts that change between runs, so the same failure keeps the same label. */
function normaliseError(error: string): string {
  const firstLine = error.split('\n').find((line) => line.trim()) ?? '';
  return firstLine
    .replace(/[0-9a-f]{8,}/gi, '#')
    .replace(/\d+/g, '#')
    .trim();
}

export function failureLabel(test: TestRecord): string {
  // The browser is left out: one defect seen in two browsers is one bug.
  const identity = [test.file, test.title, normaliseError(test.error ?? '')].join('|');
  return `auto-${createHash('sha256').update(identity).digest('hex').slice(0, 12)}`;
}

// Jira Cloud takes rich text as Atlassian Document Format (ADF).
const text = (value: string) => ({ type: 'text', text: value });
const paragraph = (value: string) => ({ type: 'paragraph', content: [text(value)] });
const heading = (value: string) => ({ type: 'heading', attrs: { level: 3 }, content: [text(value)] });
const code = (value: string) => ({ type: 'codeBlock', content: [text(value.slice(0, 5_000) || '(no message)')] });
const list = (type: 'orderedList' | 'bulletList', items: string[]) => ({
  type,
  content: items.map((item) => ({ type: 'listItem', content: [paragraph(item || '(unnamed)')] })),
});
const link = (label: string, href: string) => ({
  type: 'paragraph',
  content: [{ type: 'text', text: label, marks: [{ type: 'link', attrs: { href } }] }],
});
const document = (...content: object[]) => ({ type: 'doc', version: 1, content });

const summaryOf = (value: string) => value.replace(/\s+/g, ' ').slice(0, 250);

function runDetails(run: RunRecord, projects: string[]): object[] {
  const facts = [
    `Browser: ${projects.join(', ')}`,
    `Run started: ${run.startedAt}`,
    `Trigger: ${run.trigger}`,
    ...(run.branch ? [`Branch: ${run.branch}`] : []),
    ...(run.commit ? [`Commit: ${run.commit.slice(0, 7)}`] : []),
  ];
  return [list('bulletList', facts), ...(run.ciUrl ? [link('Open the CI run', run.ciUrl)] : [])];
}

function bugForFailure(run: RunRecord, label: string, tests: TestRecord[]): Bug {
  const first = tests[0]!;
  const projects = tests.map((test) => test.project);
  const error = first.error ?? '';
  return {
    label,
    tests,
    labels: ['automated-test', label],
    summary: summaryOf(`[Auto] ${first.title}`),
    description: document(
      paragraph(`An automated test failed after ${first.attempts} attempt(s): ${first.file}:${first.line}`),
      heading('Error'),
      code(error),
      ...(first.steps.length > 0 ? [heading('Steps to reproduce'), list('orderedList', first.steps)] : []),
      heading('Environment'),
      ...runDetails(run, projects),
      heading('Trace'),
      paragraph('Download the attached trace.zip and open it at https://trace.playwright.dev'),
    ),
    comment: document(paragraph('This failure happened again.'), code(error), ...runDetails(run, projects)),
    attachments: [first.trace, first.screenshot].filter((path): path is string => path !== null),
  };
}

function bugForOutage(run: RunRecord, failures: TestRecord[], ran: number): Bug {
  const projects = [...new Set(failures.map((test) => test.project))];
  const headline = `${failures.length} of ${ran} tests failed in one run`;
  const { trace, screenshot, error } = failures[0]!;
  return {
    label: 'auto-suite-down',
    tests: failures,
    labels: ['automated-test', 'auto-suite-down'],
    summary: '[Auto] Site or test suite is down',
    description: document(
      paragraph(`${headline}. One bug was created instead of ${failures.length}, because the cause is probably shared.`),
      heading('First error'),
      code(error ?? ''),
      heading('Failed tests'),
      list('bulletList', failures.slice(0, 50).map((test) => test.title)),
      heading('Environment'),
      ...runDetails(run, projects),
    ),
    comment: document(paragraph(`Still down: ${headline}.`), ...runDetails(run, projects)),
    attachments: [trace, screenshot].filter((path): path is string => path !== null),
  };
}

export function planBugs(run: RunRecord): Bug[] {
  const ran = run.tests.filter((test) => test.status !== 'skipped');
  const failures = ran.filter((test) => test.status === 'failed');
  if (failures.length >= OUTAGE_MIN_FAILURES && failures.length > ran.length / 2) {
    return [bugForOutage(run, failures, ran.length)];
  }
  const groups = Map.groupBy(failures, failureLabel);
  return [...groups].map(([label, tests]) => bugForFailure(run, label, tests));
}

export interface SyncResult {
  created: string[];
  commented: string[];
  problems: string[];
}

/** Sends the bugs, and writes each issue key back onto the run for the dashboard. */
export async function syncBugs(bugs: Bug[], jira: JiraClient): Promise<SyncResult> {
  const result: SyncResult = { created: [], commented: [], problems: [] };
  for (const bug of bugs) {
    try {
      let key = await jira.findOpenBug(bug.label);
      if (key) {
        await jira.comment(key, bug.comment);
        result.commented.push(key);
      } else {
        if (result.created.length >= MAX_BUGS_PER_RUN) {
          result.problems.push(`Limit of ${MAX_BUGS_PER_RUN} new bugs reached, not created: ${bug.summary}`);
          continue;
        }
        key = await jira.createBug({ summary: bug.summary, description: bug.description, labels: bug.labels });
        result.created.push(key);
      }
      for (const test of bug.tests) test.jira = { key, url: jira.browseUrl(key) };
      if (result.created.includes(key)) {
        for (const path of bug.attachments) await jira.attach(key, path);
      }
    } catch (error) {
      // One bad bug must not stop the others.
      result.problems.push(`${bug.summary}: ${(error as Error).message}`);
    }
  }
  return result;
}
