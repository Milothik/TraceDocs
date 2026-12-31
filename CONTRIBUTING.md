# Contributing to TraceDocs Next

Use [the installation guide](docs/deployment.md) and a topic branch from codex/tracedocs-next. Read [the current state](PROJECT_STATE.md), [decisions](DECISIONS.md), [roadmap](ROADMAP.md) and [security policy](SECURITY.md) first. Preserve existing behavior for classic consumers or provide a migration.

## Working language

Use English for code, comments, diagnostics, documentation, commits and pull requests. Write walkthroughs and capture screenshots with the English default. Preserve original evidence, localized text, language rules, licensed materials and multilingual fixtures. When changing the interface, check English and Spanish using the [localization guide](docs/localization.md).

## Before editing

* Identify a specific failure or measurable hypothesis. Write the smallest regression example. For a citation defect retain original text, exact expected character ranges, units and document identity. Use synthetic data or redistributable fixtures with a recorded license.
* Never commit private documents, credential files, personal transcripts, signed links, model caches, raw agent traces or generated build folders. Do not edit worker/index.js. Its sources are public_src, worker/runtime.js and tools/build_worker.py.
* Work in separate files or coordinate ownership. Use small commits. Keep old results and any unfavorable comparisons. Explain experimental controls, model identity, budgets, split membership and truncation.

## Checks

From a clean checkout with Node 24 and Python 3, run the following. npm ci may access the package registry. The normal runtime tests do not require provider credentials.

```sh
npm ci
npm run build
npm run validate
npm run schemas -- --check
npm test
npm run acceptance
npm run benchmark
node scripts/benchmark-tables.mjs --check
node examples/agent.mjs
python3 experiments/olfi/reproduce.py
git diff --check
```

With a full Git checkout, enable the historical controls using `TRACEDOCS_LEGACY_BENCH=1 node --test --test-concurrency=2 tests/*.test.mjs`. These use simulated transport. See [the benchmark protocol](benchmark/README.md) for additional licensed assets and CPU runs. For a schema change run `npm run schemas`, inspect its diff and test both valid and forbidden examples.

For browser changes use the project Playwright version. Installation can download a large browser. Test both a local server and the standalone file.

```sh
npx playwright install chromium
npm run test:studio
npm run test:files
npm run test:import
npm run test:portable
node tests/portable-browser.mjs --file
```

Check EN/ES labels, mobile layout, keyboard focus, motion preference, errors, empty states, memory boundaries and request destinations. Record the browser and OS. Automated accessibility scans cannot replace keyboard and screen-reader testing. Run `npm audit` separately and check vendored parsers with the vendor tests.

## Review checklist

Describe the user impact, data boundary, tests actually run and any compatibility change. Link source evidence for research claims. If a method reduces work, include cost and evidence loss on identical inputs. Keep post-audit candidates distinct from judgment. A model score must not become a probability of truth without separate calibration evidence. Never hide a missed passage behind coverage or exclude failures from denominators.

Update the relevant documentation and [continuity ledger](AGENTS.md). Use the private channel in [SECURITY.md](SECURITY.md) for sensitive findings. Do not change main, use shared inference budgets or deploy production as part of routine contribution checks.

For the classic SiteGround adapter, run `npm run test:php` with PHP 8, cURL and mbstring after building. See the [isolated PHP test](docs/deployment.md#local-php-compatibility-check).
