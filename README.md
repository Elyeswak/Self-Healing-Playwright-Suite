# Self-healing Playwright suite

End-to-end tests for the [Bellatrix demo shop](https://demos.bellatrix.solutions/), written in TypeScript with Playwright.

- **Self-healing locators:** when a locator breaks, the suite finds the element again and reports the change.
- **Dashboard:** every CI run on `main` is published to GitHub Pages with pass rate, failures and healed locators.
- **Jira bugs:** a failed test creates a bug with the error, steps, trace and screenshot. A repeat failure adds a comment instead.

## Run it

Needs Node 22 or newer.

```bash
npm ci
npx playwright install chromium
npm test
```

| Command | What it does |
|---|---|
| `npm test` | Browser tests in Chromium |
| `npm run test:ui` | Playwright's interactive mode |
| `npm run test:unit` | Scoring, Jira and history logic, without a network |
| `npm run typecheck` | TypeScript check |
| `npm run fingerprints` | Record what each element looks like now |
| `npm run jira:dry` | Print the bugs the last run would create |
| `npm run dashboard:build` | Add the last run to a local dashboard in `site/` |
| `npm run dashboard:serve` | Open it at http://localhost:4173 |

## How it works

```
tests -> page objects -> healer -> site
  |
  +-> reporter -> results/run.json -> Jira bugs
                                   -> dashboard (gh-pages branch)
```

### Healing

1. Wait up to 5 seconds for the element's normal locator.
2. Try its hand-written fallback locators. A fallback must match exactly one visible element.
3. Compare every visible control with the saved fingerprint: text, id, name, label, placeholder, classes, form and tag.
4. Accept the best match only if it scores at least 0.55 and leads second place by at least 0.15. Otherwise the test fails.

A healing suite can hide real bugs, so:

- Only actions heal. Assertions never do.
- Healed tests are marked as healed, with the old and new locator.
- Code is never changed automatically. A person reviews each suggestion.
- One test deletes the "Add to cart" button while similar buttons stay on the page, and checks that healing refuses.
- `HEAL=off` switches healing off.

### Jira

- Bugs are matched by a label made from the test and its error, so the same failure does not create a second bug.
- Flaky tests that pass on retry do not create bugs.
- If more than half of the tests fail, one "site or test suite is down" bug is created.
- Pull requests never create bugs, and the tests never have access to the Jira token.

## Limits

- The demo shop has no backend: its cart, users and orders live in the browser. This suite tests the interface only.
- The healing tests change the page in the browser to imitate a release. The dashboard labels these "Simulated".
- The dashboard is public and read-only.
