# Architecture and decision policy

TraceDocs Next answers a narrow question. Given a specific collection of extracted text, a date, an assertion and an evaluator, **what did the evaluator find and where can someone check it?** A claim may be supported within that collection while being false elsewhere. Evidence retrieval, judgment, citation and replay have separate contracts.

The [policy change workflow](policy-review.md) runs two independent full audits in a browser worker, CLI or Node service. The same-document citation map, context warnings and decision queue sit above adjudication. Every review owns its own cache. Exporters separate a reproducible machine report, a human-readable report, a private workspace and a text-free decision queue. See decisions 010–011.


## Runtime boundaries

```mermaid
flowchart LR
  A[Browser files] --> B[Local text extraction]
  B --> C[Versioned structural index]
  D[Text supplied by caller] --> C
  E[Answer or assertions] --> F[Claim parser]
  F --> G[Coverage plan]
  C --> G
  G --> H{Evaluation provider}
  H --> I[Local rules]
  H --> J[Optional offline ONNX]
  H --> K[Opt-in TypeSafe Jev]
  I --> L[Checked observations]
  J --> L
  K --> L
  L --> M[Policy and citation checks]
  C --> M
  M --> N[Audit and evidence graph]
  N --> O[Reader and agent pages]
  N --> P[Receipt or Web Annotation]
  N --> Q[Post-audit reading suggestions]
```

A single ES module core in [public_src/next](../public_src/next) runs inside Studio, the CLI and Node. Each report is self-contained. No vector database, message queue or always-on graph server is required. This keeps local use inexpensive and eliminates synchronization between independent copies of source text. The cost is a bounded in-memory working set and no durable multi-user query service.

| Component | Code and invariant |
| --- | --- |
| Document reader | [files](../public_src/next/files.js) and [archive](../public_src/next/archive.js) load an explicit set of local files. Keep the extraction method and warnings. |
| Structural index and provenance | [source](../public_src/next/source.js) validates input, groups dependent copies, hashes the original extracted stream and records exact spans. |
| Claims | [claims](../public_src/next/claims.js) parses EN/ES sentences and some explicit conjunctions. Callers can supply structured claims and citation kinds. Retain the answer for review. |
| Evaluation | [plan](../public_src/next/plan.js) and [execution](../public_src/next/execution.js) count and schedule claim-fragment pairs, validate observations and track omissions. |
| Providers | [local](../public_src/next/local.js), [Jev](../public_src/next/jev.js) and an experimental [CPU NLI adapter](../experiments/nli/README.md) share an observation contract. |
| Claim verification | [decision](../public_src/next/decision.js) links exact passages, detects conflicts, checks supplied citations and measures sensitivity to evidence removal. |
| Evidence graph | [graph](../public_src/next/graph.js) projects references over the report. Extracted membership, declared provenance, parsed structure, policy decisions, rule judgments and model inferences remain distinguishable. |
| Human review | [review](../public_src/next/review.js) offers BM25 or the bounded [Olfi method](../experiments/olfi/README.md) only after the audit. [compare](../public_src/next/compare.js) produces a line diff. Neither can add evidence. |
| Exchange and replay | [receipt](../public_src/next/receipt.js), [replay](../public_src/next/replay.js) and [annotations](../public_src/next/annotations.js) separate integrity, reproduction and interoperability. |
| Delivery | [Studio](../public_src/studio), [CLI](cli.md), [Node API](api.md) and [MCP](mcp.md) consume the core. The legacy Worker and PHP adapter keep the earlier question flow. |
| Measurement | [benchmark](../benchmark/README.md) uses externally defined labels. The optional [MeaningCI adapter](meaningci.md) compares paired outcomes independently from online evaluation. |

## Source identity and coordinates

1. A caller's document ID is unique within one collection. A version hashes the ordered JSON array of the file or text digest, UTF-8 text digest, layout digest, extractor and line segmenter version. Scope is explicit. With `utf8_text` the bytes are the UTF-8 encoding of the supplied text. With `declared_file_bytes` the file digest comes from a reader or caller. Studio computes it from bytes. Check independently when supplied by others.
2. Locators use zero-based half-open UTF-16 indices in **the unmodified extracted text**. Lines, paragraphs, pages and fragment ordinals start at one. Use `text.slice(start, end)` in JS. A fragment ID such as `policy:4` is meaningful only with its document version in this audit. Preserve the audit ID, source version, quote and range when sharing references.
3. Blank lines split plain-text paragraphs. Markdown headings supply section hints. Long lines split at most every 1,200 UTF-16 units with preferred text boundaries. The normalizer can map NFC, case and whitespace edits back to grapheme ranges. It never replaces stored text. The Web Annotation export translates to Unicode code points and excludes selections that split a grapheme.
4. PDF uses the text layer and measured text runs. Geometry is withheld for unsupported rotations, writing directions, metrics or split spans. Rectangles are fractions of the page, measured from the top left. They bound the run and may cover more than the selected words. DOCX imports main body paragraphs, including table paragraphs, without reconstructing the visual table. There is no OCR. Absent metadata remains null or empty.
5. Validity is a half-open date interval `[validFrom, validTo)`. An omitted reference date leaves all versions active with warnings for bounded sources. Supply `asOf` for historical work. Inactive fragments stay navigable and cannot become evidence. Versions are never ordered by upload time.
6. Repeated digests, normalized duplicates and declared ancestors form connected components including shared external parents. Counts are conservative over **known** dependence. A missing dependency can still make a count too high. Separate components never establish independence. The sensitivity table removes one component's evidence and recomputes policy over fixed observations. It does not rerun inference or estimate a causal effect.

