# TraceDocs Next · state at 2026-12-29 07:41 UTC

Development, no release candidate. GitHub branch [codex/tracedocs-next](https://github.com/Milothik/TraceDocs/tree/codex/tracedocs-next) was published at 95a985514101cfe0ec210de2651ecb93a604df89 and verified using remote refs. The canonical starting point is RC1 32f5837b4464cfc49443e3c5d14f82db1de09387. Main remains ca600a5dd4a0dbb961def9960a15fc5a24ad5636. No merge, production deployment, scheduled automation or additional charge. Use the latest commit on the topic branch when resuming.

## Latest publication

[Portada en español](README.md) · [Descarga portátil](demo/README.md) · [Presentación](docs/presentacion.md) · [English guide](docs/en.md)

The GitHub default branch still points to the original main. The active development branch is codex/tracedocs-next. The latest verified implementation before this documentation change is 2594c77244f8122ef3172c3d87bd151fb63fb728. All code, test fixtures, research and public handoff materials are in the topic history. No private Drive archives, signed URLs or model weights are included. Stop after the GitHub handoff until the owner requests continuation.

## Running software

* The classic engine and six legacy tools remain in place. The [baseline](docs/baseline.md) documents both heads, historical experiments and the observed public 0.6.10 discrepancy. Two synthetic private MCP model calls consumed the chosen validation budget. Continue offline.
* Next shares portable source extraction, claim parsing, evaluation, lineage, temporal scope, coverage, graph and annotations across the browser and Node. Entry point is public_src/next/index.js. Jev is an explicit budgeted adapter with no lexical prefilter. The browser runs local rules. A separate [local ONNX experiment](experiments/nli/README.md) is available.
* Studio runs at /TraceDocs/studio/?lang=es or ?lang=en after npm ci, npm run build and npm start. npm run portable writes a single offline HTML file. The generated dist directory is replaced on each build. [CLI](docs/cli.md) checks an exported receipt against independent sources, replays a full report or exports Web Annotations.
* Node exposes /TraceDocs/api/next/ and /TraceDocs/mcp/next as well as npm run mcp over stdio. Stdio and HTTP were exercised using the official JS SDK 2.6.0 with 2026-07-28 negotiation and legacy HTTP 2025-11-25. Retention is opt-in. Studio and the classic APIs can run without this Node service.
* Automated browser checks covered 14 desktop/mobile states in Chromium, WCAG rule scans, keyboard focus, a 6,000-line file, invalid imports, report downloads and zero external requests. Portable uploads were checked offline both over an intercepted localhost page and a file URL using a Playwright browser. This is not a full accessibility certification or a cross-browser study.

## Olfi and handoffs

* The original Drive handoff passed all 13 manifest entries. The standalone patch was applied against RC1 in a detached worktree and passed 28 tests plus a Chromium smoke test. Next adopted selected fixes, PDF.js 6.5.438 compatibility assets and bilingual fixtures in 6819f6d and d6f1ac0. Pre-handoff recovery is 58800c9.
* A direct listing of the same Drive folder on 29 December found the **second handoff**, timestamped 28 December 22:40:35 UTC. Its SHA-256 and 18 entries matched. The 14 retrieval tests, all 24 acceptance cases and the SciFact train and dev comparisons have been independently reproduced in scratch. See [measurements](BENCHMARK_RESULTS.md). The original archive is preserved outside Git. The original five source files, corpus fingerprints, rerun script and matched summaries are in experiments/olfi. Keep candidate selection separate from evidence adjudication.
* The source register, provider review, [literature review](docs/research/landscape.md), [MeaningCI adapter](docs/meaningci.md), paired regressions and closed-scope benchmarks live in the repository. Remaining tasks are tracked in [NEXT_STEPS.md](NEXT_STEPS.md). Results and limitations matter more than the version number.

## Benchmark checkpoint

All four runs and token checks completed. Reproduce from [benchmark/README.md](benchmark/README.md). The [aggregate tables](benchmark/results/v1/README.md) include all 1,500 cases. Synthetic controls transferred poorly to SciFact. The provisional guarded arm must not become the default based on synthetic results.

## 00:58 UTC · packaging and compatibility

The measured results and both Olfi reproductions are published through b38c7e2. Node 20.20.2 failed two PDF tests due to Promise.withResolvers. PDF.js 6.5.438 declares a minimum of 22.13.0. The package now enforces that floor and identifies the development build as 0.8.0-dev. With TRACEDOCS_LEGACY_BENCH=1, Node 22.24.0 and 24.22.3 each passed 93 tests. Historical documents still describe RC1 where marked. Studio screenshots use the synthetic fixture.

## 01:02 UTC · Olfi review integration

The bounded candidate method is now exposed by reviewPassages, by the CLI ranking flag, by the read_audit review section and by the Studio review dialog. See experiments/olfi/README.md for matched costs and source-group intervals. Browser checks now exercise 14 views including mobile ranking selection. The review method cannot add an evidence edge or skip any initial Jev call. The default remains BM25 at three. The larger method is optional and its work-bound fallback is visible.

## 01:09 UTC · contracts

Remote branch verified at 9b4f6eba8bdb63b563cd6e7b52cb342ed59417bd. Direct Drive folder listing at 01:06 UTC showed no TraceDocs upload after the second handoff. The published draft 2020-12 contracts cover reports, receipts, Web Annotations, HTTP export and seven tools with ten paged variants. Typed checks run before CLI projection and page delivery. Eight invalid HTTP export shapes now fail closed. Previously an empty format could select the entire document. Fourteen focused tests passed including both official SDK transports. Run npm run schemas -- --check and node --test tests/contracts.test.mjs tests/cli.test.mjs tests/next-mcp.test.mjs tests/next-service.test.mjs.

## 01:11 UTC · private operation

d3c4bdd was verified on the remote. SECURITY.md maps data flows, retention, access and provider boundaries. The Node preview now disables all API and MCP paths, a public binding requires an explicit Next token even on loopback, and Next uses TRACEDOCS_NEXT_JEV_API_KEY with its own call ceiling. Enabling one provider path cannot enable the other using a shared environment variable. Eleven focused configuration, retention and official MCP checks passed. No live inference used.

## 01:16 UTC · recovery drill and external documentation

6ff62ffe03e48ef944ef9b7456002b8244fefae7 was verified on the remote. Created and verified a full five-ref Git bundle. Cloned the bundle in an empty directory, ran git fsck --full, npm ci, build, validate, schema checks and 107 tests with historical controls. Spanish replay returned MATCH, zero network calls. The receipt checked both input texts and one range. npm audit reported zero known registry vulnerabilities. Two subsequent integration tests ran examples/agent.mjs via stdio and examples/http.mjs via real authenticated NDJSON. Installation, architecture, API, MCP, data flow, recovery, contribution and agent guides are linked from both README editions. No provider traffic or production changes.

## 07:37 UTC · pre-publication review

The remote branch was read back at 123195f1193d0e4b6c623091cf332bb69843b5f0. GitHub reports main as the default. A direct Drive folder listing and a cross-folder search at 07:37 UTC found no later TraceDocs handoff. The local PHP 8.4.27 test initially found that classic inspect_document accepted unknown fields and empty argument arrays despite its declared schema. The PHP adapter now checks allowed argument keys and distinguishes an empty object from an array. All three isolated checks passed after the fix, including simulated provider errors, quota and preview coverage. The Node suite passed 109 tests with historical controls. No hosted provider calls.

## 07:41 UTC · publication checks

The [technical presentation](docs/presentacion.md) covers ten questions with real Studio captures, the two distinct SciFact tasks and explicit limitations. The Spanish README links directly to the offline ZIP and comparisons with both starting versions. Run npm run portable and python3 scripts/package-demo.py --check for the committed download. It contains only the HTML and LEEME.txt. The HTML has SHA-256 c17b29b73fa2470722ce79682dbb5fbb3a6bb1545e6346a1ea3d119d6d43531f.

Validated build, schemas, 109 Node tests with legacy controls, 3 PHP checks, Studio in 14 states, file ingestion, portable HTML over intercepted HTTP and direct file mode, Olfi acceptance and benchmark table regeneration. The classic import smoke test initially timed out at the default case. Both a diagnostic retry and the unmodified test on a fresh local port passed in Chromium 156.0.8078.79. No cause was established. The portable bundler emits a CommonJS compatibility warning for JSZip. The actual offline DOCX import passed. Neither condition is being silently counted as an accuracy result.
