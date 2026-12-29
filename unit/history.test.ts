import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addToHistory, MAX_RUNS } from '../scripts/history.js';
import { parsePrice } from '../src/money.js';
import { runRecord } from './helpers.js';

test('publishing a run twice replaces it', () => {
  const run = runRecord([]);
  const { kept } = addToHistory(addToHistory([], run).kept, run);
  assert.equal(kept.length, 1);
});

test('only the newest runs are kept', () => {
  const old = Array.from({ length: MAX_RUNS }, (_, i) => ({ healing: [], ...runRecord([], { id: `old-${i}`, startedAt: `2025-01-01T00:00:00.${String(i).padStart(3, '0')}Z` }) }));
  const { kept, dropped } = addToHistory(old, runRecord([]));
  assert.equal(kept[0]!.id, 'run-1');
  assert.equal(kept.length, MAX_RUNS);
  assert.deepEqual(dropped.map(({ id }) => id), ['old-0']);
});

test('prices are parsed, and other text is rejected', () => {
  assert.equal(parsePrice('4,500,000.00€'), 4_500_000);
  assert.throws(() => parsePrice('Free'));
});
