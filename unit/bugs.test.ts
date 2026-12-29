import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { failureLabel, planBugs, syncBugs } from '../scripts/bugs.js';
import { JiraClient } from '../scripts/jira-client.js';
import { failed, runRecord, testRecord } from './helpers.js';

const passing = Array.from({ length: 10 }, () => testRecord());

/** Stands in for Jira and remembers every request. */
function fakeJira(options: { openIssue?: string; failCreate?: boolean } = {}) {
  const requests: { path: string; init: RequestInit }[] = [];
  let created = 0;
  const http = (async (url: URL, init: RequestInit) => {
    requests.push({ path: url.pathname, init });
    if (url.pathname.endsWith('/search/jql')) {
      return Response.json({ issues: options.openIssue ? [{ key: options.openIssue }] : [] });
    }
    if (url.pathname.endsWith('/issue')) {
      if (options.failCreate) return new Response('bad project', { status: 400 });
      created += 1;
      return Response.json({ key: `SHOP-${created}` }, { status: 201 });
    }
    return Response.json({});
  }) as unknown as typeof fetch;
  const config = { baseUrl: 'https://x.atlassian.net', email: 'e', token: 't', projectKey: 'SHOP', issueType: 'Bug' };
  return { client: new JiraClient(config, http), requests, paths: () => requests.map(({ path }) => path) };
}

test('the label survives changing numbers and ids, but not a different error', () => {
  const label = failureLabel(failed({ error: 'Error: order 5001 at 6ae0f24dd1365' }));
  assert.equal(label, failureLabel(failed({ error: 'Error: order 77 at 6b30848d61e68' })));
  assert.notEqual(label, failureLabel(failed({ error: 'Error: button missing' })));
});

test('only real failures become bugs', () => {
  const run = runRecord([...passing, testRecord({ status: 'flaky', error: 'x' }), testRecord({ status: 'skipped' })]);
  assert.deepEqual(planBugs(run), []);
});

test('one failure in two browsers is one bug', () => {
  const bugs = planBugs(runRecord([...passing, failed(), failed({ project: 'firefox' })]));
  assert.equal(bugs.length, 1);
  assert.match(JSON.stringify(bugs[0]!.description), /Browser: chromium, firefox/);
});

test('when most of the suite fails, one bug is created', () => {
  const failures = ['a', 'b', 'c'].map((title) => failed({ title }));
  const bugs = planBugs(runRecord([...failures, testRecord()]));
  assert.deepEqual(bugs.map((bug) => bug.label), ['auto-suite-down']);
});

test('a new failure creates a bug and attaches the trace', async () => {
  const trace = join(mkdtempSync(join(tmpdir(), 'jira-')), 'trace.zip');
  writeFileSync(trace, 'zip');
  const run = runRecord([...passing, failed({ trace })]);
  const jira = fakeJira();

  const result = await syncBugs(planBugs(run), jira.client);

  assert.deepEqual(result, { created: ['SHOP-1'], commented: [], problems: [] });
  assert.deepEqual(jira.paths(), ['/rest/api/3/search/jql', '/rest/api/3/issue', '/rest/api/3/issue/SHOP-1/attachments']);
  const upload = jira.requests[2]!.init;
  assert.equal((upload.headers as Record<string, string>)['X-Atlassian-Token'], 'no-check');
  assert.equal(((upload.body as FormData).get('file') as File).name, 'trace.zip');
  assert.equal(run.tests.at(-1)!.jira?.url, 'https://x.atlassian.net/browse/SHOP-1');
});

test('a known failure gets a comment, not a second bug', async () => {
  const jira = fakeJira({ openIssue: 'SHOP-9' });
  const result = await syncBugs(planBugs(runRecord([...passing, failed({ trace: 'unused.zip' })])), jira.client);
  assert.deepEqual(result.commented, ['SHOP-9']);
  assert.deepEqual(jira.paths(), ['/rest/api/3/search/jql', '/rest/api/3/issue/SHOP-9/comment']);
});

test('a Jira error is reported and does not stop the other bugs', async () => {
  const jira = fakeJira({ failCreate: true });
  const result = await syncBugs(planBugs(runRecord([...passing, failed(), failed({ title: 'other' })])), jira.client);
  assert.equal(result.problems.length, 2);
  assert.match(result.problems[0]!, /400: bad project/);
});

test('a run creates at most ten bugs', async () => {
  const many = Array.from({ length: 12 }, (_, i) => failed({ title: String.fromCharCode(97 + i) }));
  const jira = fakeJira();
  const result = await syncBugs(planBugs(runRecord([...many, ...passing, ...passing])), jira.client);
  assert.equal(result.created.length, 10);
  assert.equal(result.problems.length, 2);
});
