import { readFileSync, writeFileSync } from 'node:fs';
import type { RunRecord } from '../src/reporter/run-types.js';
import { planBugs, syncBugs } from './bugs.js';
import { JiraClient } from './jira-client.js';

const RUN_FILE = 'results/run.json';

const run = JSON.parse(readFileSync(RUN_FILE, 'utf8')) as RunRecord;
const bugs = planBugs(run);
console.log(`${bugs.length} bug(s) to report from run ${run.id}`);

const { JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, JIRA_PROJECT_KEY, JIRA_ISSUE_TYPE } = process.env;

if (process.argv.includes('--dry-run')) {
  for (const { summary, labels, attachments, description } of bugs) {
    console.log(JSON.stringify({ summary, labels, attachments, description }, null, 2));
  }
} else if (bugs.length > 0) {
  if (!JIRA_BASE_URL || !JIRA_EMAIL || !JIRA_API_TOKEN || !JIRA_PROJECT_KEY) {
    console.log('::warning::Jira secrets are not set, so no bugs were created.');
  } else {
    if (!JIRA_BASE_URL.startsWith('https://')) throw new Error('JIRA_BASE_URL must start with https://');
    const jira = new JiraClient({
      baseUrl: JIRA_BASE_URL,
      email: JIRA_EMAIL,
      token: JIRA_API_TOKEN,
      projectKey: JIRA_PROJECT_KEY,
      issueType: JIRA_ISSUE_TYPE || 'Bug',
    });
    const result = await syncBugs(bugs, jira);
    writeFileSync(RUN_FILE, JSON.stringify(run, null, 2));
    console.log(`Created: ${result.created.join(', ') || 'none'}. Commented: ${result.commented.join(', ') || 'none'}.`);
    for (const problem of result.problems) console.log(`::error::${problem.replaceAll('\n', ' ')}`);
    if (result.problems.length > 0) process.exitCode = 1;
  }
}
