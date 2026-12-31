# Working on TraceDocs Next

**31 December 2026 · Register download.** For the comparison-to-register handoff, run the packaged site suite and both portable modes. Test both PDF references, cancellation, Back, old workspace replay and decision reset. Keep commercial materials out of the public branch.

For the browser register, exercise the extracted package in English and Spanish. The focused run is `TRACEDOCS_CHECK_REGISTER_ONLY=1 npm run test:site`. Repeat without the filter before handoff. Inspect the active edition, upstream cause and historic read-only state.

Run `npm run test:register` and `node examples/register-agent.mjs es` for register work. Never accept a tool-supplied path, expose the register over HTTP or transfer a retain decision to a different evidence binding.

Run `npm run test:scope` after context changes. Preserve the pre-transfer checkpoint 82037d0 and first measurement 5e8a45b. Use --legacy for rule 3. Old review IDs must never carry an implicit approval to new versions.

For industrial work run `node acceptance/industrial/run.mjs` and `node acceptance/industrial/challenge.mjs`. Preserve the first measured snapshot at a681ab2. Keep the strict failures visible. Check both PDF revisions and both languages before packaging. See [the operator manifest](docs/releases/2026-12-30-sop.md).

Read PROJECT_STATE.md, NEXT_STEPS.md, DECISIONS.md, RESEARCH_LOG.md and BENCHMARK_RESULTS.md before choosing work. Check git status and preserve existing changes. Work on topic branches. Production, main and shared model quotas require separate decisions.

* Work in English. Use English for identifiers, comments, diagnostics, documentation, package instructions, commit messages and pull requests. Preserve localized UI strings, linguistic rules, original quotations, reference data and third-party material. See [language support](docs/localization.md).
* Use Node 22.13+ (24 recommended) and Python 3. Install locked development tools with `npm ci`. Run `npm run build && npm run validate && npm test`. Never edit generated worker/index.js or dist.
* Keep all ordinary checks offline. Use synthetic data for smoke tests. Do not commit credentials, private files, raw interaction logs or personal documents.
* Keep source coordinates explicit. A normalized match is never permission to invent a file offset. A changed document, policy or model can invalidate prior evaluations.
* Keep incomplete coverage and negative results visible. Preserve the Jev-led path without keyword filtering. Add tests for disagreements, error paths, schema compatibility and data minimization.
* Keep legacy clients working where possible. Record migrations and update state, evidence and recovery instructions as work changes.

* Treat the seven root continuity files as part of the deliverable. At every substantive milestone persist test results, open failures, the last verified remote reference and exact next commands. Push only the topic branch when authorized. Preserve existing published commits.
* To reproduce the Olfi handoffs run npm run acceptance, python3 experiments/olfi/reproduce.py and, for full ranking replication, the optional SciFact procedure in benchmark/README.md. Never let a shortlist perform semantic verification or prefilter the standard Jev path.
* Keep model runtime files, Drive archives, signed URLs and user data outside Git. Generate portable HTML after the final build. For an independent check run node scripts/benchmark-tables.mjs --check, the CLI examples and the official MCP tests.
* For the agent contracts run npm run schemas -- --check and node --test tests/contracts.test.mjs tests/examples.test.mjs after building. Read docs/recovery.md for the clean-directory drill. The Next inference key is separate from the classic key. Leave both unset for tests.
* For the README download, run npm run portable followed by python3 scripts/package-demo.py --check. Regenerate only with the explicit three-file packager after the browser tests. Keep the [README](README.md), [walkthrough](docs/presentation.md), [quickstart](docs/quickstart.md) and [download instructions](demo/README.md) aligned with the English demo. Test both supported languages.
* Run npm run pilot:demo, npm run test:pilot and node --test tests/evaluator-profiles.test.mjs tests/provider-fixtures.test.mjs when changing evaluation or access. Keep the synthetic issuers and ledger in experiments, separate from the running app. Do not copy fixture credentials or activate a transport by default.
* Read docs/releases/2026-12-29-web.md before packaging. Preserve the separate Classic entry, alias redirect and all previous static asset directories. Test controls at the three widths in both languages and both offline modes. The usage simulator cannot activate a provider. Do not mix real credentials into fixtures or sample prices into cost estimates.
* The home page is public_src/index.html. Keep the existing question flow at classic.html. Build the static package after npm run build with npm run build:site. Run npm run test:site and npm run acceptance:policy. Keep the browser-only build free of provider clients, PHP, keys, server configuration and source data. Keep the two-snapshot engine independent of Jev scoring. Document regressions, including the intentional strict gate failure.
