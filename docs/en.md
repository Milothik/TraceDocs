# TraceDocs Next

[Download the offline demo](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portatil.zip) · [Spanish README](../README.md)

Extract the ZIP and open TraceDocs-Next.html in recent Chrome or Chromium. Change ES to EN in the toolbar. No account or provider key required.

**Take an answer apart, check each assertion against the original text, and keep the evidence with the decision.**

TraceDocs is an English and Spanish document workbench and an agent interface. An answer can contain a true statement with a bad citation, an overstatement that ignores an exception, or a contradiction between two versions. TraceDocs keeps those problems separate. Follow a claim to the exact source passage, see what was evaluated and export a portable record for independent review.

**0.8.0-dev · research branch.** The current browser uses conservative local rules. A versioned TypeSafe Jev adapter is available with explicit server configuration and a finite budget. No model signal is calibrated as a probability of truth. This branch is separate from main and from the public installation.

![TraceDocs Studio showing a 90-day claim against a source that says 30 days](../media/studio-en.png)

[Versión en español](es.md) · [Measured results](../BENCHMARK_RESULTS.md) · [Reproduce the benchmark](../benchmark/README.md) · [Research](research/landscape.md) · [State and recovery](../PROJECT_STATE.md)

## Try it in a minute

Use Node.js 24 (minimum 22.13) and Python 3. No account or model weights are needed for Studio.

```sh
git clone --branch codex/tracedocs-next https://github.com/Milothik/TraceDocs.git
cd TraceDocs
npm ci
npm run build
npm start
```

Open [Studio in English](http://127.0.0.1:3000/TraceDocs/studio/?lang=en) or [en español](http://127.0.0.1:3000/TraceDocs/studio/?lang=es). The example is synthetic and computed on load.

1. Select **01**. The answer says 90 days. The source says 30. Open the location details and inspect its offsets.
2. Select **02** and **Graph**. Two documents include the same assertion. Review their provenance before treating them as independent.
3. Select **03**. A condition changes the scope. For **04**, inspect related passages without converting a suggestion into support.
4. Select **05**. The claim has support elsewhere, but its supplied citation points to the wrong passage. Export the selected claim or the full audit.

[Inspect the graph](../media/graph.png) · [Mobile view](../media/studio-mobile-reader.png) · [Spanish view](../media/studio-es.png)

Choose **New audit** to load local documents or paste text. The original source stays untrusted. A PDF needs a usable text layer. Unsupported scans, tables and complex layouts require separate review. For a self-contained offline copy run `npm run portable` after the build and open `dist/TraceDocs-Next.html`. Rebuilding clears dist. The [classic interface](http://127.0.0.1:3000/TraceDocs/) remains available under its original route. See [the historical RC1 README](classic.md) for the original deployment model.

## Audit from a terminal

```sh
mkdir -p data
node scripts/tracedocs.mjs audit < examples/audit-en.json > data/report.json
node scripts/tracedocs.mjs replay < data/report.json
node scripts/tracedocs.mjs receipt c1 < data/report.json > data/c1.json
node scripts/tracedocs.mjs check --sources examples/audit-en.json < data/c1.json
```

The check compares source text hashes and quote ranges. A receipt is unsigned. Replaying a model audit uses its recorded observations. Full exports can contain entire source documents. Read the [CLI guide](cli.md) before sharing.

## Use it in an agent

```js
import { verifyAnswer, makeReceipt } from './public_src/next/index.js';

const audit = await verifyAnswer({
  documents: [{ id: 'terms', name: 'Terms.txt', text: 'Returns are accepted for 30 days.' }],
  answer: 'Returns are accepted for 90 days. [terms:1]',
  mode: 'audit'
});
const claim = audit.claims[0];
console.log(claim.status, claim.evidence[0]?.quote, claim.coverage);
const receipt = await makeReceipt(audit, claim.id);
```

The caller supplies the answer. The engine splits explicit claims, reads the active fragments, checks source links, applies the decision policy and projects a graph. It can mark a claim supported, partially supported, contradicted, ambiguous, insufficiently evidenced, non-verifiable or incompletely evaluated. An incomplete review must remain visible to the agent.

| Interface | Entry point | Data boundary |
| --- | --- | --- |
| Studio and standalone HTML | /TraceDocs/studio/ | Local extraction and local evaluation. Optional read-only WebMCP access is off initially. |
| JavaScript | public_src/next/index.js | In-process. The caller chooses the evaluation provider. |
| Node JSON and progress | POST /TraceDocs/api/next/verify_answer | Loopback by default. Local rules unless Jev is explicitly requested and enabled. |
| MCP Streamable HTTP | /TraceDocs/mcp/next | Seven tools with paged results. Retention is opt-in. |
| MCP stdio | node server/stdio.mjs | Same seven tools in a local child process. |
| Original APIs | /TraceDocs/mcp and classic routes | Historical question flow and quota. A configured Jev server can send content externally. |

## Reference

[Architecture and decision rules](architecture.md) · [API](api.md) · [MCP and WebMCP](mcp.md) · [Agent guide](agents.md) · [JSON Schemas](../schemas/README.md)

[Private deployment](deployment.md) · [Recovery](recovery.md) · [Security and data flows](../SECURITY.md) · [Contributing](../CONTRIBUTING.md) · [Changelog](../CHANGELOG.md)

Try the official SDK client with `node examples/agent.mjs`. With the local service running, `node examples/http.mjs` reads streaming progress and validates a single claim from a synthetic audit. Both examples remove the retained record.

## Current evidence

The [results ledger](../BENCHMARK_RESULTS.md) includes unfavorable findings. Local audit got 154/240 synthetic test decisions correct but recovered **zero of 366** annotated SciFact dev sentences. The optional [NLI experiment](../experiments/nli/README.md) improves some controlled examples and also makes errors. A high scan coverage cannot establish adequate retrieval. Never use an automated verdict alone for a consequential decision.

[Olfi acceptance fixtures](../acceptance/README.md) · [Olfi candidate ranking](../experiments/olfi/README.md) · [MeaningCI regression checks](meaningci.md) · [Jev review](research/jev.md) · [MCP research](research/protocols.md) · [Base revisions](baseline.md)

## Test and contribute

```sh
npm run build
npm run validate
npm test
npm run acceptance
npm run benchmark
```

Use a local Chromium executable via CHROMIUM_PATH or install the pinned Playwright browser with `npx playwright install chromium`. Then run `npm run test:studio`, `npm run test:files`, `npm run test:import` and `npm run test:portable`. Run `node tests/portable-browser.mjs --file` for direct-file mode with the Playwright browser.

Read [AGENTS.md](../AGENTS.md), [decisions](../DECISIONS.md), [roadmap](../ROADMAP.md) and [next steps](../NEXT_STEPS.md). TraceDocs code is under the [project license](../LICENSE). Third-party software, datasets, model weights and fonts retain their [own terms](../THIRD_PARTY_NOTICES.md).
