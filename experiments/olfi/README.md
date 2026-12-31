# Second Olfi handoff · candidate retrieval v0.1

The original five source files are frozen under reference/. This direct contribution was recovered from the project folder on 29 December 2026. Its archive fingerprint and independently measured numbers are in [the ledger](../../BENCHMARK_RESULTS.md). The original manifest identifies the entire archive including files intentionally left outside Git. Only synthetic fixtures and aggregate reports are used here. No SciFact text, user correspondence, personal paths, tokens or access links are needed.

Run `python3 experiments/olfi/reproduce.py` from the repository root to verify the 14 unit tests and the acceptance ranking output with the original fingerprints. Add a path to the model-free [SciFact assets](../../benchmark/DATASETS.md) for all 1,109 claims. The full run needs NumPy 2.3.5.

```sh
python3 benchmark/assets.py fetch data/bench
.venv/bin/python experiments/olfi/reproduce.py data/bench
```

This runner verifies the input files, unpacks three named regular archive members in an isolated temporary directory and compares parsed reports. Per-claim timing is machine-dependent. The official training and development data contain different claim populations. Only already cited articles are searched. Scores are heuristic ranking values. The character component uses deaccented terms while the returned text and both offset spaces remain original.

Reference code is retained to support reproduction. It materializes all passage character grams and can use substantial memory. Do not expose this reference implementation as an unbounded upload service. The production-facing engine must bound work separately. The candidate count, inclusion of neighboring content, source segmentation, index coverage and entailment verdict are distinct. A 5-passage shortlist is never an exhaustive evidence audit.

The matched-budget report compares two positive-score lists truncated to the minimum number actually returned on each claim, up to k. It resamples annotated **claims**. Shared abstracts induce dependence. Prefer linked-abstract resampling for direct comparisons in the Next protocol. See [training](results/results-train.json), [development](results/results-dev.json), [matched development](results/matched-budget-dev.json) and [fixture](results/results-acceptance.json) outputs.

## Next integration · 29 December 2026

[The bounded port](../../public_src/next/olfi.js) consumes the existing fragment index. It keeps offsets, source spelling, record IDs and document versions unchanged. Ranking features use decomposed case-folded characters with combining marks removed. Word BM25 normalized to its maximum contributes 47%, character-gram cosine 30%, weighted term coverage 15%, bigram coverage 6% and local neighbor coverage 2%. These are fixed heuristics from the handoff. No training on SciFact labels was performed here. The method is a reading suggestion only.

The port computes character frequencies in two passes so that only one passage's character map is held alongside aggregate counts. It caps the feature calculation at 150,000 extracted UTF-16 units, 4,000 eligible fragments and 320,000 character grams. If any cap is exceeded, the method returns to BM25 over the complete eligible set and exposes FEATURE_BUDGET. These are work limits, not an operating-system memory guarantee. Known evidence, inactive sources and flagged instruction passages are excluded from both methods. No cross-document or skipped-passage context is used. Tie-breaking uses fixed identifier order. The original implementation uses locale-sensitive order. Structural segmentation and instruction handling differ from the original standalone experiment.

Run the paired comparison with `node experiments/olfi/compare.mjs --assets data/bench --out data/comparison.json`. This evaluates the same active sentence boundaries and the same claims across arms. It checks every returned ID, quote and score against the reference hybrid on those inputs. The script refuses to reuse the protocol if local rules start filtering verified evidence on SciFact. The stored [comparison](results/next-comparison.json) uses 247 linked-source groups across 300 development claims, with 2,000 paired resamples. Intervals below are in percentage points of micro evidence recall, with no multiple-comparison adjustment.

| Comparator | Cap | Matched candidates | Olfi hits vs comparator / 366 | Paired change (95% interval) | Complete rationale pairs / 188 |
| --- | ---: | ---: | ---: | --- | ---: |
| Next BM25 | 3 | 880 | 202 vs 198 | +1.09 (−1.27, +3.55) | 151 vs 150 |
| Olfi BM25 | 3 | 804 | 201 vs 202 | −0.27 (−1.27, +0.57) | 150 vs 151 |
| Next BM25 | 5 | 1,410 | 257 vs 244 | +3.55 (+0.71, +6.34) | 170 vs 164 |
| Olfi BM25 | 5 | 1,203 | 246 vs 243 | +0.82 (−1.39, +2.86) | 164 vs 162 |

The comparison at five against the existing Next baseline merits an opt-in option. The difference against Olfi's own alternative BM25 remains uncertain. Candidate counts can vary because zero scores are dropped. Equating counts does not equate reading time, byte length or reviewer effort. No evidence that this ranking improves final answers has been established. Keep the existing default available and evaluate on an independent collection.
