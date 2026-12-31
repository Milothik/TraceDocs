# TraceDocs Next · state at 2026-12-31

**31 December 2026 · Register download.** Confirmed GitHub branch and draft PR #1 at 7ad009a after the handoff change in 3946c70. The [download](demo/README.md) includes the bilingual register and PDF previews. The downloaded ZIP and README matched the local bytes. A detached build at 7ad009a reproduced both manifests. No production deployment or change to main.

**07:51 UTC · Browser register.** [Screenshots and instructions](docs/register.md) cover the web desk, graph and CLI. Commits 2408ed4 and 37f4099 passed three graph tests and focused browser checks in Chromium and WebKit. Last verified remote 44a39b9. Rebuild the offline application after further integration. No change to production.

**07:33 UTC · Register milestone.** Commits c86cdcb, 798c2eb and 04563a1 implement [a portable local dependency register](docs/register.md), CLI and file-scoped stdio. Sixteen checks passed. The SDK reads the root cause of a stale agent review in both languages. Last remote verified 4377984. Do not deploy. The portable and SiteGround releases still refer to the prior candidate until the browser integration is packaged.

**07:21 UTC · Scope rules.** Source moved to rule 5, with compatible rule 3 replay. 31 targeted checks, build, schema generation and the offline scope runner passed. [Frozen transfer and retest](acceptance/scope/README.md). Last verified remote c3f8ea1 is also the recovery point for the prior download. The web delivery still needs rebuilding after the next feature.

**30 December 2026 · Industrial desk.** [Procedure walkthrough](docs/industrial-review.md) · [operator manifest](docs/releases/2026-12-30-sop.md). The working branch now brings up a bilingual PDF review from the home screen. The previous commercial prototype stays isolated. The public installation is unchanged. Verified remote checkpoint 1892242 included the offline demo and the draft review. Read the current [next steps](NEXT_STEPS.md) first.

## Historical state at the earlier checkpoint

