# Working on TraceDocs Next

Read PROJECT_STATE.md, NEXT_STEPS.md, DECISIONS.md, RESEARCH_LOG.md and BENCHMARK_RESULTS.md before choosing work. Check git status and preserve existing changes. Work on topic branches. Production, main and shared model quotas require separate decisions.

* Use Node 22+ and Python 3. Install locked development tools with `npm ci`. Run `npm run build && npm run validate && npm test`. Never edit generated worker/index.js or dist.
* Keep all ordinary checks offline. Use synthetic data for smoke tests. Do not commit credentials, private files, raw interaction logs or personal documents.
* Keep source coordinates explicit. A normalized match is never permission to invent a file offset. A changed document, policy or model can invalidate prior evaluations.
* Keep incomplete coverage and negative results visible. Preserve the Jev-led path without keyword filtering. Add tests for disagreements, error paths, schema compatibility and data minimization.
* Keep legacy clients working where possible. Record migrations and update state, evidence and recovery instructions as work changes.
