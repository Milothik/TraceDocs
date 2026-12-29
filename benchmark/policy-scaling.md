# How much work does reuse save?

The claim under test was that cutting local evaluations also cuts elapsed time for an entire policy review. The first run contradicts that claim on five out of six workloads. It motivated measuring the cost of copying a judgment separately.

## Reproduce the baseline

At the revision that introduced [the script](policy-scaling.mjs), run the following from the repository root with Node 24. The engine is unchanged from a20ae6c. The benchmark was added later. [Raw samples](results/policy-scaling-a20ae6c.json) are committed separately from the website.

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

## Controls and limits

* The two bilingual examples have 120 pairs each. The four larger workloads have 20,000 pairs **per version**, with five claims and 4,000 fragments or 100 claims and 200 fragments. In each, a number in the middle changes. Repeated inputs are a favorable extreme for caching.
* Each child rotates the execution order. It runs two independent uncached audits as a correctness control. They omit the product's context and diff passes, so their times in the JSON are not an equivalent end-to-end comparison. The other three variants run the entire review. Experimental changes are applied to temporary replicas only.
* Compared with no reuse, findings match after dropping only the review digest and its call and reuse counters. Exact audit IDs and coverage also match the independent control. The field-copy variant returns the entire same report. Across the four larger workloads, 230 of 230 deliberately placed source locations were present with a matching quote and offsets. These checks do not label false positives, prove semantic accuracy or test new languages.
* No model provider participated. The fetch guard observed zero attempts. Token volume and money are unavailable. A local judgment avoided is not a paid call saved.
* Explicitly copying the validated score map and span records improved measured median times on the four large cases but still trailed no reuse on the revision-heavy case. Any optimization needs a mutation test, a new paired run and preservation of all source bindings. Changing score reuse must never change decisions, graphs or quotations.
