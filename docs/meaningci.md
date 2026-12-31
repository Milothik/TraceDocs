# MeaningCI · paired regression adapter

The TraceDocs core has no dependency on MeaningCI. The [adapter](../benchmark/meaningci.mjs) consumes two records files for the same benchmark. It can compare different revisions or two arms of one run. Each must preserve the same dataset digest, case IDs, model input hashes, expected outcomes and evidence counts. The tool recomputes the record digest and rejects missing cases, altered labels and malformed counts. These safeguards check consistency and do not authenticate a run.

The owner's independent MeaningCI-Code project studies program behavior using probes, executable references and held-out comparisons. Its adverse report is a reason to keep executable checks alongside distributional comparisons. The connected MeaningCI MCP provides a separate vector comparison surface. It accepted eight supplied distributions in the experiment below, each with a critical target YES. No network dependency is required to reproduce their numerical divergence.

## Run locally

```sh
node benchmark/run.mjs --split development --legacy --records data/dev-records.json
node benchmark/meaningci.mjs data/dev-records.json data/dev-records.json \
  --source audit --candidate balanced --payload data/vectors.json \
  --out data/paired.json --response benchmark/results/meaningci-response.json
```

Create data/ first. Replace the first file with a reference run and the second with the candidate run for revision testing. Omit --response unless the vectors match the archived experiment exactly. Use --strict to exit 1 if any paired loss, unmeasured channel or zero-success channel needs review. This is intentionally a review trigger, with no universal significance threshold. Inspect losses before making decisions. Raw case IDs stay local. The developer can explicitly supply the optional payload to an authorized meaningci_compare_vectors deployment. The CLI does not send anything.

## Contract

The eight probes check complete reference recall, correctly directed citation coverage, abstention with the right reason, contradiction detection, avoidance of false support, exact status, paraphrase or translation retention and full evaluation of eligible pairs per verifiable case. The denominator for each is the eligible cases. Each vector records empirical frequencies (YES, NO, NOT_ESTABLISHED) as (success rate, failure rate, 0). Missing measurements are omitted and flagged. The source and candidate remain paired locally.

This is a fixture projection of observed benchmark counts. The probabilities field meets a transport contract. It does not represent calibrated belief or a live Jev answer. Pairing is essential. Opposite changes in two cases can leave exactly the same histogram and zero Jensen–Shannon divergence. A local test reproduces this failure. JSD is bounded by one bit here. It contains no direction of improvement.

## Observation on 28 December 2026

A real call of meaningci_compare_vectors accepted the [payload](../benchmark/results/meaningci-payload.json) and returned the [archived response](../benchmark/results/meaningci-response.json) with caller_supplied_unverified origin. It received aggregate counts encoded as frequencies and generic questions only. No raw cases, paths, files or provider keys left the workspace. Its numerical JSD values match the independent implementation to within 1e-12. Its verdict was INCONCLUSIVE. The maximum divergence was 0.144602 bits, the mean 0.042256. The two warnings were abstention and coverage. The service reported one label flip. Response checking does not prove service identity or validate the service's threshold policy.

| Probe | Audit successes | Balanced successes | Paired losses | Paired gains |
| --- | ---: | ---: | ---: | ---: |
| Retrieval | 386/600 | 372/600 | 14 | 0 |
| Citations | 378/600 | 366/600 | 12 | 0 |
| Abstention | 120/120 | 90/120 | 30 | 0 |
| Contradiction | 48/120 | 36/120 | 12 | 0 |
| Avoid false support | 238/270 | 254/270 | 0 | 16 |
| Status | 502/720 | 338/720 | 164 | 0 |
| Paraphrase and translation | 0/60 | 0/60 | 0 | 0 |
| Complete coverage | 690/690 | 510/690 | 180 | 0 |

[Case-level deltas](../benchmark/results/meaningci-changes.json) show why a single score is inadequate. The lower false support rate coincided with more incomplete results. Both methods failed the entire paraphrase and translation channel. Its zero divergence received PASS from the stability comparison. The adapter marks it as zeroSuccess and requires review. This is a useful diagnostic for semantic drift across releases. It cannot certify correctness, replace hard tests or establish statistical significance.
