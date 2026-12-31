# Changelog

## 0.8.0-dev · 31 December 2026

- Track a dated comparison in the bilingual register and reopen both PDF previews during the same session. History replay starts with fresh decisions.
- Include the register, read-only history and graph export in the offline download. Verify historical rule migration before accepting new decisions.
- Document rule 5 results separately from earlier measurements and show the remaining false alarms.

## 0.8.0-dev · 30 December 2026

Added a bilingual SOP-17 PDF review, queue disagreement navigation, [an industrial benchmark](acceptance/industrial/README.md) and an offline experimental warning. See the [package manifest](docs/releases/2026-12-30-sop.md). The public website still serves the earlier version.

## 0.8.0-dev · 28–29 December 2026 · development only

### Bounded agent evaluation

* Added [evaluator profiles and receipts](docs/evaluator-profiles.md) for Node and MCP, with opt-in plan binding and duplicate guards. Retained the original unpinned request shape.
* Added two offline structured judgment fixtures and a separate identity, scope, reservation and restart [experiment](experiments/pilot/README.md). No paid feature is live.
* Tested an exact batch-scoped cache key on four large workloads. Published both improvements and the slower batch tail.

### Website and policy review

* Reconciled Olfi’s published models preview and Classic links. The branch now measures local sample work separately from the simulator, keeps controls across languages and tests both languages at three widths.
* Added the SDK decision queue example and the first end-to-end reuse study, including unfavorable latency results.

* Added the bilingual homepage, interactive six-answer demo, private browser review desk, source highlighting, manual decisions, portable workspace and a separate SiteGround archive builder.
* Added two-snapshot review, reference relocation, typed agent summaries, decision queues and CLI replay. Integrated Olfi’s third acceptance handoff and published missed restrictions.
* Moved the old browser question flow to `/TraceDocs/classic.html` in this branch. Existing API paths remain. The static deployment archive does not include that legacy runtime. The portable ZIP now includes both `TraceDocs.html` and the original `TraceDocs-Next.html`.

### Added

* [Illustrated walkthrough](docs/presentation.md), [developer quickstart](docs/quickstart.md), [localization guide](docs/localization.md) and a [downloadable offline demo](demo/README.md) with reproducible checksums.
* Local PHP 8 compatibility checks and stricter classic MCP validation for unexpected arguments.
* Bilingual Studio, local extraction, complete-answer auditing, exact extracted text references, explicit coverage, a source comparison view and inspectable graph.
* Time-bounded source scope, known-dependence grouping and removal sensitivity. Optional Jev adapter with a pinned model, request budgets and explicit uncalibrated signals.
* Local receipts, offline replay, W3C-style JSON-LD selectors and draft 2020-12 contracts for agent tools and exports.
* Private Node JSON and streaming interfaces, official MCP SDK stdio and Streamable HTTP clients and revocable browser-agent reads.
* Original Olfi acceptance fixtures, reproduced retrieval study, optional reading suggestions, 1,200 synthetic benchmark cases, a SciFact protocol and an independent MeaningCI regression adapter.

### Changed

* English is now the repository language and the default for Studio, the portable ZIP, the CLI demo and HTTP example. Use `?lang=es`, the language selector or `demo es` for Spanish. Both source fixtures retain their own quote coordinates. The [previous handoff](docs/recovery.md#recovery-points) remains available by commit.
* The mobile claim button now keeps a 44-pixel minimum height for short, single-line translations.
* Node 22.13+ is required for the revised PDF reader. Bundled PDF.js and JSZip were updated with integrity checks. Unsupported geometry is withheld.
* Classic question routes remain available at their former paths. Next tools are separate. A classic Jev key cannot activate Next. A Next key cannot activate classic. See [deployment and migration](docs/deployment.md).
* Next retention is opt-in and time-limited. Export validation rejects invalid formats before dereferencing a handle. The static demo disables all data routes.

### Known issues

* The local baseline misses paraphrases and many contradictions. SciFact transfer was poor. The optional NLI and Olfi arms have different goals and costs. See [all results](BENCHMARK_RESULTS.md).
* PDF image-only pages, visual structure, multi-hop reasoning, independent human validation, broader interoperability and the exact older public deployment remain open. See [release criteria](ROADMAP.md).

## 0.7.0 RC1 · starting point

The [candidate commit](https://github.com/Milothik/TraceDocs/commit/32f5837b4464cfc49443e3c5d14f82db1de09387) preserved source coverage and isolated evidence across document changes. See [measured comparison](docs/baseline.md) and [earlier releases](CHANGES.md).
