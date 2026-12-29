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