## Decision procedure

For policy `tracedocs.claim-policy/1`, read the first matching row. A full support condition requires a SUPPORTS edge, or a structured multi-part assertion with PARTIALLY_SUPPORTS edges indexed to every part. Semantics depend on the provider. A quote requires its literal claim text within a supporting passage. Any comparison requiring a stronger meaning must be reviewed.

| Priority | Status | Condition |
| --- | --- | --- |
| 1 | NOT_VERIFIABLE | The parser marks a question, recognized subjective form or non-factual shape. This heuristic can misclassify. |
| 2 | EVALUATION_INCOMPLETE | A verifiable claim has no active fragment, or any eligible pair lacks a successful full observation. Partial findings stay visible. |
| 3 | AMBIGUOUS | At least one QUALIFIES edge, or both full support and a contradiction. |
| 4 | CONTRADICTED | At least one CONTRADICTS edge without the preceding conditions. |
| 5 | SUPPORTED | The full support condition holds. |
| 6 | PARTIALLY_SUPPORTED | One or more PARTIALLY_SUPPORTS edges remain. |
| 7 | INSUFFICIENT_EVIDENCE | None of the preceding conditions holds in the reviewed scope. This is an abstention. |

A supplied citation is checked independently. UNKNOWN means the ID cannot be resolved. INCOMPLETE means an active referenced passage was not fully assessed. CONTRADICTED takes priority over an otherwise valid match in the same fragment. VALID requires a SUPPORTS edge to that exact referenced fragment. Unsupported, inactive and partial-only references are UNSUPPORTED. A claim can have a valid citation on one side of a conflict. Check the claim status and evidence on both sides.

The local baseline matches narrowly normalized propositions and selected negations, integer changes and conditional clauses. It does not solve general entailment, coreference, mathematical comparison, completeness, time reasoning or unstated multi-hop joins. Sentence boundaries, instruction detection and qualification rules are fallible. Model observations are uncalibrated. Contradictions refer to the supplied claim. Discovering every pairwise disagreement in arbitrary text remains open.

## Coverage, cost and uncertainty

Coverage counts active fragments per verifiable assertion. `evaluated + previewOnly + skipped = total`. Only successful full observations count as evaluated. A quarantined passage was assessed but cannot establish support. A zero denominator has a null fraction. Even perfect coverage of this index says nothing about omitted images, extraction defects, evidence the evaluator missed, or information outside the collection.

| Mode | Plan for more than 24 eligible fragments | Trade-off |
| --- | --- | --- |
| audit | Full evaluation in source order | Default. Observations and coverage retained. |
| exhaustive | Same plan and trace as audit in this version | Explicit full-pass request. No extra quality guarantee. |
| fast | Groups of 12, leading 225 code points per fragment | May miss evidence at the end or middle. |
| balanced | Same groups, up to 75 leading, 75 central and 75 trailing code points | Can split evidence or miss other positions. |

At 24 fragments or fewer all modes use the direct plan. Preview-only judgments never become evidence. An unrelated preview can skip its group and leads to visibly incomplete coverage. A failed preview still attempts full evaluation if budget remains. Under Jev each planned preview goes directly to Jev, without a lexical gate. All modes respect limits. For M verifiable claims and N eligible fragments the upper bound without retries is M × N plus M × ceil(N / 12) when previewing. Worst-case preview plans can cost more than a full pass. [Measurements](../BENCHMARK_RESULTS.md) include lost evidence.

The optional in-memory cache is scoped to the caller's handle, provider instance, version, stage, claim text and exact passage text. Only providers declaring text-only behavior use it. Changing positions triggers new source binding. Failed observations are never cached. Reuse an explicit cache with the same provider to resume interrupted work in process. There is no durable automatic resumption of an interactive audit. Model benchmark runs have separate fingerprinted checkpoints.

`inputHash` covers the policy, provider identity, date, mode, document identities and validity, answer and assertion inputs. `auditId` additionally covers claim decisions, coverage and observations excluding cache flags. Neither is a digest of every byte in the export. Wall-clock time, resource use and authenticity require separate evidence. A downloaded receipt has its own unsigned digest. See [verification](cli.md) and [security](../SECURITY.md).
