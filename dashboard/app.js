const $ = (id) => document.getElementById(id);

/** Builds an element. Text is always set as text, never as HTML, because test output is untrusted. */
function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) if (value != null) node.setAttribute(name, value);
  node.append(...children.filter((child) => child != null));
  return node;
}

function svg(tag, attributes = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  if (text != null) node.textContent = text;
  return node;
}

const link = (text, url) => (url?.startsWith('https://') ? el('a', { href: url }, text) : null);
const dateTime = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const shortDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const seconds = (ms) => (ms < 60_000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`);

/** Flaky tests passed in the end, so they count as passed here and get their own number. */
function passRate({ totals }) {
  const ran = totals.total - totals.skipped;
  return ran === 0 ? 0 : ((totals.passed + totals.flaky) / ran) * 100;
}
const percent = (value) => `${value === 100 ? 100 : Math.min(value, 99.9).toFixed(1)}%`;

function table(headings, rows, empty) {
  if (rows.length === 0) return el('p', { class: 'note' }, empty);
  const isNumber = (heading) => heading.startsWith('#');
  const head = headings.map((heading) =>
    el('th', { scope: 'col', class: isNumber(heading) ? 'number' : null }, heading.replace('#', '')),
  );
  const body = rows.map(({ cells, current }) =>
    el('tr', { 'aria-current': current ? 'true' : null }, ...cells.map((cell, i) => {
      const parts = Array.isArray(cell) ? cell : [cell];
      return el('td', { class: isNumber(headings[i]) ? 'number' : null }, ...parts.map((part) => (typeof part === 'number' ? String(part) : part)));
    })),
  );
  return el('table', {}, el('thead', {}, el('tr', {}, ...head)), el('tbody', {}, ...body));
}

function showTooltip(target, value, lines) {
  const tooltip = $('tooltip');
  tooltip.replaceChildren(el('strong', {}, value), ...lines.map((line) => el('span', {}, line)));
  tooltip.hidden = false;
  const mark = target.getBoundingClientRect();
  const box = tooltip.getBoundingClientRect();
  const left = mark.left + mark.width / 2 - box.width / 2;
  tooltip.style.left = `${Math.max(8, Math.min(left, innerWidth - box.width - 8))}px`;
  tooltip.style.top = `${Math.max(8, mark.top - box.height - 4)}px`;
}
const hideTooltip = () => ($('tooltip').hidden = true);

/** One measure across runs, oldest on the left. */
function drawChart(container, runs, { type, valueOf, max, ticks, format }) {
  const width = Math.max(container.clientWidth, 280);
  const height = 200;
  const plot = { left: 44, right: width - 48, top: 20, bottom: height - 26 };
  const slot = (plot.right - plot.left) / runs.length;
  const x = (i) => plot.left + slot * (i + 0.5);
  const y = (value) => plot.bottom - (value / max) * (plot.bottom - plot.top);
  const chart = svg('svg', { viewBox: `0 0 ${width} ${height}`, role: 'group' });

  for (const tick of ticks) {
    chart.append(
      svg('line', { class: tick === 0 ? 'base' : 'grid', x1: plot.left, x2: plot.right, y1: y(tick), y2: y(tick) }),
      svg('text', { x: plot.left - 8, y: y(tick) + 4, 'text-anchor': 'end' }, format(tick)),
    );
  }

  const values = runs.map(valueOf);
  const last = runs.length - 1;
  if (type === 'line') {
    chart.append(svg('polyline', { class: 'line', points: values.map((value, i) => `${x(i)},${y(value)}`).join(' ') }));
    chart.append(svg('circle', { class: 'dot', cx: x(last), cy: y(values[last]), r: 5 }));
    chart.append(svg('text', { class: 'value', x: x(last) + 10, y: y(values[last]) + 4 }, format(values[last])));
  } else {
    const barWidth = Math.max(2, Math.min(24, slot - 2));
    values.forEach((value, i) => {
      if (value === 0) return;
      const left = x(i) - barWidth / 2;
      const r = Math.min(4, barWidth / 2, plot.bottom - y(value));
      const top = y(value);
      chart.append(svg('path', { class: 'bar', d: `M${left},${plot.bottom}V${top + r}q0,${-r} ${r},${-r}h${barWidth - 2 * r}q${r},0 ${r},${r}V${plot.bottom}z` }));
    });
  }

  chart.append(svg('text', { x: x(0), y: height - 6, 'text-anchor': 'middle' }, shortDate(runs[0].startedAt)));
  if (last > 0 && x(last) - x(0) > 80) {
    chart.append(svg('text', { x: x(last), y: height - 6, 'text-anchor': 'middle' }, shortDate(runs[last].startedAt)));
  }

  runs.forEach((run, i) => {
    const hit = svg('rect', {
      class: 'hit', x: plot.left + slot * i, y: plot.top, width: slot, height: plot.bottom - plot.top,
      tabindex: 0, role: 'img', 'aria-label': `${dateTime(run.startedAt)}: ${format(values[i])}`,
    });
    const show = () => showTooltip(hit, format(values[i]), [dateTime(run.startedAt), run.branch ?? 'local']);
    for (const event of ['pointerenter', 'focus']) hit.addEventListener(event, show);
    for (const event of ['pointerleave', 'blur']) hit.addEventListener(event, hideTooltip);
    chart.append(hit);
  });
  container.replaceChildren(chart);
}

function drawTiles(run) {
  const { totals } = run;
  const tiles = [
    ['Pass rate', percent(passRate(run))],
    ['Failed', totals.failed],
    ['Flaky', totals.flaky],
    ['Healed', totals.healed],
    ['Tests', totals.total],
    ['Duration', seconds(run.durationMs)],
  ];
  $('tiles').replaceChildren(
    ...tiles.map(([label, value]) => el('div', { class: 'tile' }, el('span', {}, label), el('strong', {}, String(value)))),
  );
}

function drawDrift(runs) {
  // Runs are newest first, so the first event seen for a locator is the latest suggestion.
  const drifting = new Map();
  for (const run of runs) {
    for (const event of run.healing) {
      const id = JSON.stringify([event.key, event.simulated]);
      const entry = drifting.get(id) ?? { ...event, times: 0, lastSeen: run.startedAt };
      entry.times += 1;
      drifting.set(id, entry);
    }
  }
  const rows = [...drifting.values()]
    .sort((a, b) => a.simulated - b.simulated || b.times - a.times)
    .map((entry) => ({
      cells: [
        [entry.key, entry.simulated ? el('span', { class: 'tag' }, 'Simulated') : null],
        el('code', {}, entry.from),
        el('code', {}, entry.to),
        entry.strategy === 'fallback' ? 'Fallback locator' : `Fingerprint, score ${entry.score.toFixed(2)}`,
        entry.times,
        shortDate(entry.lastSeen),
      ],
    }));
  $('drift').replaceChildren(
    table(['Element', 'Broken locator', 'Suggested locator', 'Found by', '#Times', 'Last seen'], rows, 'No locator needed healing in these runs.'),
  );
}

function drawRuns(runs, selectedId) {
  const rows = runs.map((run) => {
    const open = el('button', { type: 'button' }, dateTime(run.startedAt));
    open.addEventListener('click', async () => {
      await selectRun(run.id);
      $('tests-title').focus();
    });
    return {
      current: run.id === selectedId,
      cells: [
        open,
        el('span', { class: `status ${run.totals.failed > 0 ? 'failed' : 'passed'}` }, run.totals.failed > 0 ? 'Failed' : 'Passed'),
        run.branch ?? 'local',
        run.trigger,
        percent(passRate(run)),
        run.totals.failed,
        run.totals.flaky,
        run.totals.healed,
        link('CI run', run.ciUrl) ?? '–',
      ],
    };
  });
  $('runs').replaceChildren(
    table(['Run', 'Result', 'Branch', 'Trigger', '#Pass rate', '#Failed', '#Flaky', '#Healed', 'Link'], rows, 'No runs.'),
  );
}

const STATUS_ORDER = ['failed', 'flaky', 'passed', 'skipped'];
const STATUS_NAME = { failed: 'Failed', flaky: 'Flaky', passed: 'Passed', skipped: 'Skipped' };

function drawTests(run) {
  $('tests-title').textContent = `Tests in the run of ${dateTime(run.startedAt)}`;
  const rows = [...run.tests]
    .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))
    .map((test) => ({
      cells: [
        el('span', { class: `status ${test.status}` }, STATUS_NAME[test.status]),
        [
          test.title,
          test.healing.length > 0 ? el('span', { class: 'tag' }, test.simulated ? 'Healed (simulated)' : 'Healed') : null,
          test.error ? el('details', {}, el('summary', {}, 'Error'), el('pre', {}, test.error)) : null,
        ],
        test.project,
        seconds(test.durationMs),
        (test.jira && link(test.jira.key, test.jira.url)) ?? '–',
      ],
    }));
  const problems = run.errors.map((error) => el('pre', {}, error));
  $('tests').replaceChildren(...problems, table(['Result', 'Test', 'Browser', '#Duration', 'Jira'], rows, 'This run has no tests.'));
}

let history = [];
let visible = [];

async function load(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.json();
}

async function selectRun(id) {
  drawRuns(visible, id);
  try {
    drawTests(await load(`data/runs/${encodeURIComponent(id)}.json`));
  } catch (error) {
    $('tests').replaceChildren(el('p', {}, `Could not load this run: ${error.message}`));
  }
}

function drawCharts() {
  if (visible.length === 0) return;
  const oldestFirst = [...visible].reverse();
  drawChart($('rate-chart'), oldestFirst, {
    type: 'line', valueOf: passRate, max: 100, ticks: [0, 50, 100],
    format: (value) => (Number.isInteger(value) ? `${value}%` : percent(value)),
  });
  // An even maximum keeps the middle tick a whole number.
  const most = Math.max(2, ...visible.map((run) => run.totals.healed));
  const max = most + (most % 2);
  drawChart($('healed-chart'), oldestFirst, {
    type: 'bar', valueOf: (run) => run.totals.healed, max, ticks: [0, max / 2, max], format: String,
  });
}

function draw() {
  const branch = $('branch').value;
  visible = history.filter((run) => !branch || run.branch === branch).slice(0, Number($('range').value));
  drawTiles(visible[0]);
  drawCharts();
  drawDrift(visible);
  return selectRun(visible[0].id);
}

async function start() {
  history = await load('data/runs.json');
  if (history.length === 0) throw new Error('no runs have been published yet');
  for (const branch of new Set(history.map((run) => run.branch).filter(Boolean))) {
    $('branch').append(el('option', { value: branch }, branch));
  }
  document.querySelector('main').hidden = false;
  $('status').hidden = true;
  await draw();
  for (const id of ['range', 'branch']) $(id).addEventListener('change', draw);
  addEventListener('resize', drawCharts);
}

start().catch((error) => {
  $('status').hidden = false;
  $('status').textContent = `Could not load the dashboard: ${error.message}`;
});
