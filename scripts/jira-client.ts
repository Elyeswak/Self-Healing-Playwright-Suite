import { openAsBlob } from 'node:fs';
import { basename } from 'node:path';

export interface JiraConfig {
  baseUrl: string;
  email: string;
  token: string;
  projectKey: string;
  issueType: string;
}

export interface NewBug {
  summary: string;
  description: object;
  labels: string[];
}

/** The four Jira Cloud REST v3 calls this project needs. */
export class JiraClient {
  constructor(
    private readonly config: JiraConfig,
    private readonly http: typeof fetch = fetch,
  ) {}

  browseUrl(key: string) {
    return new URL(`/browse/${key}`, this.config.baseUrl).href;
  }

  async findOpenBug(label: string): Promise<string | null> {
    const jql = `project = "${this.config.projectKey}" AND labels = "${label}" AND statusCategory != Done ORDER BY created DESC`;
    const { issues } = await this.send<{ issues: { key: string }[] }>('POST', '/rest/api/3/search/jql', {
      jql,
      maxResults: 1,
      fields: ['summary'],
    });
    return issues[0]?.key ?? null;
  }

  async createBug(bug: NewBug): Promise<string> {
    const { key } = await this.send<{ key: string }>('POST', '/rest/api/3/issue', {
      fields: {
        project: { key: this.config.projectKey },
        issuetype: { name: this.config.issueType },
        ...bug,
      },
    });
    return key;
  }

  async comment(key: string, body: object): Promise<void> {
    await this.send('POST', `/rest/api/3/issue/${key}/comment`, { body });
  }

  async attach(key: string, path: string): Promise<void> {
    const form = new FormData();
    form.append('file', await openAsBlob(path), basename(path));
    await this.send('POST', `/rest/api/3/issue/${key}/attachments`, form);
  }

  private async send<T>(method: string, path: string, body: object): Promise<T> {
    const isForm = body instanceof FormData;
    const response = await this.http(new URL(path, this.config.baseUrl), {
      method,
      signal: AbortSignal.timeout(60_000),
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${Buffer.from(`${this.config.email}:${this.config.token}`).toString('base64')}`,
        // Jira rejects uploads without this header. FormData sets its own content type.
        ...(isForm ? { 'X-Atlassian-Token': 'no-check' } : { 'Content-Type': 'application/json' }),
      },
      body: isForm ? body : JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Jira ${method} ${path} returned ${response.status}: ${text.slice(0, 500)}`);
    return (text ? JSON.parse(text) : undefined) as T;
  }
}
