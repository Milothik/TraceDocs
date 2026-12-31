# Verifying one portable claim offline

Run from the root of the repository with Node 22.13 or later after npm ci. Imported reports and receipts are checked against the [wire contracts](../schemas/README.md). These commands do not start a server, load keys or contact hosted inference services. The built-in [English example](../examples/audit-en.json) is synthetic. `demo` and `demo en` produce the same input. Use `demo es` to run the [Spanish example](../examples/audit-es.json) with its own source text and offsets.

```sh
mkdir -p data/example
node scripts/tracedocs.mjs demo en > data/example/input.json
node scripts/tracedocs.mjs estimate < data/example/input.json
node scripts/tracedocs.mjs audit < data/example/input.json > data/example/audit.json
node scripts/tracedocs.mjs replay < data/example/audit.json
node scripts/tracedocs.mjs receipt c1 --pretty < data/example/audit.json > data/example/c1.json
node scripts/tracedocs.mjs check --sources data/example/input.json < data/example/c1.json
node scripts/tracedocs.mjs annotations < data/example/audit.json > data/example/annotations.jsonld
node scripts/tracedocs.mjs review c4 < data/example/audit.json
```

The example evaluates 100 claim–fragment pairs. Claim c1 asserts 90 days. The source says 30. Claim c5 has a supporting passage and a citation pointing elsewhere. The check of c1 should show one range and two text streams checked. Dates and timings vary. A full export contains the supplied answer, all extracted text and decisions. Protect stdout, history and saved files accordingly.

See [policy review](policy-review.md) for `impact`, `impact-check` and `queue-check`, including the distinction between an agent summary and a reproducible report.


## What a successful check means

* The receipt carries one claim, its cited passages and counterevidence, decisions, coverage, lineage, sensitivity, source identifiers, lengths, extractors and hashes. Citations, section names and identifiers may themselves be sensitive. Review before sharing. All content is untrusted.
* The digest covers all fields except the digest itself. Keys are sorted by UTF-16 code unit. Numbers and strings use JSON.stringify. Arrays retain order. No normalization is applied. This is a versioned TraceDocs serialization. A trusted out-of-band digest or signed channel is still needed for authentication. A party able to edit both content and digest can replace both.
* Without source texts, `check` checks internal consistency and reports zero checked sources. With `--sources` it accepts an explicit local JSON file containing an array of {id,text} or an object with a documents array. It recomputes SHA-256 over UTF-8 of each supplied extraction, then verifies each exact half-open UTF-16 range and quote. It does not re-extract binary files, independently verify declared file hashes, or certify semantic entailment. To verify original bytes, compare their SHA-256 separately and repeat the named extraction.
* `replay` reconstructs source versions, parser output, decisions, graph, warnings, coverage and identities. Local rules are run again. For model assessments replay consumes recorded observations without inference or network traffic. It refuses failed calls. Wall-clock time, resource use, external models and file bytes are excluded. Export a full report for replay. A receipt intentionally omits the material needed to rerun an entire audit.
* `review` returns up to three locally ranked BM25 references to active fragments, excluding known evidence and quarantined passages. It runs only after evaluation. Scores depend on the corpus. Every relationship is null. A matching word can be misleading. The search changes no claim, graph or citation.
* `annotations` converts exact UTF-16 text ranges to W3C Web Annotation Unicode code-point offsets and quote selectors. It omits claims without evidence. The target is the extracted text. File bytes and rendered page positions are different coordinate spaces. Remote JSON-LD context resolution is the responsibility of downstream tools. Disable it for private content.

The process exits with 2 for invalid data or verification failure, and 3 for missing sources when a source set was requested. Exit 0 means the command ran. Check the resulting coverage, status and source counts before using an output. Standard input is limited to 96 MiB. An audit can exceed that size under extreme amplification. Reduce collection or assertion count explicitly, preserving the reduced scope in subsequent conclusions.

For the second Olfi method use `node scripts/tracedocs.mjs review c4 --ranking olfi --limit 5 < data/example/audit.json`. Explicit options return the selection metadata and candidates, including the method actually used and any fallback. The original invocation without flags continues to return an array. A candidate has a null relationship and a source reference. Its rank is never a verdict. The equivalent retained read_audit request uses section review, claimId c4, ranking olfi and reviewLimit 5.
