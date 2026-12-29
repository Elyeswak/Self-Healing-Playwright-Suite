import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import type { RunRecord } from '../src/reporter/run-types.js';
import { addToHistory, type RunSummary } from './history.js';

const { values } = parseArgs({
  options: {
    site: { type: 'string', default: 'site' },
    run: { type: 'string', default: 'results/run.json' },
  },
});

const runsDirectory = join(values.site, 'data', 'runs');
const indexFile = join(values.site, 'data', 'runs.json');
const run = JSON.parse(readFileSync(values.run, 'utf8')) as RunRecord;
const history = existsSync(indexFile) ? (JSON.parse(readFileSync(indexFile, 'utf8')) as RunSummary[]) : [];
const { kept, dropped } = addToHistory(history, run);

mkdirSync(runsDirectory, { recursive: true });
cpSync('dashboard', values.site, { recursive: true });
// GitHub Pages would otherwise run the files through Jekyll.
writeFileSync(join(values.site, '.nojekyll'), '');
writeFileSync(join(runsDirectory, `${run.id}.json`), JSON.stringify(run));
writeFileSync(indexFile, JSON.stringify(kept));
for (const { id } of dropped) rmSync(join(runsDirectory, `${id}.json`), { force: true });

console.log(`Published run ${run.id}. The dashboard now holds ${kept.length} run(s).`);
