# Baseline on 28 December 2026 UTC

## Reconstruct the starting point

The supplied GitHub repository had two branch heads, no tags, 43 reachable commits, no issues or PRs returned by the repository search and no GitHub Actions workflow. The entire RC delta is one commit, 14 files, +330/−53. The following measurements come from **separate detached worktrees**, Node 24.22.3 and Python 3.12.14 on Linux. Times are one run of the test suite, including test overhead, with no live model.

| Revision | Package | Tests passed | Test time | Worker bytes |
|---|---|---:|---:|---:|
| ca600a5dd4a0dbb961def9960a15fc5a24ad5636 | 0.6.9 main | 15/15 | 895 ms | 3,614,324 |
| 32f5837b4464cfc49443e3c5d14f82db1de09387 | 0.7.0 RC1 | 23/23 | 1,819 ms | 3,614,221 |

Both `npm run build && npm run validate && npm test` passed. Validation imports the generated Worker as ESM. It establishes neither deployment parity nor retrieval quality. Reproduce in a full clone with `git worktree add --detach ../trace-base <sha>` and run the commands there. No npm dependencies needed for those two revisions.

## What changed and what was preserved

The September source import and Hypership work moved from a selection demo to a transparent evidence API. Subsequent commits corrected attribution on upload, preview asset references, quotas, document size preflights and visible exports. Later commits mostly record release operations. The old launch plans, gallery and historical verification reports describe dated behavior.

RC1 addresses dropped JSON values and truncation, splits continuations, bounds each group label, reports preview-only coverage and refuses an absence claim on partial review. Browser request revisions prevent stale answer assignment. Node now uses socket identity unless proxy trust is explicit. Both Worker and PHP implement manual JSON-RPC and the same threshold policy. The generated Worker bundles every text asset, including two byte-identical copies of each PDF.js module. PHP is a separate implementation and needs separate validation.

Preserve no lexical veto before Jev, explicit abstention, original document trust boundary, caller-supplied generation, local extraction, versioned traces and bounded calls. RC1 groups 12 blocks once there are more than 24, previews only 225 characters per block and may omit a conflict even when it returns support. It discards contradictory evidence from the selected set. A question match and support for an assertion are different judgments. There is no original-file selector for transformed JSON, PDF or DOCX text. Archive declarations alone cannot enforce decompression limits. The Node quota is serialized in a single process. Worker memory cannot enforce a global limit. Successful requests can require up to 120 serial network calls each.

## Observed interfaces

* SiteGround at <https://noirway.nite.black/TraceDocs/> returned HTTP 200 on status, Jev enabled and a ten-request daily quota. A read-only MCP initialization returned **0.6.10** and protocol 2025-03-26. Six tool names matched the public repository. This differs from both branch version strings. No production change, model request to this site, or inspection of private deployment files was made. Never assume a Git checkout reproduces this deployment.
* The connected private TraceDocs MCP exposed 11 tools. Inspection returned 12 English summaries of Liu et al. Registering and reading back one synthetic passage worked. Its declared expiry was 30 minutes ahead. A retrieved claim trace matched the returned trace. Expiry enforcement and durability were not tested.
* Live budget limited to two one-block evaluations through the connected MCP. Reported pool usage went from 1/10 after the first to 2/10 after the second. Both used Jev 1.14.0. No local key, billable units or invoice was available. No further live evaluations in development.

| Synthetic claim against “The fictional research archive opens on Tuesday.” | Relevance | Evidence | Contradiction | Instruction | Reported ms | Old status |
|---|---:|---:|---:|---:|---:|---|
| Same sentence | .94 | .98 | .06 | .13 | 127 | supported |
| The fictional research archive opens on Friday instead of Tuesday. | .71 | .92 | .92 | .30 | 148 | insufficient_evidence |

These are integration observations only. The second answer illustrates why surfacing counterevidence matters. Neither row measures accuracy or calibration.

## Earlier experiment

The owner's 25 September plan, benchmark report and archived CSV were available via Drive. Recounting its 100 rows gave 252 calls. For 80 answerable variants of 40 facts, text-only, text-plus-heading and top-three-plus-Jev retrieved the annotated section first in 24, 35 and 42 cases. For the other 20 cases they displayed no evidence in 5, 5 and 20. The report's top-three count stayed at 43/80 after reranking. No independent label review. The archive had no raw response cache despite the report mentioning one. This is historical context, excluded from current comparisons and from distributed fixtures. No general past-chat search was available.

## Related designs

* [MeaningCI-Code at e0fd44e](https://github.com/Milothik/MeaningCI-Code/tree/e0fd44e45fe900a8d109f1e0a5b582bf04a1b374) reports a probe method losing to execution tests. The connected MeaningCI MCP describes 32 probes maximum, no persistence and conditional PASS. Keep distribution drift as a review signal only.
* [Olfaria at c66b623](https://github.com/Milothik/olfaria-webmcp/tree/c66b6231847c87937f34d5e12ce7f3ea3713f110) and its connected status demonstrate versioned snapshots and agent-visible graph paths. Transfer shared stable references and provenance. Sensory similarity has no evidentiary meaning here.
* [Domain Context Engine at 81426cc](https://github.com/Milothik/domain-context-engine/tree/81426cceecc631b488422c96f7ee46c751c02136) separates discovery, decisions and compilation, with provenance constraints. Keep that boundary and explicit withheld information. Its ranked lexical discovery would change Jev coverage.
