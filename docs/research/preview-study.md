# What survives the preview?

**28 December 2026 · offline experiment · EN and ES**

[Program](preview-experiment.mjs) · [fragmenter](../../public_src/next/source.js) · [window plan](../../public_src/next/plan.js) · [RC1 reference](https://github.com/Milothik/TraceDocs/blob/32f5837b4464cfc49443e3c5d14f82db1de09387/worker/runtime.js#L63-L78)

**Result.** At the same raw source-character budget, three short windows exposed many more answers near the end of real paragraphs. They exposed fewer complete answers overall in both languages. Even sending every fragment separately can split an answer across two requests. All measurements concern the **location of annotated strings in preview text**. No generative model, embedding, Jev call or ranking step was used.

## Why measure this?

A successful visit to every group only guarantees that selected characters reached the evaluation stage. Consider two 900-character blocks differing only at positions 310–317. One contains the synthetic marker `SUPPORTS`, the other `DISPUTES`. The two group preview bodies are identical in both Fast and Balanced, verified by the script for member 12 of a 25-block collection. A preview-only evaluator with the same other inputs therefore has no observation that distinguishes these two cases. Expanding the group might still recover the full evidence. A judge can choose expansion for other reasons.

### Frozen question and controls

For each annotated source interval, **does one uninterrupted input window contain its whole original occurrence?** Count the interval once. Another occurrence of the same words does not count. We also check a more demanding proxy that includes up to 30 additional code points on each side inside the original paragraph. Thirty is an arbitrary context stressor. Actual semantic context might be much longer or shorter.

Use identical fragments in all arms. RC1 body takes the first 225 Unicode code points, reproducing the `Array.from(block.text).slice(0, 225)` component only. Fast and Balanced call the Next implementation directly. Balanced uses three 75-point windows at the start, center and end. Lead + tail is a research-only alternative with 150 at the start and 75 at the end. Short fragments pass through uncut. Delimiters, group labels and titles are excluded from the **source** budget. Equal source lengths do not imply equal tokens, latency, API calls or cost. Full reads each whole fragment separately.

## Exhaustive synthetic sweep

For a 900-code-point source, all valid starting positions were enumerated. The exact count for an interval of width `m` under disjoint displayed runs of sizes `wᵢ` is `Σ max(0, wᵢ − m + 1)`. The program checks this identity at source lengths 225, 226, 900 and 1,200. Coordinates are recovered from unique non-BMP symbols so a UTF-16/code-point mix-up would fail the checks.

| Required contiguous length | Legal starts | RC1 body / Fast | Balanced | Lead + tail |
|---:|---:|---:|---:|---:|
| 1 | 900 | 225 | 225 | 225 |
| 16 | 885 | 210 | 180 | 195 |
| 40 | 861 | 186 | 108 | 147 |
| 75 | 826 | 151 | 3 | 77 |
| 76 | 825 | 150 | 0 | 75 |
| 120 | 781 | 106 | 0 | 31 |
| 225 | 676 | 1 | 0 | 0 |

For a source longer than 225, the three-window mode cannot expose any uninterrupted 76-character passage. That says nothing about whether a few clues suffice to trigger full review.

## Public data and sampling

Use [XQuAD](https://github.com/google-deepmind/xquad/tree/7d30520c717524000f0d9d2f9c10a069acd9d285) by Artetxe, Ruder and Yogatama ([paper](https://arxiv.org/abs/1910.11856), 2019). These are [SQuAD v1.1](https://aclanthology.org/D16-1264/) paragraphs with professional translations. The [upstream license](https://github.com/google-deepmind/xquad/blob/7d30520c717524000f0d9d2f9c10a069acd9d285/README.md#license) is [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The repository contains code and aggregate statistics. Download source data separately. Preserve attribution and share-alike terms if distributing adapted data.

- Each language contains 240 paragraphs from 48 articles with exactly 1,190 labeled answers. All 1,190 original offsets in each language were checked against the source before analysis. The two languages share item IDs and articles. They are **paired translations**, so pooling them as 2,380 independent facts is inappropriate.
- Concatenate the unmodified paragraphs in file order with two LF characters after each. Record the original source base of each paragraph, preserving BOM and whitespace. The application ingests one text per language, yielding 270 English and 282 Spanish fragments at revision `0c47b6e`. Every arm sees the exact same fragment boundaries within a language.
- Count inclusion by exact coordinates. The script checks that the pinned files have no surrogate pairs. Code-point and UTF-16 offsets therefore agree on these inputs. The synthetic sweep separately tests code-point slicing.
- The reported percentages describe these fixed files. For sensitivity to article mix, resample 48 articles with replacement 5,000 times, keeping all questions for each sampled article. Compute paired differences in answer-weighted proportions against RC1 body on each draw. Intervals use the 2.5th and 97.5th percentile order statistics, seed 20261228. This is a descriptive cluster bootstrap. It does not account for label errors, method selection, other corpora or model randomness.

## Results on XQuAD

Each preview arm reads 59,078 source code points in English and 62,480 in Spanish. Full includes 188,356 and 212,110 respectively.

| Language | Arm | Exposed / 1,190 | Added / lost vs RC1 body | Change in points [95% interval] | With 30 extra each side / 1,190 |
|---|---|---:|---:|---:|---:|
| EN | RC1 body / Fast | 496 (41.68%) | 0 / 0 | 0 | 435 |
| EN | Balanced | 378 (31.76%) | 171 / 289 | −9.92 [−12.93, −6.99] | 172 |
| EN | Lead + tail | 441 (37.06%) | 85 / 140 | −4.62 [−7.28, −2.11] | 331 |
| EN | Full | 1,190 (100%) | 694 / 0 | +58.32 [54.03, 62.24] | 1,181 |
| ES | RC1 body / Fast | 452 (37.98%) | 0 / 0 | 0 | 399 |
| ES | Balanced | 345 (28.99%) | 180 / 287 | −8.99 [−12.10, −6.18] | 154 |
| ES | Lead + tail | 410 (34.45%) | 92 / 134 | −3.53 [−5.70, −1.49] | 297 |
| ES | Full | 1,189 (99.92%) | 737 / 0 | +61.93 [58.71, 64.97] | 1,177 |

Grouping by **answer start in the original paragraph** exposes the tradeoff. Each cell gives visible occurrences divided by all occurrences starting in that third.

| Language | Arm | First third | Middle third | Last third |
|---|---|---:|---:|---:|
| EN | RC1 body / Fast | 436/514 | 44/382 | 16/294 |
| EN | Balanced | 170/514 | 109/382 | 99/294 |
| EN | Lead + tail | 326/514 | 17/382 | 98/294 |
| ES | RC1 body / Fast | 410/512 | 24/389 | 18/289 |
| ES | Balanced | 145/512 | 101/389 | 99/289 |
| ES | Lead + tail | 293/512 | 15/389 | 102/289 |

The first third has many more targets than the last third. A uniformly placed synthetic needle would hide that imbalance. Balanced recovered more late targets and sacrificed many early ones. A budget preserving the same total length can systematically change which claims a downstream agent sees.

### An observed boundary failure and a post hoc experiment

Spanish item `57294209af94a219006aa204` spans 82 points. The pinned extractor splits it into 12 points in `es:230` and 70 in `es:231`. Both pieces are in scope for full mode. Neither fragment can supply the complete quote alone.

After observing the failure, we added a diagnostic that exposes an extra continuous window of up to 80 points on either side of every adjacent, same-line fragment split. This recovered the missing answer. It added 26 windows and 4,090 source points in English, 41 windows and 6,560 points in Spanish. With 30 neighboring points required, exposure rose from 1,181 to 1,188 in English and from 1,177 to 1,185 in Spanish. Seven English and eight Spanish context spans were recovered. Two and five remained split. The new windows are a research control, selected after inspecting the miss. They incur extra work and could duplicate evidence. Validate on independent documents, preserve one source lineage and map any joined citation back to original coordinates. Do not silently join columns, pages or unrelated sources.

## Engineering decision

Keep partial coverage explicit. Avoid presenting any preview mode as uniformly more accurate. Report inspected groups, visible character ranges, fully scored blocks and omitted regions separately. An audit that requires a conjunction, exception or contiguous quote should inspect the adjacent original source when a fragment boundary intervenes. Do not promote Lead + tail as a default on these results.

XQuAD tests answerable extractive questions, with one supplied location. It omits unanswerables, opposing propositions and many real layout issues. There is no test here of source truth, semantic retrieval, contradiction resolution or entailment. These controls isolate a single failure mechanism. A full RC1 versus Next production comparison would also need matched file parsing, group decisions, prompts, versions, spend and independently reviewed labels.

## Reproduce

From the repository root with Node 22+ run the deterministic synthetic checks offline.

```sh
node docs/research/preview-experiment.mjs
```

For the public-data arm, read the license above and download the two immutable inputs once. The program itself performs no network requests and fails on a digest mismatch. Supply a directory containing those files on later offline runs.

```sh
data_dir="$(mktemp -d)"
base=https://raw.githubusercontent.com/google-deepmind/xquad/7d30520c717524000f0d9d2f9c10a069acd9d285
curl --fail --location "$base/xquad.en.json" -o "$data_dir/xquad.en.json"
curl --fail --location "$base/xquad.es.json" -o "$data_dir/xquad.es.json"
node docs/research/preview-experiment.mjs "$data_dir" > "$data_dir/results.json"
```

Checksums are pinned in the script. Reproduce the reported conditions with the source and preview modules from `0c47b6e`. On later revisions, changed counts can reflect an intentional fragmenter or preview change. Record that revision and preserve the original comparison.
