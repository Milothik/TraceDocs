# How much work does reuse save?

The claim under test was that cutting local evaluations also cuts elapsed time for an entire policy review. The first run contradicts that claim on five out of six workloads. It motivated measuring the cost of copying a judgment separately.

## Reproduce the baseline

At [9464ec0](https://github.com/Milothik/TraceDocs/tree/9464ec0), the revision that introduced [the script](policy-scaling.mjs), run the following from the repository root with Node 24. The engine is unchanged from a20ae6c. The benchmark was added later. [Raw samples](results/policy-scaling-a20ae6c.json) are committed separately from the website.

```sh
node benchmark/policy-scaling.mjs --repetitions 8 --output /tmp/tracedocs-scaling.json
```

The run used Node 24.22.3 on Linux x64 with a two-CPU quota. These are elapsed milliseconds, including the first run, with nearest-rank p50 and p95. Here p95 is the slowest of only eight runs. Do not treat it as a stable service limit. Peak resident memory is the per-workload child process maximum across all variants. It includes the JavaScript runtime and retained comparison results. Peak columns cannot isolate a single variant.

| Synthetic workload | Local evaluations | Reused | Original p50 / p95 | No reuse p50 / p95 | Field copy p50 / p95 | Peak MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Six statements, EN | 78 | 42 | 13.66 / 30.22 | 7.74 / 24.11 | 9.21 / 21.19 | 52 |
| Six statements, ES | 78 | 42 | 9.57 / 26.23 | 8.92 / 26.04 | 11.39 / 20.37 | 53 |
| One edit near the middle | 20,005 | 19,995 | 744.70 / 1,078.95 | 547.75 / 924.78 | 509.58 / 919.93 | 324 |
| Roughly one quarter revised | 25,000 | 15,000 | 742.18 / 995.19 | 496.58 / 763.19 | 622.16 / 793.27 | 315 |
| 100 statements | 20,100 | 19,900 | 598.47 / 1,206.36 | 513.38 / 681.85 | 435.21 / 687.49 | 263 |
| Repeated text | 35 | 39,965 | 431.35 / 665.32 | 505.58 / 627.94 | 274.13 / 421.77 | 306 |

## Second experiment and verification of the optimized implementation

The second experiment encodes the provider instance, identity, version, stage and exact claim in one complete JSON array per batch. A passage is the exact suffix, including punctuation and Unicode. Validated scores and span records have only primitive leaves. Explicit copies isolate the cache on both reads and writes. The public data format, scores and source bindings stay the same.

Two new runs used 12 repetitions each. The [prototype](results/policy-scaling-prototype.json) applied this change in a temporary module. The [confirmation](results/policy-scaling-v2.json) used the actual optimized review and reconstructed the old clone and key encoding in a temporary replica. In both v2 files `fullReviewMs` is the original, `fieldCopyReviewMs` is the optimized path and `noReuseReviewMs` disables reuse. Compare paired runs within a workload. Variation across runs includes machine load. No inferential significance is claimed.

```sh
node benchmark/policy-scaling.mjs --repetitions 12 --output /tmp/tracedocs-scaling-v2.json
```

| Confirmation, ms | Original p50 / p95 | No reuse p50 / p95 | Optimized p50 / p95 | Faster than original | Peak MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Six statements, EN | 9.75 / 31.51 | 6.87 / 37.48 | 12.46 / 27.87 | 5/12 | 53 |
| Six statements, ES | 12.26 / 132.34 | 10.34 / 36.18 | 9.96 / 30.89 | 7/12 | 53 |
| Middle edit | 668.63 / 1349.67 | 452.58 / 1121.99 | 409.83 / 593.92 | 12/12 | 310 |
| Roughly one quarter revised | 638.44 / 1009.86 | 413.53 / 822.86 | 444.13 / 610.26 | 12/12 | 322 |
| 100 statements | 702.98 / 870.36 | 541.52 / 762.13 | 549.81 / 1155.82 | 8/12 | 272 |
| Repeated text | 411.14 / 540.10 | 422.21 / 686.26 | 241.56 / 321.41 | 12/12 | 314 |

All six review digests agree across all three files. Both new runs had lower optimized p50 values in the four large workloads. The small English example regressed and the batch p95 regressed in both. The optimized revision-heavy case still trailed no reuse. The unchanged and repeated-text workloads justify keeping the scoped reuse optimization. The batch tail requires more samples. No production service-level objective follows from these runs.

## Controls and limits

* The two bilingual examples have 120 pairs each. The four larger workloads have 20,000 pairs **per version**, with five claims and 4,000 fragments or 100 claims and 200 fragments. In each, a number in the middle changes. Repeated inputs are a favorable extreme for caching.
* Each child rotates the execution order. It runs two independent uncached audits as a correctness control. They omit the product's context and diff passes, so their times in the JSON are not an equivalent end-to-end comparison. The other three variants run the entire review. Experimental changes are applied to temporary replicas only.
* Compared with no reuse, findings match after dropping only the review digest and its call and reuse counters. Exact audit IDs and coverage also match the independent control. The field-copy variant returns the entire same report. Across the four larger workloads, 230 of 230 deliberately placed source locations were present with a matching quote and offsets. These checks do not label false positives, prove semantic accuracy or test new languages.
* No model provider participated. The fetch guard observed zero attempts. Token volume and money are unavailable. A local judgment avoided is not a paid call saved.
* Explicitly copying the validated score map and span records improved measured median times on the four large cases but still trailed no reuse on the revision-heavy case. Any optimization needs a mutation test, a new paired run and preservation of all source bindings. Changing score reuse must never change decisions, graphs or quotations.