**0.8.0-dev · [Draft PR #1](https://github.com/Milothik/TraceDocs/pull/1)** · [Working branch](https://github.com/Milothik/TraceDocs/tree/codex/tracedocs-next) · [README](README.md) · [Portable demo](demo/README.md) · [Technical walkthrough](docs/presentation.md) · [Quickstart](docs/quickstart.md)

The default GitHub branch is main at ca600a5dd4a0dbb961def9960a15fc5a24ad5636. Next started from RC1 at 32f5837b4464cfc49443e3c5d14f82db1de09387. Before the language update, the remote topic branch and draft PR head both resolved to 2c2ec2583ace438c13ddef51ce8a6f81e812ac5e. Preserve this [recovery point](docs/recovery.md). Use the latest remote topic commit to resume. No merge, production deployment, release, automation or extra provider spend.

## Agent plans and one-use pilot · 21:22 UTC

* Last verified GitHub branch and PR head e76ebe4536659824cbe629815aef6b8dca236add. See [the bound plan API](docs/evaluator-profiles.md). Eight profile checks, both HTTP protocol negotiations and stdio passed with the official SDK. No live evaluation. ffa4213 confirms the optimized cache, including tail regressions. Rebuild the portable ZIP after changes to the execution module.
* f269ffd exercises [two simulated protocols](experiments/providers/README.md). 87514d3 and a1e511c cover [an offline ledger and separate test issuers](experiments/pilot/README.md). Run `npm run pilot:demo` and `npm run test:pilot` on Node 24. Thirteen checks passed in the first integrated run. A test initially assumed automatic SDK negotiation, which defaults to the legacy mode in this invocation. Both modes are now explicitly exercised. No live identity provider, hosted grant, user key store or financial transaction was created.
* The next deliverable is a fully checked static refresh for the operator. Server and experiment files must stay outside the deployment. Evaluate indirect restrictions and migration before changing the review rules. Preserve the existing public page.

## Fourth handoff and published website · 21:03 UTC

The remote branch and draft PR #1 both reached **f7236990b3164eed75b649741e507b287010ac13**. The download matched the local ZIP byte for byte. Main is still ca600a5. Olfi independently promoted the earlier static preview. No production writes, model requests or paid features were performed in this review.

1. Read [the public comparison](docs/releases/2026-12-29-web.md) and [SiteGround instructions](docs/siteground.md). Original handoff a20ae6c passed a clean build, 126 Node tests including historical controls, 3 PHP tests, three packaged browser engines and a local Apache restore drill. Olfi’s revision changed the site after that test. The canonical source of the four revised web files is captured at f9739f8.
2. c7b975e and f723699 address language resets, Classic links and the separation between simulated use and measured work. The updated 58-member package passed Chromium 156, Firefox 162.0.1 and WebKit 27.2 on loopback. Each ran 26 selected axe checks including 12 new model and simulator states at 320, 768 and 1440 pixels in English and Spanish. Both offline entry modes passed. This is branch QA, independent of production.
3. 695a4c4 adds the bilingual SDK queue example. 9464ec0 records the negative [cache result](benchmark/policy-scaling.md). A second 12-repetition paired run confirmed lower median times on the four large workloads, with mixed results on the demos. No extrapolation to hosted costs.
4. Fourth handoff priorities are bounded evaluator profiles, isolated identity and permissions, durable reservation and settlement simulations and testing. Hosted access, customer key custody and payments are disabled. The strict semantic gate remains red. Read [the research notes](RESEARCH_LOG.md) before enabling any new API. The connected Classic MCP manifest returned 12 blocks without text, filtering or Jev at 21:02 UTC. This is separate from the branch server.

## Historical status

## Policy review and the third handoff

The last verified starting ref for this iteration was eeddc5c8c9edd20d40095bb6ce5acc00bef0a261 on the topic branch and draft PR. Preserve it for recovery. No main, production or quota changes. The current milestone is a local candidate for isolated SiteGround staging.

* d83c85f introduced two-snapshot review and deterministic CLI replay. 9b94ab7 integrated Olfi’s 38 policy scenarios directly, including annexes and effective dates. fe715a6 added limited context cues. Read [evaluation notes](acceptance/policy/README.md) and [negative results](BENCHMARK_RESULTS.md).
* a283b7c and 767c5ed added the bilingual homepage, interactive examples and browser review desk. Classic moved to /classic.html on this branch. Existing Evidence Studio remains available. Local reviews separate extracted quotes, context signals and human notes.
* ac157fc added review_policy_change to the Node API and MCP. The official SDK negotiated 2026-07-28 and 2025-11-25 over HTTP and 2026-07-28 on stdio. The static package runs without Node.
* ec1a0b6 added the allowlisted SiteGround ZIP. The initial local Apache exercise used the existing .htaccess. The first accessibility pass identified mismatched language names and the first restore test waited for the wrong view. Both were corrected. The corrected ZIP passed Chromium and 13 axe scans on an extracted copy.

## Earlier language handoff

The owner selected English as the project language. Read the [working language policy](docs/localization.md) before editing. The repository documentation, presentation, example clients, primary screenshots and offline download now use English. Spanish remains a product option. Olfi’s source fixtures, generator, manifests and measured results are unchanged. No private Drive archives, signed URLs or model weights are included. Pause after this GitHub handoff until the owner requests further work.

## Running software

* The classic engine and six legacy tools remain in place. The [baseline](docs/baseline.md) documents both heads, historical experiments and the observed public 0.6.10 discrepancy. Two synthetic private MCP model calls consumed the chosen validation budget. Continue offline.
* Next shares portable source extraction, claim parsing, evaluation, lineage, temporal scope, coverage, graph and annotations across the browser and Node. Entry point is public_src/next/index.js. Jev is an explicit budgeted adapter with no lexical prefilter. The browser runs local rules. A separate [local ONNX experiment](experiments/nli/README.md) is available.
* Studio opens in English at /TraceDocs/studio/ and in Spanish at /TraceDocs/studio/?lang=es after npm ci, npm run build and npm start. npm run portable writes a single offline HTML file. The generated dist directory is replaced on each build. [CLI](docs/cli.md) checks an exported receipt against independent sources, replays a full report or exports Web Annotations.
* Node exposes /TraceDocs/api/next/ and /TraceDocs/mcp/next as well as npm run mcp over stdio. Stdio and HTTP were exercised using the official JS SDK 2.6.0 with 2026-07-28 negotiation and legacy HTTP 2025-11-25. Retention is opt-in. Studio and the classic APIs can run without this Node service.
* Automated browser checks covered 16 desktop/mobile states in Chromium, WCAG rule scans, keyboard focus, a 6,000-line file, invalid imports, report downloads and zero external requests. Portable uploads were checked offline both over an intercepted localhost page and a file URL using a Playwright browser. This is not a full accessibility certification or a cross-browser study.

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

6ff62ffe03e48ef944ef9b7456002b8244fefae7 was verified on the remote. Created and verified a full five-ref Git bundle. Cloned the bundle in an empty directory, ran git fsck --full, npm ci, build, validate, schema checks and 107 tests with historical controls. Spanish replay returned MATCH, zero network calls. The receipt checked both input texts and one range. npm audit reported zero known registry vulnerabilities. Two subsequent integration tests ran examples/agent.mjs via stdio and examples/http.mjs via real authenticated NDJSON. Installation, architecture, API, MCP, data flow, recovery, contribution and agent guides are linked from the two README editions available at that revision. No provider traffic or production changes.

## 07:37 UTC · pre-publication review

The remote branch was read back at 123195f1193d0e4b6c623091cf332bb69843b5f0. GitHub reports main as the default. A direct Drive folder listing and a cross-folder search at 07:37 UTC found no later TraceDocs handoff. The local PHP 8.4.27 test initially found that classic inspect_document accepted unknown fields and empty argument arrays despite its declared schema. The PHP adapter now checks allowed argument keys and distinguishes an empty object from an array. All three isolated checks passed after the fix, including simulated provider errors, quota and preview coverage. The Node suite passed 109 tests with historical controls. No hosted provider calls.

## 07:41 UTC · publication checks

The [previous handoff](https://github.com/Milothik/TraceDocs/tree/2c2ec2583ace438c13ddef51ce8a6f81e812ac5e) included a Spanish README, illustrated walkthrough and two-file download. The HTML for that revision has SHA-256 c17b29b73fa2470722ce79682dbb5fbb3a6bb1545e6346a1ea3d119d6d43531f. Use the [current manifest](demo/SHA256SUMS) for the English download.

Validated build, schemas, 109 Node tests with legacy controls, 3 PHP checks, Studio in 14 states, file ingestion, portable HTML over intercepted HTTP and direct file mode, Olfi acceptance and benchmark table regeneration. The classic import smoke test initially timed out at the default case. Both a diagnostic retry and the unmodified test on a fresh local port passed in Chromium 156.0.8078.79. No cause was established. The portable bundler emits a CommonJS compatibility warning for JSZip. The actual offline DOCX import passed. Neither condition is being silently counted as an accuracy result.

## 08:02 UTC · English publication and clean checkout

GitHub branch and draft PR #1 both resolved to 77f71c529807fd5e61f1b124825095b2af8ca44d before this continuity entry. The English title and body were saved on the existing draft. The README, presentation, quickstart, localization guide and package instructions matched their local Git objects. The download returned HTTP 200 and 746,004 bytes, matching the ZIP in the checkout. Its SHA-256 is 8916d0c734874decb40a2f24143749a88c23233e224de19285581e39392286ff. The three entries in demo/SHA256SUMS matched after extraction.

A fresh GitHub clone with Node 24.22.3 and Python 3.12.14 passed locked installation from the local npm cache, build, validation, schemas, README audit and replay, receipt checks in both languages, the MCP example and the portable build comparison. Replay returned MATCH with zero network calls. Each receipt check covered two source texts and one quote range. The CLI examples, code and package use the same English default. A translation supplied as the original source fails verification.

The working tree passed 111 Node tests with historical controls, 3 PHP checks, 16 Chromium states, file and classic import tests, and both offline HTML entry points with TXT, PDF and DOCX. The mobile English one-line tap target failed first and passed after the 44-pixel minimum was introduced. The earlier classic timeout did not recur. The JSZip compatibility warning remains. No hosted inference was used. The existing benchmark tables, Olfi acceptance results and local ranking reproduction matched. Run the commands in CONTRIBUTING.md and demo/README.md to repeat the checks. The research and release gates remain unchanged.
