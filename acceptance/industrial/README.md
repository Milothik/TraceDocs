# Controlled revisions • protocol 1

Freeze before measurement. Twenty authored fictional revision pairs, five checklist items each. One domain per pair. Groups 01–15 development, 16–20 reserved transfer. Shared construction templates make this a smoke test. These are neither independent customer observations nor human adjudications. Once measured the transfer groups are exposed. Obtain fresh, source-disjoint material before tuning. No paid calls.

Each JSON row defines an old instruction, replacement (null means withdrawn), change type, a stable control, a relocated instruction, a second stable control and an obsolete instruction. The generator assigns exact 1-based line citations in A, explicit B locations or absence, reason and action. A relocation requires citation repair. A narrower condition or missing provision requires review even without contradiction. An editorial equivalent should stay. A keep prediction never grants approval. The control affected by relocation is preserved at the same ordinal. Cases use extracted text only. Missing evidence is not proof of rescission.

Compare all-fragment local rules with an exact-line relocation baseline. Count mandatory misses, action confusion, falsely retained items, quote integrity and correct destination, plus latency by pair. Measure first run on a quiet machine for timing comparisons. Critical failures or incorrect source attribution block release. Gate with --strict. Measure candidate recall at equal budgets separately before introducing retrieval. Never assign model cost or human time from simulations.

Next protocol requires independent dual annotation with adjudication, evidence across referenced documents, inconsistent effective dates, repeated spans, OCR and missing-page failures, merged cells and columns. Require unchanged binary hashes and exact quote/page agreement. Randomize human-only vs assisted order on unseen matched tasks. Record elapsed time, corrections, unresolved disagreements and failure severity. Preserve a new blind set.

## Reproduce with Node 24

Run from the root after npm ci.

```sh
node acceptance/industrial/run.mjs
node acceptance/industrial/challenge.mjs
node acceptance/industrial/guard.mjs acceptance/industrial/demo/sop-en.json
node acceptance/industrial/run.mjs --strict
node acceptance/industrial/run.mjs --legacy --strict  # rule 3, expected exit 1
```

The first command compares the full output with [current results](results-v5.json). Timing is printed separately and includes the additional line check. Use --record only when deliberately reviewing a new snapshot. The guard command replays one paired input and report bundle before emitting locations for human inspection. A successful replay only shows consistency with the included input. Compare original PDF hashes independently.

## Change since the first test

Rule 5 flags all 38 mandatory reviews including all five historical misses, recovers 20/20 citation moves and produces four false alarms. Overall it classifies 96/100 actions correctly. The exact comparator still scores 98/100. Evidence locations remain 71/79. These cases informed the rule. See the [separate first transfer and retest](../scope/README.md). Use --legacy to compare with the [original](results.json) and --first for [rule 4](results-v4.json).

## Historical results under rule 3

| Method | Correct action / 100 | Mandatory found / 38 | Review flags | False keep | Review F1 |
|---|---:|---:|---:|---:|---:|
| Exact whole line, including relocation | 98 | 38 | 40 | 0 | .974 |
| Browser rules | 91 | 33 | 37 | 5 | .880 |
| Additional line check, post hoc | 96 | 38 | 42 | 0 | .950 |

The baseline benefits from construction. Most items repeat a full line verbatim. It cannot resolve the two paraphrases. The browser also overflags unrelated controls in groups 04 and 13. It misses added obligations or restrictions in 03, 07, 10, 17 and 20. On the first transfer run the browser found 8/10 mandatory reviews and classified 23/25 actions correctly. All 100 evaluations completed. All 174 emitted evidence and context excerpts matched text, line, document and version. For 71/79 surviving or replaced provisions, at least one evidence excerpt was on the target line. These checks say nothing about logical entailment or PDF layout.

The optional guard compares complete supporting lines only after exhaustive evaluation. It can add a warning and cannot remove one. See the [pre-guard snapshot](https://github.com/Milothik/TraceDocs/tree/a681ab2/acceptance/industrial). Its design followed inspection of the failures. The same 100 cases therefore provide no independent validation of the improvement. The four counterexamples include an indirect condition moved below the original sentence that both methods miss and an irrelevant editorial addition that the guard overflags. Keep it outside the browser and default MCP until tested on new sources. No confidence interval over the templated items would establish field reliability.
