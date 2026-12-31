# Data and attribution

Data versions and links checked 2026-12-28. Downloading external data or weights is optional. No proprietary documents, Jev credentials, hosted inference calls or model binaries are needed for the default benchmark. Keep downloaded assets and generated predictions in a private path such as `data/bench` (ignored by Git).

## Controlled cases · TraceDocs synthetic v1

The repository's MIT terms cover the newly written generator and its fictional bilingual source facts. These were authored with an AI assistant. There is no independent human review. Human review, a fresh hidden test and sampling beyond these templates are necessary for stronger claims.

There are 50 facts in 10 domains. Each source produces 24 controlled variants, totalling 1,200 rows. These are **50 source groups**, with correlated cases and repeated template structure. Each domain supplies three development sources, one calibration source and one test source. Source keys ending in 1, 2 or 3 go to development, 4 to calibration and 5 to test. No label or expected evidence ID enters the model input. The answer-verification benchmark supplies one proposed claim directly, so it does not measure free-form segmentation. It retains conjunctions for partial and distributed tests.

The full synthetic digest over `JSON.stringify(syntheticCases())` is `90aa510e70cc83e0c473a08ff9bbde71d91d0cb7ff9a81585b71806e9b8dbea5`. Source facts, intervention premises and reference sets are inspectable in [facts.tsv](facts.tsv) and [cases.mjs](cases.mjs). No tuning against test outputs is authorized by this protocol. A test set checked into Git cannot be considered blind.

| Split | Rows | Source groups | SHA-256 of JSON array |
| --- | ---: | ---: | --- |
| development | 720 | 30 | 82f063cbd430793f9bab14286842ef173ac38b069d81b29672bd4545bd87d9a8 |
| calibration | 240 | 10 | 537d211816b16b4fdd2b08528b5642f253c9552142e2250e8124f33bd76c798f |
| test | 240 | 10 | c158cde70eb8122691fc33cc3a05223983f13568c9a86c5b4902e86a4edd86bb |
| external | 300 | 247 | c09cea75169f43f33433ef1d472829c19d4572d7625032ef319e9b1a570306ed |

* Exact, placebo edit, witness removal, paraphrase, English ↔ Spanish translation, explicit denial, false premise, non-factual question, conflicting statements and partial support.
* Joint evidence across two documents, embedded instructions with and without a separate legitimate witness, a derivative with the same text and declared source, a dated revision at the interval boundary, an explicit cross-reference, Markdown table and code.
* Sixty-line heterogeneous-position stress cases use repeated distractors and long titles. The witness comes first, in the middle or last. Other variants place support beyond 225 characters, hide a competing statement outside a prefix, or include a preview hit in an instruction. These are structural tests. Repetition and short, formulaic claims make them easier than natural long documents.

The target is documentary support in the supplied, temporally active scope. For ambiguous cases the complete reference includes both sides. A table answer needs its header and row. For distributed cases neither component alone is sufficient. For a copied source either copy is an adequate rationale but they share lineage. Missing evidence and non-factual questions receive no gold evidence. No synthetic row assumes an incomplete evaluation is the correct substantive status.

## External data · SciFact dev

Wadden, Lin, Lo, Wang, van Zuylen, Cohan and Hajishirzi (2020), [Fact or Fiction? Verifying Scientific Claims](https://aclanthology.org/2020.emnlp-main.609/). [Official data](https://github.com/allenai/scifact#dataset), [format](https://github.com/allenai/scifact/blob/master/doc/data.md), [terms](https://github.com/allenai/scifact/blob/master/LICENSE.md). Claims and evidence annotations are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The abstracts come from Semantic Scholar's [S2ORC](https://github.com/allenai/s2orc), under [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). Rights in individual texts may also apply. No raw claims, abstracts or modified corpus are redistributed with TraceDocs.

We use all 300 labeled **development** claims, their cited abstracts and the original evidence sentence IDs. There are 124 SUPPORT, 64 CONTRADICT and 112 without annotated evidence. We join normalized sentences with newlines and use one-based fragment IDs (`S<doc_id>:<sentence + 1>`). Coordinates apply to that transformed text only. We preserve each rationale as a set, and group claims sharing any cited abstract transitively for uncertainty calculations. Only one polarity occurs per labeled claim in this split. This is a supplied-context task with 3,121 sentence occurrences. Abstract discovery over the full corpus is out of scope. Labels reflect the authors' benchmark, not an independent TraceDocs medical assessment. Results are not official SciFact leaderboard scores.

## Optional model assets

* [sentence-transformers/all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/1110a243fdf4706b3f48f1d95db1a4f5529b4d41), Apache 2.0, English sentence embeddings. Used as a vector baseline, with the language mismatch explicitly retained on Spanish items.
* [MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli](https://huggingface.co/MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli/tree/0a71e92a985b6e1ad1828cf67ce9c459639c1dca), MIT. [Label order](https://huggingface.co/MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli/blob/0a71e92a985b6e1ad1828cf67ce9c459639c1dca/config.json) is entailment, neutral, contradiction. Used as a research NLI adapter. Softmax scores have no demonstrated calibration here.

[assets.py](assets.py) verifies the byte count and SHA-256 of the entire archive, each model and each tokenizer. Existing mismatches stop processing. Only named regular tar members are read in memory. Running `fetch` contacts the public AllenAI S3 bucket and, with `--models`, Hugging Face and its asset delivery hosts. It sends HTTP requests for public asset identifiers only. [predict.py](predict.py) runs offline on CPU without loading remote Python code. No model is added as an application dependency.

SciFact dev row 1245 names abstract 7662395 twice in cited_doc_ids. The first scoring run caught a duplicate fragment ID. The loader now uses order-preserving unique IDs for every row, before building text or model inputs. This retains all 300 claims with one occurrence of the repeated abstract, which has no rationale label in that row. All model inputs were regenerated for the external comparison.
