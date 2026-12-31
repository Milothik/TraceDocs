# Measurement ledger · 2026-12-31 UTC

**31 December 2026 · Register download.** The integrated build passed 188 Node tests with legacy fixtures, the scope suite, benchmark table check, schema check and artifact validation. The packaged site passed 47 inspected states per engine in Chromium 156, Firefox 162 and WebKit 27.2, including automated accessibility and overflow checks. Both offline modes passed the transfer, PDF preview and Back tests. These are engineering checks on synthetic inputs. They do not measure field accuracy.

**07:51 UTC · Interface checks.** 13 focused register views in each of Chromium 156 and WebKit 27.2 passed the configured automated axe checks and page width assertions. Includes English and Spanish, 320, 390 and 1440 px, keyboard, replay, historical edit protection, both source PDFs, interrupted trust via a changed head and importing a previous workspace without its decisions. Three graph tests passed. These checks measure UI behavior only.

## 30 December · Dependency register checks

Sixteen core, store and transport checks passed. In both language versions of one fictional workflow, four of five recorded decisions went stale and the unrelated instruction stayed reviewed. One of three concurrent writers succeeded. These are functionality checks with simulated human input.

## 30 December · [Scope sensitivity and false alarms](acceptance/scope/README.md)

First transfer rule 4 found 21/22 mandatory changes versus 3/22 under rule 3, with eight versus two false alarms. Rule 5 retest found 22/22 after inspecting a miss. On the original 100 industrial actions it finds 38/38 and scores 96/100 overall, below the literal baseline of 98/100. Run `npm run test:scope`. Historical strict failures remain reproducible via --legacy or first transfer without --retest.

## 30 December · [Industrial actions](acceptance/industrial/README.md)

100 authored actions, 38 requiring review. Browser rules found 33, literal comparison 38, post hoc warning 38. Exact-action totals were 91, 98 and 96 respectively. The strict gate fails. The alternative misses a restriction in a separate block. Browser receipts for the separate SOP example replay in both languages.

Development evidence only. Distinguish extraction, proposed candidates, accepted evidence, correct source locations and correct documentary decisions. No claim of superiority or calibrated truth probabilities. No hosted inference was used for the experiments below. [Earlier integration observations](docs/baseline.md) used two one-block evaluations from the private MCP.

## Workload engineering · 29 December 2026

[Six controlled policy workloads](benchmark/policy-scaling.md) showed equal audit IDs and 230/230 known source locations across the four large synthetic cases. The original reuse implementation was slower at the median than an equivalent no-reuse review on five of six workloads. On the middle edit it performed 20,005 rather than 40,000 local evaluations but took 744.70 ms compared with 547.75 ms. These are elapsed times on the development host. See [raw samples](benchmark/results/policy-scaling-a20ae6c.json) for p95 and process memory.

A [12-repetition confirmation](benchmark/results/policy-scaling-v2.json) reduced middle-edit p50 from 668.63 to 409.83 ms with identical reports. Repeated text improved from 411.14 to 241.56 ms. The English demo p50 and the 100-statement p95 worsened. Review [the paired table](benchmark/policy-scaling.md) before generalizing.

## Provider and trial controls

Eight profile tests, eleven checks of two simulated protocols and thirteen isolated [pilot checks](experiments/pilot/README.md) passed on 29 December 2026. A six-connection trial race produced one reservation for one account and two for six identities under a two-reservation global cap. These are engineering controls. No model quality, financial margin, Google interoperability or third-party account demand was measured.

## Independent handoffs

[Olfi acceptance](acceptance/README.md) uses 24 bilingual development cases from 12 phenomena. Rules 1.1 correctly classified 10/24 with 8/30 exact evidence locations. [Direct local NLI](experiments/nli/README.md) classified 13/24 with 9/30 exact locations. The guarded model scored 12/24 with 10/30. Each needed 46 pair judgments. These two methods use real offline weights. The live Jev comparison is unmeasured.

The second archive has SHA-256 112f687549c44f48c1e44e208cdcb1d2e33735a2328892c759a04ec1d552baaf. Its 18 manifest entries passed and its acceptance fixture is byte-identical to the first. The handoff's 14 tests passed on Node 24.22.3. Repeating the three scoring scripts on the verified SciFact archive and the acceptance cases produced the same per-case ranks, scores, ranges, summaries and matched-budget tables after discarding elapsed time. The 809 training and 300 development claims use only the already cited abstracts. SciFact dev has 188 claims with annotated evidence, 366 distinct claim–sentence targets and 112 without annotated evidence. The hybrid combines local word and character features with context. No hosted provider or model weights are required.

| Second handoff · SciFact dev | Hits / 366 | Complete rationale / 188 | Candidates on 112 cases with no annotated rationale |
| --- | ---: | ---: | ---: |
| BM25, up to 3 | 202 | 151 | 258 |
| Hybrid, up to 3 | 203 | 152 | 336 |
| BM25, up to 5 | 243 | 162 | 357 |
| Hybrid, up to 5 | 259 | 171 | 543 |

Under equal actual candidate counts per case at a cap of 5 the gain shrinks to 246 vs 243 hits. The claim-resampled 95% interval for the difference in recall is −0.86 to +2.62 percentage points. At 3 it is 201 vs 202, interval −1.27 to +0.56. The higher unconstrained recovery requires extra reading. On the 24-case fixture the hybrid finds 26/30 exact candidate ranges at 5 and covers 30/30 by their union excluding whitespace. These are candidates. They cannot be counted as verified citations.

