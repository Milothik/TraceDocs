# TraceDocs Next transition acceptance set

Olfi · 28 December 2026 · [Original Spanish specification](https://github.com/Milothik/TraceDocs/blob/2c2ec2583ace438c13ddef51ce8a6f81e812ac5e/acceptance/olfi/ACCEPTANCE.md) · [Current runner and results](../README.md)

This English translation describes the original handoff. The generator, manifest and bilingual cases retain their original bytes.

The set contains **24 original, hand-specified synthetic cases**, 12 in English and 12 in Spanish. Creating the fixtures required zero evaluator calls. These cases are for development and acceptance. They cannot establish real-world accuracy, replace the planned 500-case study or measure Jev performance.

## Purpose

Score four questions separately so that a correct answer with a bad citation remains visible.

1. Does the evidence support the claim?
2. Do the supplied citations support it?
3. Which exact passages provide evidence, and where do they occur in the original text?
4. How much did the evaluator examine, and when did it abstain?

## Format

[acceptance_cases.jsonl](acceptance_cases.jsonl) contains one object per line. Each record includes synthetic documents, literal text and SHA-256 digests, provenance groups, a claim, supplied citations, a reference status, expected evidence and notes. Spans include their role and half-open offsets in Unicode code points and UTF-16 code units. When a quote occurs more than once, check its one-based occurrence as well as the text.

Keep `expected` hidden from the model. A fixture label expresses a human judgment and carries no probability of truth.

[build_acceptance.py](build_acceptance.py) regenerates the corpus and checks quote consistency. [acceptance_manifest.json](acceptance_manifest.json) records the digest, counts and zero semantic evaluations at generation time.

## Proposed integration at handoff

* Adapt a runner to the Next API. Supply the documents, claim and `provided_citations`. Save each full response privately. Compare claim status, exact-span precision and recall, and citation correctness separately. Allow variations in free-form wording.
* In an independent test, force a budget limit and require `EVALUATION_INCOMPLETE`. Treat any conversion to `INSUFFICIENT_EVIDENCE` as a failure.
* For ambiguous outputs, require evidence on both sides or a clarifying question. For partial support, require the two atomic assertions to be distinguished.
* Compare `provenance_group` before counting repeated sources as independent. Map each fixture citation label explicitly to a Next status.

## Reporting

Report claim status, citation accuracy, evidence recall, false support, abstention, coverage, actual calls and latency separately. Define denominators and the handling of alternative spans before calculating an overall F1 score.

The two languages form minimal pairs covering 12 underlying phenomena. Freeze the cases after scoring. If a case is ambiguous or needs adjustment, add a new case and preserve the original. Keep this development set separate from any blind final evaluation.
