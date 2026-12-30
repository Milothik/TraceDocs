# Reviewing answers after a policy changes

A support team publishes an answer promising a 14-day refund. The new policy still says 14 days. The following sentence excludes annual subscriptions. Checking whether the old quote still exists would miss the customer who needs a different answer.

[Try the desktop download](../demo/README.md) · [Run locally](quickstart.md) · [Deploy the static site](siteground.md) · [Inspect known errors](../acceptance/policy/README.md)

![A separate restriction on annual subscriptions shown apart from the two supporting passages](../media/policy-context.png)

## Review a real change

1. Open `/TraceDocs/` and choose **Use my documents**. In the portable download, open `TraceDocs.html`. The **Try a policy example** route uses separate, fictional data and calculates every result locally.
2. Paste the earlier and current texts or drop a UTF-8 TXT, Markdown, DOCX or PDF into each field. Set the two optional dates. A file can be at most 25 MiB. Only DOCX body text and the PDF text layer are considered. No OCR. Check original tables, page order, headers, annotations and omitted text manually. Editing extracted text discards the original hash and layout.
3. Enter one claim per line, optionally followed by an earlier fragment reference such as `[policy:2]`. It identifies the second extracted, nonblank fragment, which need not be line 2. A long line may split into several fragments. The separate Evidence Studio can decompose prose and inspect multiple documents.
4. Choose **Review answers**. Start with **Conflict**, **Missing condition** and **Check context**. Select a passage to see the exact extracted characters, document version and source range. Select a supplied citation to see the passage it actually resolves to, even if it is wrong.
5. Check **Policy edits** for changes the rules missed. The **No displayed passage** filter includes edits on lines without displayed evidence or a context alert. Other edits on a cited line can still go unnoticed. The diff uses line numbers and preserves order, ignoring line-ending differences. Large changes can use a non-minimal replacement.
6. Record a decision and optional note. **Pending**, **Revise answer**, **Keep answer** and **Ask a specialist** describe what a reviewer recorded. No decision sends or updates an answer. Export a workspace to keep this work across reloads. **Clear review** releases the working copy from the app. Downloaded files remain on disk.

English and Spanish are selected by **EN** and **ES**. The language switch preserves personal input and notes. Switching an untouched demo also changes its sources. Local examples and browser state do not call a model. See [security and data flow](../SECURITY.md).

## Rule versions

Current reports use `context-review/5`. Operational barriers, additional checks, explicit document codes in section headings, limiting notes and possible replacements are review hints only. A replacement needs three shared tokens, a distinct-word Dice score of at least 0.65 and a margin of 0.15 over the next qualifying candidate in the same section and document. It cannot certify meaning, change a citation or restore support. See [the scope transfer](../acceptance/scope/README.md) for excessive warnings on unrelated instructions.

A saved workspace or queue from the earlier shipped rule 3 can be checked against its original inputs. A historical workspace shows a warning. Rerunning uses the current rules and starts fresh decisions. Never copy a queue between rule versions. Rule 4 was a benchmark checkpoint, not a shipped workspace. Audit replay accepts an explicitly identified rule and recomputes the entire report.

## Run the MCP example

With Node 24 and `npm ci`, start in the repository root. Replace `en` with `es` in both places for Spanish.

```sh
node examples/policy-agent.mjs en > decision-queue.json
node scripts/tracedocs.mjs queue-check --sources examples/policy-change-en.json < decision-queue.json
```

The official SDK sends the two fictional snapshots to a local stdio service. The example checks the compact tool result against a fresh review with the same engine, then verifies each returned passage and version directly against the source. It emits only a queue. Expect `MATCH` with six pending decisions. Replay detects a changed input or inconsistent queue and cannot authenticate the reviewer. Protect the file because even categories and digests can correlate documents. This example does not validate semantic accuracy.

## What the two passes establish

Each snapshot runs the same explicit statements in audit mode against all active fragments. A cache exists inside that review only. The local rules can reuse an identical claim and fragment judgment. Every pass reconstructs locations, versions, citation checks and coverage. The deterministic review ID excludes elapsed time. The ordinary Jev path remains independent and has no lexical prefilter.

The report keeps the original [claim statuses](architecture.md) and a separate review priority. These are ordered checks.

| Priority | When it is shown |
| --- | --- |
| `INCOMPLETE` | Missing coverage, an instruction warning, no active fragments, dated documents without a reference day, a signaled PDF page without text, or an incomplete audit. |
| `CONFLICT` | The current claim is contradicted or ambiguous. Read both sides. |
| `SCOPE` | The current claim has partial support. |
| `LOST` / `UNVERIFIED` | The current rules cannot establish support. Lost means the earlier audit supported it. |
| `CONTEXT` | A related restriction, nearby clause, precedence marker or marked footnote may affect a supported claim. These passages have `relation: null`. Inspect the old and new context. |
| `MOVED` | Each invalid current reference can be mapped to an exact, uniquely occurring, supporting quotation in the same document. Review the proposed reference. |
| `CITATION` | A supplied reference needs manual review. There is no complete unique remapping. |
| `CHANGED` | Support changed, a prior reference needed review, or evidence was too numerous to compare through the projected list. |
| `UNCHANGED` | None of the previous checks fired. A literal match can still miss a new indirect restriction. |

