# Offline multilingual inference experiment

This is an opt-in CPU provider. Install the optional controls described in [dataset notes](../../benchmark/DATASETS.md). The first two installation commands below download packages, data and weights. The inference process accepts only a claim and passage over anonymous pipes. It inherits no API credentials. All files remain local during inference.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r benchmark/requirements.txt
.venv/bin/python benchmark/assets.py fetch data/bench --models
export TRACEDOCS_PYTHON="$PWD/.venv/bin/python"
node experiments/nli/acceptance.mjs data/bench data/olfi-local-nli.json
node scripts/tracedocs.mjs audit --nli data/bench --guarded < examples/audit-en.json > data/sample-nli.json
node scripts/tracedocs.mjs replay < data/sample-nli.json
```

Use a new path for the acceptance result. The script refuses to overwrite an existing report. Use audit or exhaustive mode. The experiment has no discovery policy. Use only a trusted Python runtime. The pinned ONNX and tokenizer files are verified before inference. No weights are committed. The SDK caller must close the adapter in a finally block.

One premise–hypothesis pair is evaluated at a time. The direct rule uses the model's entailment or contradiction signal at 0.80. Neutral and low signals give UNRELATED. In guarded mode a non-UNRELATED local rule takes precedence. Otherwise the threshold is 0.95. The model metadata specifies entailment, neutral and contradiction in that order. Thresholds are uncalibrated controls. A broad inference links the whole fragment. The guarded version can link a smaller rule-selected span. Inspect the trace choice for local-rule vs nli. Cache scope is the caller's handle and model instance. Cancellation closes the child. Any truncated 256-token pair fails coverage in this adapter. The benchmark separately records truncation for its batched ranking controls.

## Olfi development cases · 2026-12-28

[Row-level comparison](results/olfi-v1.json) · [fixtures and citation mapping](../../acceptance/README.md). Every run used all 46 submitted pairs. All 72 audits were reproduced offline with replay. The model replay reused stored observations.

| Method | Status ES | Status EN | Exact spans / returned / required | Supplied citation state | False supports | NLI calls | Model input tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Local 1.1 | 5/12 | 5/12 | 8 / 8 / 30 | 6/10 | 0 | 0 | — |
| Direct | 6/12 | 7/12 | 9 / 13 / 30 | 6/10 | 0 | 46 | 1,196 |
| Guarded | 6/12 | 6/12 | 10 / 10 / 30 | 6/10 | 0 | 38 | 999 |

No truncations occurred here. An independent long-premise smoke check produced EVALUATION_INCOMPLETE. The direct method found the two permission conflicts (ES03, EN03) and one English quarantine case. It incorrectly contradicted the Spanish cross-document and dated claims. All methods missed key-value records, occurrence ordering and the partially supported compound claim. These 12 paired templates are development material. Zero observed false supports on a small set gives no general safety guarantee. Keep this provider experimental. No comparison to live Jev was performed.
