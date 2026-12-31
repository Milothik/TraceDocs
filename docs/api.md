# Next API reference

Use the [CLI](cli.md) for a one-off check. Use the JS engine for a full local report or the private Node API for paged access and progress. See [policy and limits](architecture.md), [MCP tools](mcp.md), [JSON Schemas](../schemas/README.md) and [security](../SECURITY.md). These are development contracts.

For optional model selection and matching plans to completed audits, read [evaluator profiles](evaluator-profiles.md). A preflight stays offline relative to the provider. Sending a preflight to a remote TraceDocs service still shares the input with that service.

## HTTP quickstart

Run `npm ci && npm run build && npm start`. Leave provider keys unset. In a second terminal at the same checkout run the authenticated-capable [streaming sample](../examples/http.mjs) with `node examples/http.mjs`. It submits the [synthetic English example](../examples/audit-en.json), verifies a receipt using independent input text, and deletes the retained record. Both processes must have the same PORT and TRACEDOCS_TOKEN if set. The example uses the default base path.

A request without retention is enough for the main verdicts.

```sh
curl --fail-with-body --silent --show-error \
  -H 'Content-Type: application/json' \
  --data-binary @examples/audit-en.json \
  http://127.0.0.1:3000/TraceDocs/api/next/verify_answer
```

All Next JSON routes take POST under `/TraceDocs/api/next/`. Send a JSON object with UTF-8 content and `Content-Type: application/json`. When a token is configured, send `Authorization: Bearer <secret>` through a private client and a protected transport. Never put secrets in links, logs or examples. Same-origin Studio does its own local work. Remote browser API use is restricted.

| Route suffix | Request | Response |
| --- | --- | --- |
| inspect_collection | documents, optional asOf and page | Document metadata, warnings and paged fragment locations. Headings and names can contain private text. |
| estimate_evaluation_cost | documents and answer or claims, optional asOf, mode, provider, model, maxCalls and retain | Eligible fragments, verifiable claims, pairs, preview calls, upper bound without retries. Both price and token count are unknown. |
| verify_answer | Estimate fields plus acceptedPlan and idempotencyKey for pinned models | Compact summary with optional runReceipt, provider, claim statuses, citation checks, warnings, coverage, metrics and optional handle. No complete source bodies in this response. |
| read_audit | handle, section and optional filters or page | A validated page of rows, total and next offset. See [section types](mcp.md). |
| get_source_fragment | handle and fragmentId | Literal extracted text and version, text and file hashes, UTF-16 offsets, extractor, structure and trust label. |
| review_policy_change | Earlier and current source, 1–20 claims and optional reference dates | [Compact report](policy-review.md) with scoped changes, versioned passages, citation suggestions and explicit review priorities. Stateless, local rules. |
| compare_documents | before and after documents, optional changesOnly and page | Lines tagged added, removed or unchanged. The two line numbers refer to the appropriate versions. |
| forget_audit | handle | deleted true. Requests with unknown or expired handles fail. |
| export_audit | handle and optional format, claimId required only for a receipt | Full audit for json or omitted format, one receipt for receipt, or JSON-LD array for annotations. HTTP only. |

Use [the policy change example](../examples/policy-change-en.json) for `POST /TraceDocs/api/next/review_policy_change`. This operation accepts either a single text snapshot with optional name or a collection under each side. Its text inputs and 20-claim ceiling differ from the answer verification operation. It never accepts a provider key, uploaded archive or read handle.

### Input