A higher priority can coexist with a citation error or an additional context signal. Check all fields. A textual edit is not evidence that a different promise is valid. Reviewers must check scope, authority, effective dates and the underlying original.

## Reproduce from a checkout

```sh
mkdir -p data
node scripts/tracedocs.mjs impact < examples/policy-change-en.json > data/review.json
node scripts/tracedocs.mjs impact-check --sources examples/policy-change-en.json < data/review.json
npm run acceptance:policy
```

The English example uses [this input](../examples/policy-change-en.json). The [Spanish example](../examples/policy-change-es.json) follows the same six phenomena. Both yield one conflict, one separate condition warning, one citation relocation, one lost source, one missing condition and one unchanged result. The demo accounts for **120 evaluated pairs**. Its second pass makes 18 local evaluations and reuses 42 results. This measures a small synthetic example.

For dated collections use `before.documents` and `after.documents`. Each document needs an id, name and text. Keep stable IDs across versions. Add `derivedFrom` when known. Validity is a calendar-day interval, inclusive of `validFrom` and exclusive of `validTo`. Provide the relevant day in `beforeDate` and `afterDate`. The application cannot infer authority, applicable time zones or legal priority. The diff compares active texts by document ID. A new ID inserts a new source.

```json
{
  "before": {"documents": [
    {"id":"policy","name":"Exchange terms","text":"Exchanges are available."}
  ]},
  "after": {"documents": [
    {"id":"policy","name":"Exchange terms","text":"Exchanges are available."},
    {"id":"annex","name":"Amendment","validFrom":"2026-02-01","text":"Exchanges are excluded for personalized merchandise."}
  ]},
  "beforeDate":"2026-01-31",
  "afterDate":"2026-02-01",
  "claims":[{"text":"Exchanges are available.","citations":["policy:1"]}]
}
```

The browser accepts one document per side. The JS engine and CLI can accept up to 32 per side, 2,000,000 UTF-16 units of extracted text per collection, 100 claims of 2,000 units each, up to 32 references per claim and 20,000 pairs per version. The report displays up to six evidence excerpts and four context excerpts per side and claim. Counts identify omissions. An empty or oversized request fails instead of producing a partial success.

## Integrate an agent

Use [stdio or Streamable HTTP](mcp.md) with the Node application. The same operation is available by [JSON POST](api.md). Supply the example input as arguments to `review_policy_change`. This local-only operation accepts one to 20 explicit claims. Only text documents are accepted. It returns a compact `tracedocs.impact-summary.v1` with one evidence excerpt and one context excerpt per side per claim. Check `evidenceCount` and `contextCount`, versioned UTF-16 ranges, and `automaticApproval: false`. The summary references the complete review by ID. It cannot replace the complete report in `impact-check`. No read handle is retained. For more than 20 claims use separate batches or the full CLI. A 512,000-byte summary guard can require smaller batches.

```sh
curl --fail --silent --show-error \
  -H 'Content-Type: application/json' \
  --data-binary @examples/policy-change-en.json \
  http://127.0.0.1:3000/TraceDocs/api/next/review_policy_change
```

The static SiteGround ZIP contains no Node process, remote MCP endpoint or API credentials.

## Choose a handoff

| Export | Contents | Verification |
| --- | --- | --- |
| Readable report | Plain text with findings, positions, changes lacking a displayed passage and human notes | Read with the originals |
| Workspace | Both extracted sources, statements, decisions, notes and checksums. Original PDF bytes are excluded. | **Open workspace file** replays the review before attaching the saved decisions. The original file is needed to render pages. |
| [Decision queue](../schemas/review-queue.schema.json) | Scoped row IDs, review ID, categories, decisions and checksum. No excerpts, file names or notes. | `node scripts/tracedocs.mjs queue-check --sources data/input.json < data/queue.json` |
| [Machine report](../schemas/impact.schema.json) | Bounded excerpts, claim text, citations, provenance, coverage and local rule outputs | `node scripts/tracedocs.mjs impact-check --sources data/input.json < data/review.json` |
| Replay input | Both complete extracted documents and claims | Supply privately as `data/input.json` |

Use these commands after saving the relevant files under the example names. A queue ID such as `r3` has meaning only within its exact `reviewId`. A digest detects mismatched bytes or accidental changes. A party able to change the file can generate a new digest. None of these checks verifies an author, authenticates the reviewer or certifies a conclusion. Keep reviewer identity and approval records in an independently controlled system.

## Known limits

The [policy experiments](../BENCHMARK_RESULTS.md) found missed indirect constraints and false alarms. No calibrated probabilities, independent validation of domain performance or evidence of time savings are claimed. Evaluate real editing effort, corrections and missed changes on consented independent cases before any operational rollout.
