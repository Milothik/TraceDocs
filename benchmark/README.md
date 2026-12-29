# Reproducing the benchmark

Start from a full clone. A source ZIP omits the historical revisions needed for --legacy. The default development run uses the synthetic corpus and local logic with no weights or remote inference. The inputs, licensing, model revisions and split digests are documented in [DATASETS.md](DATASETS.md).

```sh
mkdir -p data/bench
node benchmark/run.mjs --split development --legacy --out data/dev.json --records data/dev-records.json
TRACEDOCS_LEGACY_BENCH=1 node --test tests/benchmark.test.mjs
python3 experiments/olfi/reproduce.py
```

Files are created exclusively. Use a new directory for new runs. Do not mix the legacy simulation, the actual Jev integration checks and the model controls. The verified historical sources are loaded from Git and compared via the same deterministic fixture. They expose earlier retrieval behavior on the same passages. The fixture cannot measure any historical Jev model's accuracy. Legacy candidate return has a different meaning from an audited claim decision.

## Optional data and model controls

These commands require disk space for the virtual environment and approximately 536 MB of model files. The first download steps contact PyPI, the official public SciFact S3 endpoint and Hugging Face. They do not submit any local source material. For SciFact without models, omit --models and the predictions flag. On Windows choose the corresponding Python executable in the virtual environment.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r benchmark/requirements.txt
export TRACEDOCS_PYTHON="$PWD/.venv/bin/python"
"$TRACEDOCS_PYTHON" benchmark/assets.py fetch data/bench --models
"$TRACEDOCS_PYTHON" experiments/olfi/reproduce.py data/bench
for split in development calibration test external; do
  "$TRACEDOCS_PYTHON" benchmark/predict.py data/bench "$split" "data/$split-raw.json" || break
  "$TRACEDOCS_PYTHON" benchmark/verify_tokens.py data/bench "data/$split-raw.json" "data/$split-checked.json" || break
  history=--legacy
  if [ "$split" = external ]; then history=; fi
  node benchmark/run.mjs --split "$split" $history --assets data/bench \
    --predictions "data/$split-checked.json" --out "data/$split.json" \
    --records "data/$split-records.json" || break
done
```

The optional Python controls load byte-verified ONNX files, use a CPU execution provider, single-thread sessions and batches up to 16. The language model input never includes gold labels. Every ten cases the runner saves a score-only checkpoint bound to the exact input stream, script and declared model assets. Restart with the same command after an interruption. Only complete JSON outputs are scorable. verify_tokens.py separately checks every input count and the exact positions of 256-token truncations. A truncated NLI pair cannot supply evidence. The dense ranking control records truncations independently. Prediction files are research artifacts, with no authenticity guarantee. Rebuild them from verified weights for independent validation.

## What is compared

* **Context** exposes all in-scope fragments. It is an upper bound on retrieval and includes no answer generator.
* **BM25, dense, hybrid** return up to three candidates. The sparse control drops zero scores. The dense control uses cosine on normalized mean-pooled English MiniLM embeddings. The hybrid combines reciprocal ranks with a constant of 60. These arms have no claim labels.
* **Historical fixture arms** run main and RC1 with the same simulated deterministic judgments. Next runs the fixture with fast, balanced and audit routing. Server versions, network transports and live inference costs are outside this comparison.
* **Fast, balanced, audit** use the real local rules. Exhaustive and audit use the same direct routing. Preview-only exposure cannot establish a full judgment. Partial audits can retain separately labeled passages.
* **NLI and guarded** use observed offline multilingual model outputs. Direct uses an uncalibrated 0.80 threshold for entailment or contradiction. Guarded gives a non-UNRELATED rule decision priority, otherwise uses 0.95. The control precomputes all scores for a fair comparison, including ignored ones. The [interactive experimental provider](../experiments/nli/README.md) can skip calls that a local rule resolved.
* **Olfi** uses a separate segmentation and tokenization protocol. See [the reproduction](../experiments/olfi/README.md). Its hybrid is a word, character and context method. It does not use this benchmark's dense model.

## Interpreting the reports

Evidence precision and recall count unique returned fragment IDs against the union of reference IDs for each input. A complete rationale needs every member of one sufficient reference set. Citation precision requires a matching document, exact selected text, in-fragment range and correct relation. For SciFact it also requires a complete correctly directed rationale. This does not measure overlap with a manually annotated sub-sentence range. Use [the bilingual span suite](../acceptance/README.md) for that.

Status accuracy uses the full decision vocabulary. Claim support accuracy collapses decisions to supported vs all other outcomes. False support uses all non-supported references as denominator. Contradiction recall counts the presence of a contradiction edge on any case containing reference counterevidence, including ambiguous cases. Abstention requires the right reason on insufficient and non-verifiable cases. Incomplete results stay in the denominators. Undefined measures are null. Coverage counts full evaluations divided by eligible pairs. Model call counts for these arms are local invocations or simulated transports.

Intervals use 2,000 source-group resamples with seed 20261228. Paired differences reuse group draws. Synthetic test contains only 10 independent source groups and recurring template patterns. SciFact groups connect claims citing overlapping abstracts. Intervals describe sensitivity to the sampled population. No model is calibrated here. Latency rotates method execution order and adds measured batched ONNX time to replay work for learned arms. Host load, warm state and checkpoints affect latency. Reported RSS is sampled across arms or model processing and is not an allocation profile or hardware-independent peak. Token counts are non-padding model input tokens including special tokens. Costs and billable tokens are null when unobserved.

See [measurement ledger](../BENCHMARK_RESULTS.md), [aggregate tables](results/v1/README.md) and [MeaningCI protocol](../docs/meaningci.md). No hidden final benchmark or real agent completion is implied by these controls.
