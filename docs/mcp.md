# MCP and browser agents

## Local stdio

Use Node 22.13+ and run `npm ci`. No browser or network provider is required. Run `node examples/agent.mjs` to exercise the [official client example](../examples/agent.mjs). It estimates 100 pairs, distinguishes a contradiction from an incorrect citation, verifies the literal passage in its fragment and deletes the handle in a finally block.

Adapt the absolute path for clients supporting this common configuration shape.

```json
{
  "mcpServers": {
    "tracedocs-next": {
      "command": "node",
      "args": ["/absolute/path/TraceDocs/server/stdio.mjs"],
      "env": { "TRACEDOCS_NEXT_JEV_MAX_CALLS": "0" }
    }
  }
}
```

Invoke Node directly so package-manager banners cannot interfere with stdout. One child process serves one local principal. A new process cannot read old handles.

## Streamable HTTP

After `npm run build && npm start`, connect an MCP client to `http://127.0.0.1:3000/TraceDocs/mcp/next`. Supply a bearer token when configured. Use [the deployment guide](deployment.md) before considering private network access. The bearer gate is for a trusted operator. It does not implement a public OAuth authorization service.

The official JavaScript SDK client and server are pinned in the lockfile. Tests used 2.6.0 with 2026-07-28 for auto negotiation over HTTP and stdio and 2025-11-25 for legacy HTTP. The MCP transport has no durable job session. A retained audit is a separate application capability. Run `node --test tests/next-mcp.test.mjs tests/examples.test.mjs` after building. These tests use separate Node processes and loopback HTTP. They do not prove compatibility with every client. See [the dated protocol study](research/protocols.md).

## Pin the evaluator

The [SDK example](../examples/agent.mjs) exercises [plan acceptance](evaluator-profiles.md) over stdio. Request `estimate_evaluation_cost` with a pinned provider, model and cap. Check recipient, scope, retention and ceilings. Call `verify_answer` with the same input, `acceptedPlan` and a fresh `idempotencyKey`. Compare the returned run receipt to the plan and inspect coverage. This example uses only local rules. The original unpinned request stays compatible.

## Tool sequence

1. **inspect_collection** confirms versioned fragment IDs and active scope. It receives documents as supplied text. The Next server cannot read local paths or fetch links.
2. **estimate_evaluation_cost** plans the answer or explicit assertions. Check eligible pairs before requesting inference. No provider traffic occurs.
3. **verify_answer** returns compact claim decisions, coverage, first references and citation checks. Send one explicit claim to check a single statement. For further reading request retain true. A null handle leaves no retrievable record.
4. **read_audit** pages through typed sections. **get_source_fragment** expands a specific reference. The same principal must supply the handle. Never send a handle to an unrelated tool.
5. **compare_documents** independently compares before and after by line. It needs no handle and makes no semantic judgment. For large changes it can return a nonminimal but reversible replacement of the changed region.
6. **forget_audit** revokes the read handle. Call it when done. A second deletion or subsequent read returns AUDIT_UNAVAILABLE.

Tool inputs and outputs are in [the schema catalog](../schemas/README.md). Success has structuredContent plus JSON text for clients that require a text fallback. Read only one representation. Check isError before consuming a result. The SDK can reject malformed messages before tool dispatch. Set a progress token for notifications when supported. Cancellation is request-scoped. Avoid blindly retrying paid work.

### Policy changes

The eighth tool, **review_policy_change**, accepts one to 20 explicit claims and two snapshots or dated collections. Use the [sample arguments](../examples/policy-change-en.json). It is stateless and local. The output is a compact summary with one evidence excerpt and one separate context excerpt per side. Inspect omission counts, original offsets and `automaticApproval`. Use [the CLI](policy-review.md) to reproduce the full report. This Node tool is independent of the static website, Classic and the Studio-only WebMCP controls.

### Reading a retained audit

Supply handle, section and optional offset and limit. Offset starts at zero, limit defaults to 20 and is capped at 50. The 128,000-byte row budget can produce shorter pages. Keep the same filters and follow next until null. The handle expires after 15 minutes without extension and does not survive process restart.

| Section | Contents | claimId |
| --- | --- | --- |
| claims | Status, assertion, reasons, coverage, sensitivity and evidence count | Optional |
| evidence | Exact quoted source relationships including counterevidence | Optional |
| trace | Full judgments, scores, errors and cache markers | Optional |
| previews | Group membership and preview observations | Optional |
| sensitivity | Recomputed statuses after removing one lineage's evidence | Optional |
| nodes, edges | Projected graph including declared, extracted, rule and model links | Omit |
| documents, fragments | Metadata and locations, excluding full text | Omit |
| review | Unverified references to inspect manually. Optional ranking bm25 or olfi and reviewLimit 1–20 | Required |

A review candidate always has a null relation and the page reports NOT_EVALUATED. Selection metadata shows fallback and limits. It cannot change the audit. For a full export use the matching protected Node [HTTP route](api.md) on the same instance and principal. No full-document export tool is in the MCP catalog.

## WebMCP

Studio can register **inspect_audit** and **get_evidence** for a completed local audit, in pages of five. The user must enable access in the privacy dialog. The evidence tool requires the matching auditId and claimId. Both return untrusted data. Revocation clears the report reference, aborts registrations and invalidates stale callbacks. Browser hosts can retain copies of data they already read.

The [adapter](../public_src/studio/agent.js) feature-detects toolManager and earlier modelContext variants. Contract, partial-registration and revocation tests use controlled host objects. Native support varies. The Node SDK tests are independent of these browser checks.

## Migration

Classic clients retain `/TraceDocs/mcp`, their original question payloads and tool names. The Next endpoint accepts explicit answer verification against submitted collections. A classic score alone cannot become a Next decision. Re-index text and re-run verification, retaining the original record as a separate observation. Neither the classic PHP adapter nor the standalone Worker exposes the seven Next tools. The separately connected private MCP described in the [baseline](baseline.md) is another deployment.
