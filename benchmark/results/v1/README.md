# TraceDocs v1 benchmark protocol · observed results

Protocol version only. The application remains in development. See [definitions](../../README.md) and [limitations](../../../BENCHMARK_RESULTS.md).
P, R and F1 use evidence IDs. CP, CR and CF1 use source ranges and correct relations. Status is exact accuracy. FSR is false support rate. Cov is pair coverage. Latencies are milliseconds. A dash means unmeasured or undefined.

## development · 720 cases in 30 groups

[Full metrics and intervals](development.json) · Node v24.22.3 · sampled RSS 241.7 MiB in Node and 985.1 MiB in the model process.

| Method | P | R | F1 | CP | CR | CF1 | Status | FSR | Cov | Calls¹ | p50 | p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| context | 0.053 | 1.000 | 0.100 | — | — | — | — | — | — | 0 | 0.00 | 0.01 |
| bm25 | 0.650 | 1.000 | 0.788 | — | — | — | — | — | — | 0 | 0.03 | 0.65 |
| dense | 0.366 | 0.999 | 0.535 | — | — | — | — | — | — | 0 | 72.02 | 3019.47 |
| hybrid | 0.366 | 1.000 | 0.536 | — | — | — | — | — | — | 0 | 72.04 | 3021.09 |
| main-fixture | 1.000 | 0.385 | 0.556 | — | — | — | — | — | 0.366 | 6300 | 0.24 | 1.37 |
| rc1-fixture | 1.000 | 0.423 | 0.595 | — | — | — | — | — | 0.390 | 6660 | 0.16 | 2.25 |
| fast-fixture | 1.000 | 0.423 | 0.595 | 1.000 | 0.423 | 0.595 | 0.333 | 0.111 | 0.383 | 6480 | 1.35 | 6.32 |
| balanced-fixture | 1.000 | 0.462 | 0.632 | 1.000 | 0.462 | 0.632 | 0.333 | 0.111 | 0.407 | 6840 | 1.16 | 5.15 |
| audit-fixture | 1.000 | 0.462 | 0.632 | 1.000 | 0.462 | 0.632 | 0.542 | 0.222 | 1.000 | 14580 | 1.08 | 4.80 |
| fast | 1.000 | 0.592 | 0.744 | 0.987 | 0.585 | 0.734 | 0.469 | 0.059 | 0.383 | 6480 | 1.05 | 5.24 |
| balanced | 1.000 | 0.631 | 0.774 | 0.988 | 0.623 | 0.764 | 0.469 | 0.059 | 0.407 | 6840 | 1.09 | 5.34 |
| audit | 1.000 | 0.649 | 0.787 | 0.984 | 0.638 | 0.774 | 0.697 | 0.119 | 1.000 | 14580 | 1.06 | 6.42 |
| nli | 0.422 | 0.686 | 0.522 | 0.390 | 0.635 | 0.483 | 0.618 | 0.285 | 1.000 | 14580 | 98.22 | 3213.39 |
| guarded | 0.983 | 0.760 | 0.858 | 0.935 | 0.723 | 0.816 | 0.810 | 0.089 | 1.000 | 14580 | 98.44 | 3219.46 |

¹ Local pair decisions, discovery calls or simulated legacy transports. Remote provider attempts were zero. Full model input counts are in the JSON file.

## calibration · 240 cases in 10 groups

[Full metrics and intervals](calibration.json) · Node v24.22.3 · sampled RSS 140.7 MiB in Node and 974.9 MiB in the model process.

| Method | P | R | F1 | CP | CR | CF1 | Status | FSR | Cov | Calls¹ | p50 | p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| context | 0.053 | 1.000 | 0.100 | — | — | — | — | — | — | 0 | 0.00 | 0.01 |
| bm25 | 0.630 | 1.000 | 0.773 | — | — | — | — | — | — | 0 | 0.03 | 0.64 |
| dense | 0.366 | 1.000 | 0.536 | — | — | — | — | — | — | 0 | 70.17 | 3456.57 |
| hybrid | 0.366 | 1.000 | 0.536 | — | — | — | — | — | — | 0 | 70.19 | 3456.79 |
| main-fixture | 1.000 | 0.385 | 0.556 | — | — | — | — | — | 0.366 | 2100 | 0.22 | 1.17 |
| rc1-fixture | 1.000 | 0.423 | 0.595 | — | — | — | — | — | 0.390 | 2220 | 0.13 | 2.03 |
| fast-fixture | 1.000 | 0.423 | 0.595 | 1.000 | 0.423 | 0.595 | 0.333 | 0.111 | 0.383 | 2160 | 0.94 | 6.00 |
| balanced-fixture | 1.000 | 0.462 | 0.632 | 1.000 | 0.462 | 0.632 | 0.333 | 0.111 | 0.407 | 2280 | 0.81 | 4.64 |
| audit-fixture | 1.000 | 0.462 | 0.632 | 1.000 | 0.462 | 0.632 | 0.542 | 0.222 | 1.000 | 4860 | 0.77 | 3.10 |
| fast | 1.000 | 0.562 | 0.719 | 1.000 | 0.562 | 0.719 | 0.442 | 0.089 | 0.383 | 2160 | 0.74 | 4.16 |
| balanced | 1.000 | 0.600 | 0.750 | 1.000 | 0.600 | 0.750 | 0.442 | 0.089 | 0.407 | 2280 | 0.77 | 4.84 |
| audit | 1.000 | 0.608 | 0.756 | 1.000 | 0.608 | 0.756 | 0.658 | 0.178 | 1.000 | 4860 | 0.82 | 5.36 |
| nli | 0.802 | 0.685 | 0.739 | 0.766 | 0.654 | 0.705 | 0.642 | 0.300 | 1.000 | 4860 | 106.05 | 3770.93 |
| guarded | 1.000 | 0.742 | 0.852 | 0.974 | 0.723 | 0.830 | 0.804 | 0.122 | 1.000 | 4860 | 105.76 | 3774.28 |

