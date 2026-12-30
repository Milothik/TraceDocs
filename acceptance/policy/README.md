# Policy change checks

All scenarios are fictional, authored development data. They exercise operational review priorities. Do not equate any of these numbers with real-world documentary accuracy.

```sh
npm run acceptance:policy
node acceptance/policy/run.mjs --strict
```

The first command compares every row and review identifier to [the current ledger](results-v5.json), checks literal ranges against active source versions and blocks network access. The second intentionally exits nonzero while any required review or relocation is missed. Inspect the diff before approving a new ledger with `node acceptance/policy/run.mjs --write`.

The current rule passes the mandatory-review and citation gate on this suite. It still produces four false alarms in Olfi's set and one on the eight further probes. Use --legacy to reproduce [rule 3](results.json), including the two missed reviews, or --first for [rule 4](results-v4.json). Read the [separate scope transfer](../scope/README.md) before interpreting the new result.

## Provenance

Olfi's third project handoff of 29 December 2026 supplied 38 English and Spanish examples, in 19 matched pairs. [The fixture](olfi.jsonl) is byte-identical to `policy-pairs.jsonl`. The containing ZIP had SHA-256 `72ffa1c68556be08fdceaa125fb60c9d06b4fcaa6c4e16090a854564870a02f9`. The fixture has SHA-256 `3a58bf0c4577e82a81687b71622b4093f3c1d359064de67115b86c6d8da10e0f`. The private handoff archive and correspondence stay outside the repository.

The bundled evaluator was run from a clean checkout of `eeddc5c8c9edd20d40095bb6ce5acc00bef0a261`. All 496 technical checks passed. No provider requests were attempted. The result matched the original JSON except for the Node version. The script here independently computes the proxy from the current per-claim audit. The original source, scope-warning experiment and associated historical results are identified in [the measurement ledger](../../BENCHMARK_RESULTS.md).

[Further probes](challenges.mjs) use other topics. Sixteen informed an iteration on precedence, footnotes and suspensions. Eight contrast cases followed and were kept separate. Neither group is blind or human validated.

## Interpretation

* The old proxy requests `review` for anything other than supported, fully checked claims without an instruction warning. A non-valid citation on an otherwise supported claim requests `repair_citation`. The rest are counted as `keep`.
* In the impact report, `MOVED` maps to `repair_citation`, `UNCHANGED` to `keep` and every other result to `review`. The `keep` label is only a comparison convention. Software never authorizes reuse.
* Misses count mandatory reviews assigned another action. False alarms count changes flagged in cases labeled safe to keep. Missed relocations count any other action on a relocation example. The groups have different denominators. An exact unchanged support sentence can coexist with a restriction elsewhere.
* Keep all dated documents, even inactive ones, when reproducing. Days are inclusive at the start and exclusive at expiry. No inferred time zones. Compare the structured collections directly. Flattening annexes destroys the validation target.

Before operational use, evaluate unfamiliar policies with independent labels, blinded adjudicators, actual edit time and correction outcomes. Retain the full diff and alert reviewers to uncited changes. Do not silently convert a prioritization rule into approval.
