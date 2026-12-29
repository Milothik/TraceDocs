# Can an evaluator supply a location?

This offline prototype tests a stricter alternative. An evaluator can propose a quotation and a relation. TraceDocs alone locates the quotation in the exact fragment. If the quotation appears twice, overlaps another occurrence, changes a character or is missing from a positive judgment, the pair stays incomplete. A future adapter may ask for more context through a separate request. This one cannot.

```sh
npm ci
node --test tests/provider-fixtures.test.mjs tests/evaluator-profiles.test.mjs
```

The two [fixture adapters](adapter.mjs) implement the engine's evaluate interface. The Responses-shaped example follows the official [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses) and [Responses](https://developers.openai.com/api/reference/resources/responses/methods/create/index.md) guidance read on 29 December 2026. It accepts a deliberately narrow single-message subset, checks for a completed text result and rejects refusals, extra messages or truncation. The gateway envelope is a proposed private protocol. Model names are fictitious. Neither adapter is registered in the shipping server, takes credentials, opens a socket or has a default transport.

The tests cover literal Unicode spans, typed output, scope, unsupported provider locations, uncertainty, instructions, preview boundaries, incomplete and oversized results, response version, input separation and offline replay. Deliberately scripted verdicts include support for “one month” against a passage about “30 days”. This demonstrates a limitation. Finding an exact quotation does not make those intervals interchangeable. The fixtures do not establish that a real model follows these instructions, understands a claim or resists prompt injection. They cannot establish a token budget, price, latency or accuracy.

The existing [Jev adapter](../../server/evaluators/jev.mjs) makes a different contract explicit. It judges the entire supplied passage with fixed Choice and Noul questions. Canonical full-passage coordinates come from the engine. A preview can drive discovery but cannot become evidence. Benchmark the two judgments independently with permission and a locked dataset before considering any product change.