¹ Local pair decisions, discovery calls or simulated legacy transports. Remote provider attempts were zero. Full model input counts are in the JSON file.

## test · 240 cases in 10 groups

[Full metrics and intervals](test.json) · Node v24.22.3 · sampled RSS 137.5 MiB in Node and 998.6 MiB in the model process.

| Method | P | R | F1 | CP | CR | CF1 | Status | FSR | Cov | Calls¹ | p50 | p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| context | 0.053 | 1.000 | 0.100 | — | — | — | — | — | — | 0 | 0.00 | 0.01 |
| bm25 | 0.657 | 1.000 | 0.793 | — | — | — | — | — | — | 0 | 0.04 | 0.61 |
| dense | 0.366 | 1.000 | 0.536 | — | — | — | — | — | — | 0 | 75.05 | 2919.28 |
| hybrid | 0.366 | 1.000 | 0.536 | — | — | — | — | — | — | 0 | 75.06 | 2919.50 |
| main-fixture | 1.000 | 0.385 | 0.556 | — | — | — | — | — | 0.366 | 2100 | 0.26 | 1.02 |
| rc1-fixture | 1.000 | 0.423 | 0.595 | — | — | — | — | — | 0.390 | 2220 | 0.14 | 1.94 |
| fast-fixture | 1.000 | 0.423 | 0.595 | 1.000 | 0.423 | 0.595 | 0.333 | 0.111 | 0.383 | 2160 | 1.03 | 5.27 |
| balanced-fixture | 1.000 | 0.458 | 0.628 | 1.000 | 0.458 | 0.628 | 0.333 | 0.111 | 0.405 | 2268 | 0.97 | 6.05 |
| audit-fixture | 1.000 | 0.462 | 0.632 | 1.000 | 0.462 | 0.632 | 0.542 | 0.222 | 1.000 | 4860 | 0.82 | 3.66 |
| fast | 1.000 | 0.550 | 0.710 | 1.000 | 0.550 | 0.710 | 0.429 | 0.100 | 0.383 | 2160 | 0.91 | 4.72 |
| balanced | 1.000 | 0.585 | 0.738 | 1.000 | 0.585 | 0.738 | 0.429 | 0.100 | 0.405 | 2268 | 0.81 | 4.95 |
| audit | 1.000 | 0.592 | 0.744 | 1.000 | 0.592 | 0.744 | 0.642 | 0.200 | 1.000 | 4860 | 0.85 | 6.63 |
| nli | 0.272 | 0.708 | 0.393 | 0.257 | 0.669 | 0.371 | 0.583 | 0.233 | 1.000 | 4860 | 98.10 | 3317.31 |
| guarded | 0.995 | 0.750 | 0.855 | 0.969 | 0.731 | 0.833 | 0.813 | 0.100 | 1.000 | 4860 | 98.79 | 3314.57 |

¹ Local pair decisions, discovery calls or simulated legacy transports. Remote provider attempts were zero. Full model input counts are in the JSON file.

## external · 300 cases in 247 groups

[Full metrics and intervals](external.json) · Node v24.22.3 · sampled RSS 91.4 MiB in Node and 1249.9 MiB in the model process.

| Method | P | R | F1 | CP | CR | CF1 | Status | FSR | Cov | Calls¹ | p50 | p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| context | 0.118 | 1.000 | 0.211 | — | — | — | — | — | — | 0 | 0.00 | 0.01 |
| bm25 | 0.225 | 0.541 | 0.318 | — | — | — | — | — | — | 0 | 0.10 | 0.45 |
| dense | 0.219 | 0.538 | 0.311 | — | — | — | — | — | — | 0 | 312.92 | 1558.21 |
| hybrid | 0.223 | 0.549 | 0.318 | — | — | — | — | — | — | 0 | 312.96 | 1558.45 |
| fast | — | 0.000 | 0.000 | — | 0.000 | 0.000 | 0.370 | 0.000 | 0.863 | 2722 | 1.08 | 6.88 |
| balanced | — | 0.000 | 0.000 | — | 0.000 | 0.000 | 0.370 | 0.000 | 0.863 | 2722 | 0.94 | 4.46 |
| audit | — | 0.000 | 0.000 | — | 0.000 | 0.000 | 0.373 | 0.000 | 1.000 | 3106 | 0.93 | 4.44 |
| nli | 0.221 | 0.115 | 0.151 | 0.184 | 0.096 | 0.126 | 0.440 | 0.017 | 0.999 | 3106 | 434.51 | 2100.20 |
| guarded | 0.333 | 0.049 | 0.086 | 0.296 | 0.044 | 0.076 | 0.413 | 0.000 | 0.999 | 3106 | 434.21 | 2101.52 |

¹ Local pair decisions, discovery calls or simulated legacy transports. Remote provider attempts were zero. Full model input counts are in the JSON file.
