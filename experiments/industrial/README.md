# Industrial quality pilot · isolated experiment

Target: controlled technical procedures, quality instructions and change review. This is a private candidate, not an update to the live SiteGround page. Keep all existing engines, endpoints, authentication and provider quotas unchanged.

## Run the desk locally

From the repository root, `python3 -m http.server 8765 --bind 127.0.0.1`, then visit `http://127.0.0.1:8765/experiments/industrial/web/`. Add `?lang=es` for Spanish. Load the sample PDFs, compare revisions, select the third statement, inspect the new QA directive and original page. The guard keeps the native UNCHANGED result visible but requires human scope review. The evidence highlight is limited to verified extracted runs with exact offsets and original file hash; where no rectangle exists, display the unmarked original page. A changed related document is not a proven contradiction. No automatic approvals. Upload (local file picker only) two revisions and optionally one related new document in PDF/TXT/MD/DOCX, and enter prior claims with optional stable source fragment reference. Record manual decisions; export queue, source IDs, review/queue hashes and notes. Notes are user-entered and may contain private material; export only to a permitted destination. No network model calls or storage, no login/transmission. Sample file fetches use localhost alone.

The experimental guard marks a previously keep/repair action for scope review when a newly active, removed or changed collection source was not already represented in that item's visible evidence or context. This is a conservative human queue, not automated evidence. The 100-case result is 0 known missed mandatory reviews vs 3 native misses, but 14 vs 4 false alarms. It remains optional and does not alter native reports. Future work: user-verified document dependency mapping, accurate cross-document governing scopes, reviewer disagreement and jointly reviewed relevance, not simply higher warning volume.

## Checks

`node acceptance/industrial/run.mjs` reproduces the 20 groups/100 statements and per-case results. `node --test tests/industrial-guard.test.mjs` checks edge cases. `CHROMIUM_PATH=/path/to/chromium node experiments/industrial/test-desk.mjs` uses Playwright for 1280px English and 375px Spanish, actual rendered synthetic PDF and exact span highlighting, export and external-network blocking. The browser test uses a local allowlisted server. Chromium install is environment-specific; no new application dependency is introduced. Actual scanned pages and complex PDF tables, mobile Safari and independent human review are outstanding. Before release, test real source order/geometry and OCR, evidence adjudication, authenticated multiuser isolation and real provider models.

## Product hypothesis

A laboratory or quality manager updates a work instruction and must decide which previous decisions, checklists or training items require action. The review desk should make that chain explicit: revision -> changed requirement -> impacted item -> exact original evidence -> human decision. MCP and selectable evaluators are retained as infrastructure. Do not market the existing rules as better than RAG or full-context LLM. No price, paid calls, outreach, production replacement, or automatic compliance approvals authorized.
