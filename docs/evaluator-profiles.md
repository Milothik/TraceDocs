# Inspect the work before an agent runs it

A caller can pin the evaluation model, inspect the recipient, bound attempts and match the result to that exact plan. The same calls work over stdio, Streamable HTTP and the Node JSON API. [Run the SDK example](../examples/agent.mjs) with `node examples/agent.mjs` after `npm ci`. It uses local rules and sends zero provider requests.

## Compatibility

* Existing calls without a model keep their previous response shape. A missing provider means local rules. The original explicit Jev path retains its separate key, server process ceiling and per-request `maxCalls`. Plan acceptance and duplicate detection are opt-in additions. Old calls do not gain those protections.
* The new `model` field opts into a bound plan. Never pass a key, endpoint, user identifier, price, instructions or raw credentials as tool arguments. The service owns the [catalog](../server/evaluators/catalog.mjs). No additional MCP tool is required.
* `review_policy_change` is always local. A model selection on the public website is a UI simulation, isolated from this Node API.

| provider | model | What can run | Data sent to a model service |
| --- | --- | --- | --- |
| `local` | `local-rules-1.1` | Default deterministic rules on the machine running the engine | Nothing |
| `jev` | `jev-1.14.0` | Explicit operator configuration and a request cap | Assertion, one passage or a labeled group of previews, fixed evaluation questions and model ID |
| `jev` | `jev-1.16.0` | Disabled in shipped entry points. Exercised with injected fixture responses only. | Same planned shape, no silent upgrade |

Local execution on a remote Node server still sends the submitted material to that server. The local browser and desktop builds have different boundaries. Review [security](../SECURITY.md) and [TypeSafe conditions](research/jev.md). Customer key storage, authentication with a Google account, purchasing credits and production multi-user budgets are outside this server.

## Two calls

Send the following synthetic input to `estimate_evaluation_cost` on a trusted instance.

```json
{
  "documents": [{"id":"policy","name":"Rules","text":"Access lasts 14 days."}],
  "answer":"Access lasts 14 days. [policy:1]",
  "mode":"audit",
  "provider":"local",
  "model":"local-rules-1.1",
  "maxCalls":1,
  "retain":false
}
```

Read `proposal.status`, `profile.recipient`, `documentTransmission`, `retentionMinutes`, `callCeiling`, `remoteCallCeiling` and `maySkipPairs`. A ceiling bounds attempts without retries. Discovery may omit passages even if all planned calls fit. The server has a 20,000-pair bound. The Jev cap is 1–120 requested calls per run. It enforces 64 KiB for each request and decoded response and a 20 s timeout per attempt. It transmits no source names or document IDs as separate metadata. Contents may themselves identify people.

If acceptable, call `verify_answer` with identical input, adding `acceptedPlan` set to the returned `proposal.planId` and `idempotencyKey` set to a fresh opaque random ID (16–96 ASCII letters, numbers, underscores or hyphens). Reuse that ID if a response is lost. Changed text, provider, mode, validity date, cap or retention requires a new plan. Check the returned `runReceipt.planId` and `runReceipt.auditId` against the plan and audit. Read coverage and claims before making any decision.

The ID binds the request by digest. It does not authenticate anyone, record human consent or reserve a budget. A valid plan authorizes no account access. The status at planning time describes configuration, not future capacity. The estimate does not debit quota. The requested cap has to fit the process allowance when execution starts, even if the eligible work looks smaller.

## Failure and retention

| Condition | Handling |
| --- | --- |
| `PLAN_MISMATCH`, `PROVIDER_MODEL_MISMATCH` | Stop and obtain a new plan for the exact intended input. |
| `DUPLICATE_REQUEST` | The same principal already submitted that ID. Do not retry under a fresh ID without checking the earlier attempt. No report is cached for automatic replay. |
| `PREVIEW_DISABLED`, `JEV_DISABLED_OR_EXHAUSTED`, `INVALID_JEV_BUDGET` | No inference. An operator must decide whether access can change. |
| `REQUEST_REGISTRY_FULL` | The single process has recorded 10,000 planned request IDs. It refuses more planned requests rather than evicting an active guard. |
| Timeout, rate limit, malformed or oversized response | No automatic retry or fallback. Review missing pairs and the bounded outcome counters. Provider errors and response bodies stay out of exports. |

The process stores digests of principal and request ID, separate from optional audit handles. Closing the process loses these guards and the process allowance. A restart is not a reconciliation mechanism. This feature does not coordinate replicas. Keep a private local copy of any receipt you need, especially after `forget_audit`. No submitted document is stored by this guard. The evaluation run receipt describes work, independent of the claim evidence receipt.

`reportedInputTokens` is present as a number only when every attempted Jev call returned a validated token count. A failed request may still incur provider usage. `cost` remains null. A dated price-table identifier points to the [public list snapshot](../RESEARCH_LOG.md) and cannot establish an invoice, subscription or spend ceiling. The displayed scores are uncalibrated. No provider controls citation offsets.