* Every document has a unique ID matching `^[A-Za-z0-9_-]{1,64}$`, a name of up to 300 UTF-16 units and nonblank text. Optional fields are validFrom, validTo and derivedFrom (an array of source IDs). Dates are calendar days in YYYY-MM-DD. Input is extracted text. File bytes, local paths and URLs cannot be fetched through this API.
* Provide exactly one of answer (up to 30,000 units) or claims (1–64). Each explicit claim has text (up to 2,000 units), optional kind quote, summary or paraphrase, and up to 32 references in citations. An inline reference like `[policy:4]` addresses the fourth indexed fragment of policy.
* The default mode is audit. exhaustive has the same plan. balanced and fast can skip material. Use asOf when time matters. See [coverage and policy](architecture.md). The defaults are local and retain false. A budget of zero can demonstrate incomplete local evaluation.
* The optional jev provider requires separate server credentials, a positive process allowance and maxCalls from 1 through 120. An estimate does not reserve funds. Each attempted request consumes capacity. Disabled inference returns an error. Mid-audit failures give explicit incomplete statuses. See [provider requirements](research/jev.md).
* All inputs are strict. Limit the body to 1,800,000 bytes. Core limits are 32 documents, 2,000,000 UTF-16 units across the collection, 20,000 fragments and 100,000 pairs. The Node service limits verification to 20,000 pairs. Additional output caps apply. A size failure requires a smaller explicit scope.

### Progress and errors

Request `Accept: application/x-ndjson` on verify_answer to stream newline-delimited objects. A progress event has type progress, completed, total and calls. Completed counts scheduled pairs that have been processed or skipped. Inspect coverage on the final result. Progress events can repeat. The terminal event is either `{"type":"result","output":{...}}` or `{"type":"error","code":"..."}`. Always check the terminal event, including for HTTP 200. Closing a stream signals cancellation. Already submitted provider work can still incur cost.

Nonstreaming errors have an error code. Invalid input or a rejected export uses 400, invalid authentication 401, denied access or unavailable Jev 403, missing operation or retained report 404, non-POST 405, cancellation 408, over-limit 413, wrong media type 415 and saturation 429. The outer HTTP adapter can reject requests before JSON handling, including a plain-text 413. No retry loop is implied. A lost response could already have consumed provider calls.

## JavaScript and providers

```js
import {
  createEvaluationCache, verifyAnswer, makeReceipt, verifyReceipt, replayAudit
} from './public_src/next/index.js'

const documents = [
  {id:'old',name:'v1',text:'Notice is 45 days.',validTo:'2026-01-01'},
  {id:'new',name:'v2',text:'Notice is 30 days.',validFrom:'2026-01-01',derivedFrom:['old']}
]
const cache = createEvaluationCache(256)
const report = await verifyAnswer({
  documents, claims:[{text:'Notice is 45 days.',citations:['old:1']}],
  asOf:'2026-01-01', cache, mode:'audit', concurrency:2
})
const receipt = await makeReceipt(report,'c1')
console.log(report.claims[0].status, await verifyReceipt(receipt,documents))
console.log(await replayAudit(report))
cache.clear()
```

Use a secure browser context or a supported Node version. The in-process API accepts optional extractor, sha256, warnings and spans with explicit page, paragraph, section and rects. Only supply metadata that was actually measured. The JS caller can also set an AbortSignal in signal, onProgress callback, cache handle, concurrency (1–16, default 3), retries (0–3, default 0), timeoutMs (1–120000, default 20000) and maxCalls. Keep one cache per trust boundary. Pass the same provider instance when resuming.

A provider supplies an ID, a version and an evaluate function. The API takes the provider object in JS and a provider name in HTTP. The evaluate function receives `{claim, fragment:{id,text}, stage, signal}`. Stage is preview or full. Return one of SUPPORTS, CONTRADICTS, QUALIFIES, PARTIALLY_SUPPORTS, QUARANTINED, UNRELATED in relation. Optional scores have at most 32 named finite numbers in [0,1]. Optional fields include choice, tokens and up to 100 matches with a relationship and local UTF-16 start and end. A part index can link partial support to one structured subclaim. Without matches, a positive relationship points to the whole fragment. Failed calls cannot generate positive edges. Each provider must honor cancellation and enforce its own trust boundary. Prefer `requiresBudget:true` for any billable provider. Declare `cacheScope:'text'` only for pure text-and-stage semantics.

To check exported data, combine the [wire contracts](../schemas/README.md) with the [independent verification procedure](cli.md). An audit ID alone is not a read credential or an authenticity proof.
