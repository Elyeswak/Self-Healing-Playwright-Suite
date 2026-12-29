import { errors, test, type Locator, type Page } from '@playwright/test';
import { CANDIDATE_SELECTOR, describeElements } from './describe.js';
import { loadFingerprint, saveFingerprint } from './fingerprint-store.js';
import { rank } from './scoring.js';
import type { ElementSpec, HealingEvent } from './types.js';

export interface HealerOptions {
  enabled?: boolean;
  /** Save what elements look like now, instead of relying on what was saved before. */
  recording?: boolean;
  primaryTimeout?: number;
}

/**
 * Performs actions on elements and finds them again when their locator breaks.
 * Assertions deliberately do not go through here: a missing element must fail an assertion.
 */
export class Healer {
  readonly events: HealingEvent[] = [];
  private readonly enabled: boolean;
  private readonly recording: boolean;
  private readonly primaryTimeout: number;

  constructor(
    private readonly page: Page,
    options: HealerOptions = {},
  ) {
    this.enabled = options.enabled ?? process.env.HEAL !== 'off';
    this.recording = options.recording ?? process.env.UPDATE_FINGERPRINTS === '1';
    this.primaryTimeout = options.primaryTimeout ?? 5_000;
  }

  click(spec: ElementSpec) {
    return this.act(spec, 'Click', (element) => element.click());
  }

  fill(spec: ElementSpec, value: string) {
    return this.act(spec, 'Fill', (element) => element.fill(value));
  }

  check(spec: ElementSpec) {
    return this.act(spec, 'Check', (element) => element.check());
  }

  select(spec: ElementSpec, value: string) {
    return this.act(spec, 'Select', async (element) => {
      await element.selectOption(value);
    });
  }

  private act(spec: ElementSpec, action: string, run: (element: Locator) => Promise<void>) {
    return test.step(`${action} ${spec.key}`, async () => run(await this.find(spec, action)), { box: true });
  }

  private visible(selector: string): Locator {
    return this.page.locator(selector).filter({ visible: true });
  }

  private async find(spec: ElementSpec, action: string): Promise<Locator> {
    const primary = this.visible(spec.primary);
    try {
      await primary.waitFor({ timeout: this.primaryTimeout });
      if (this.recording) await this.record(spec, primary);
      return primary;
    } catch (error) {
      // Only "not found" is healable. Two matches, a closed page and so on are real problems.
      if (!(error instanceof errors.TimeoutError)) throw error;
    }

    const notFound = `Element "${spec.key}" not found with its locator: ${spec.primary}`;
    if (!this.enabled) throw new Error(`${notFound} (healing is off)`);

    for (const fallback of spec.fallbacks ?? []) {
      const element = this.visible(fallback);
      if ((await element.count()) === 1) {
        this.report(spec, action, { to: fallback, strategy: 'fallback', score: null, runnerUpScore: null });
        return element;
      }
    }

    const fingerprint = loadFingerprint(spec.key);
    if (!fingerprint) throw new Error(`${notFound}. No fallback matched and no fingerprint is saved.`);

    const candidates = await this.page.locator(CANDIDATE_SELECTOR).evaluateAll(describeElements);
    const { best, bestScore, runnerUpScore, accepted } = rank(fingerprint, candidates);
    if (!best || !accepted) {
      throw new Error(
        `${notFound}. Healing refused: best match scored ${bestScore.toFixed(2)}, ` +
          `second ${runnerUpScore.toFixed(2)}. The element was probably removed.`,
      );
    }
    this.report(spec, action, { to: best.selector, strategy: 'fingerprint', score: bestScore, runnerUpScore });
    return this.page.locator(best.selector);
  }

  private async record(spec: ElementSpec, element: Locator) {
    const [description] = await element.evaluateAll(describeElements);
    if (description) saveFingerprint(spec.key, description);
  }

  private report(
    spec: ElementSpec,
    action: string,
    match: Pick<HealingEvent, 'to' | 'strategy' | 'score' | 'runnerUpScore'>,
  ) {
    this.events.push({ key: spec.key, action, from: spec.primary, url: this.page.url(), ...match });
  }
}