## TraceDocs controls

* [Source definitions](benchmark/DATASETS.md) describe 1,200 synthetic perturbations of 50 facts split by origin. Development has 720 cases. Local audit 1.1 classified 502/720 correctly with 32 false supports in 270 non-supported cases. [MeaningCI](docs/meaningci.md) found an inconclusive aggregate comparison between audit and balanced and warnings on coverage and abstention. Paired checks found 164 lost correct decisions and an unchanged zero-success semantic channel.
* On the same 300 SciFact dev claims, Next's BM25 at 3 recovered 198/366, dense 197/366 and reciprocal rank fusion 201/366. Tokenization and selection differ from the second handoff. Rules recovered zero annotated sentences. Direct NLI recovered 42/366 and the guarded control 18/366. Counting two truncated model inputs as incomplete reduces exact statuses to 132/300 and 124/300. The initial result that counted these as fully read has been superseded.
* [Paired XQuAD study](docs/research/preview-study.md) tested excerpt exposure with 1,190 bilingual pairs. The balanced preview cannot be assumed to preserve whole spans more often than a leading excerpt.
* The release gate stays closed. Model decisions, retrieval accuracy, locators, and agent performance require separate evaluation. No independently annotated blind final set has been run.

## Completed source-disjoint comparison

[Tables and machine-readable reports](benchmark/results/v1/README.md) retain every arm, denominators, missing metrics, intervals, per-language and per-domain breakdowns. [Reproduction](benchmark/README.md) explains the exact controls and [the second Olfi comparison](experiments/olfi/README.md) can be independently rerun. Results cover all 1,200 synthetic cases and 300 SciFact dev claims. One interrupted test run resumed from 210 of 240 score records after verifying the checkpoint fingerprint. All synthetic tokenizer checks found zero truncation. No tuning on this test split preceded its scoring. Its public templates make it unsuitable as a future blind test.

On 240 synthetic test cases from 10 sources, all-fragment local rules scored 154 correct statuses, 154/260 evidence recall, 4/40 contradictions and 18/90 false supports. Guarded NLI scored 195 correct, 195/260 recall, 25/40 contradictions and 9/90 false supports. The paired status difference was +17.08 percentage points (group bootstrap 95% interval +11.25 to +21.67). The precision of its citations was 190/196. This comes at a measured p95 of 3,315 ms including batched model time vs 6.63 ms for local audit. Its much poorer SciFact transfer prevents a general performance claim. The local adapter remains opt-in.

Fast reduced local calls on the synthetic test from 4,860 to 2,160 and lost 11 recovered units. Balanced used 2,268 and lost 2 units. Both produced 60 incomplete decisions and only 103 correct statuses. In the fixed simulated provider comparison, main recovered 100/260 units, RC1 110/260 and Next audit 120/260. No live Jev rank or cost can be inferred from this control.

## Identical input comparison for the browser port

[The second Olfi study](experiments/olfi/README.md#next-integration--29-december-2026) repeats retrieval on the same TraceDocs fragment boundaries with a paired bootstrap over 247 linked abstract groups. At equal actual candidate counts per case and a cap of 5 the bounded port returned 257/366 vs 244/366 for the existing Next BM25. The paired change was +3.55 percentage points (95% interval +0.71 to +6.34). At 3 it recovered 202 vs 198 with an interval spanning zero. Compared against the original Olfi BM25 at 5, the linked-group interval spans zero too. The latter is a different comparator and budget. Keep both choices available for manual review. No semantic-verification result is implied.

## Reproduction after the language update

On 29 December 2026 the unchanged [Olfi acceptance corpus](acceptance/README.md) again yielded 10/24 correct claim states, 6/10 citation checks and 8/30 exact evidence locations across 46 local judgments. The offline candidate reproduction and the benchmark table check matched the published data. The [two localized demonstrations](docs/localization.md) are interface regression examples. They add no cases to the evaluation sets. No scientific ranking, model comparison or hosted inference was rerun for this documentation change.

## Policy changes · 29 December 2026

[Reproduce and interpret the cases](acceptance/policy/README.md). Local rules, synthetic development scenarios, no hosted provider calls. Evaluation labels describe the intended review action. EN and ES pairs are correlated. No confidence interval or general accuracy claim is justified by these samples.

| Set and method | Correct actions | Missed mandatory reviews | False alarms | Missed citation moves |
| --- | ---: | ---: | ---: | ---: |
| Olfi 03 · previous audit proxy at eeddc5c | 30/38 | 6/26 | 2/8 | 0/4 |
| Olfi 03 · Olfi warning experiment | 34/38 | 0/26 | 4/8 | 0/4 |
| Olfi 03 · native impact | 34/38 | 0/26 | 4/8 | 0/4 |
| Additional probes · original proxy | 8/16 | 8/10 | 0/4 | 0/2 |
| Additional probes · native at 9b94ab7 | 13/16 | 3/10 | 0/4 | 0/2 |
| Additional probes · after rule development | 16/16 | 0/10 | 0/4 | 0/2 |
| Further contrasts · native | 5/8 | 2/4 | 1/3 | 0/1 |

The historical implementation passed 496/496 receipt, citation, extraction, cache, source and diff checks despite six action misses. The current rule overflags equivalent paraphrases and unrelated analytics restrictions. On the final eight contrasts it missed an application block and an indirect authorization requirement, and overflagged a transport priority clause. The strict release check remains red. No evidence of general superiority over Olfi’s warning rule or of safety for automatic reuse.
