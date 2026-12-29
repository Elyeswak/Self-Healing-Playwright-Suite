import { spawnSync } from 'node:child_process';

// Healing is off, so a broken locator fails here and a wrong element is never recorded.
const result = spawnSync('npx playwright test --project=chromium --grep-invert "@simulated|@demo-failure"', {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, UPDATE_FINGERPRINTS: '1', HEAL: 'off' },
});
process.exit(result.status ?? 1);
