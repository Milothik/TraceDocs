# Developer quickstart

[Try Studio without installing anything](../demo/README.md) · [Try policy review](../README.md#try-it-in-one-minute) · [Review the data boundaries](../SECURITY.md)

These examples run with local rules. Leave provider credentials unset. Use Node.js 24 (minimum 22.13) and Python 3.

For the [dependency register](register.md), run `node examples/register-agent.mjs en` after installing dependencies. Expect a stale review on BOT-02 despite textual support. Use `npm run test:register` to exercise file handling, replay and MCP.

## 1. Build the branch

```sh
git clone --branch codex/tracedocs-next https://github.com/Milothik/TraceDocs.git
cd TraceDocs
npm ci
npm run build
npm run validate
npm run schemas -- --check
```

Run `npm start` to open [the homepage](http://127.0.0.1:3000/TraceDocs/), [the bilingual review desk](http://127.0.0.1:3000/TraceDocs/?lang=es#demo), [Studio](http://127.0.0.1:3000/TraceDocs/studio/) or the [classic interface](http://127.0.0.1:3000/TraceDocs/classic.html). Keep the server running for the HTTP example. Use a second terminal at the repository root for the following commands. The CLI, JavaScript and stdio examples can also run with the server stopped.

## 2. Verify an exported claim

```sh
mkdir -p data
node scripts/tracedocs.mjs demo > data/input.json
node scripts/tracedocs.mjs estimate < data/input.json
node scripts/tracedocs.mjs audit < data/input.json > data/report.json
node scripts/tracedocs.mjs replay < data/report.json
node scripts/tracedocs.mjs receipt c1 < data/report.json > data/c1.json
node scripts/tracedocs.mjs check --sources examples/audit-en.json < data/c1.json
```

The [English input](../examples/audit-en.json) has five claims and twenty fragments. Expect 100 pairs, a `MATCH` on replay, two source texts checked and one exact quote range. For [Spanish](localization.md), generate the input with `demo es` and check against `examples/audit-es.json`.

A receipt is unsigned. It lets you compare the quote and its position with a source you already trust. A full export may contain entire documents. Model replay consumes recorded observations without contacting the provider. See the [CLI guide](cli.md) for the limits of each check.

## 3. Embed the local engine

From the repository root, paste the following command into a POSIX shell.

```sh
node --input-type=module <<'JS'
import { verifyAnswer, makeReceipt } from './public_src/next/index.js';

const audit = await verifyAnswer({
  documents: [{ id: 'terms', name: 'Terms.txt', text: 'Returns are accepted for 30 days.' }],
  answer: 'Returns are accepted for 90 days. [terms:1]',
  mode: 'audit'
});
const claim = audit.claims[0];
const receipt = await makeReceipt(audit, claim.id);
console.log(receipt.claim.status, claim.evidence[0]?.quote, claim.coverage.complete);
JS
```

Expect `CONTRADICTED`, the 30-day sentence and `true` for coverage. A caller supplies the answer. The engine splits explicit claims, reads the active fragments, checks source links, applies the [decision policy](architecture.md#decision-procedure) and builds a graph. Always surface incomplete evaluations to the agent.

## 4. Try the agent clients

```sh
node examples/agent.mjs
node examples/http.mjs
```

The [official MCP SDK client](../examples/agent.mjs) starts a child process. It verifies the first quote and reports the fifth claim as `SUPPORTED` with an `UNSUPPORTED` citation. The [HTTP client](../examples/http.mjs) reads progress events from the local service and checks a receipt. Both examples request temporary retention and delete the record afterward.

| Interface | Entry point | Data boundary |
| --- | --- | --- |
| [Policy review](policy-review.md) | `/TraceDocs/`, `#demo`, `#review` or `TraceDocs.html` | Browser-local review, separate decision notes, report and workspace export. |
| Studio and standalone HTML | `/TraceDocs/studio/` or `TraceDocs-Next.html` | Local extraction and evaluation. Read-only browser agent access starts disabled. |
| JavaScript | `public_src/next/index.js` | In process. The caller chooses the evaluation provider. |
| Node JSON and progress | `POST /TraceDocs/api/next/verify_answer` | Loopback by default. Local rules unless Jev is explicitly requested and enabled. |
| MCP Streamable HTTP | `/TraceDocs/mcp/next` | Eight tools with paged results. Retention is opt-in. |
| MCP stdio | `node server/stdio.mjs` | The same tools in a local child process. |
| Classic APIs | `/TraceDocs/mcp` and classic routes | Historical question flow and quota. A configured Jev server can send content externally. |

## 5. Check the build

```sh
npm test
npm run acceptance
node scripts/benchmark-tables.mjs --check
```

See [contributing](../CONTRIBUTING.md) for Chromium, PHP and compatibility tests. To build the [offline download](../demo/README.md), run `npm run portable` after the final build. Each new build replaces `dist`.

[API](api.md) · [MCP and WebMCP](mcp.md) · [Agent guide](agents.md) · [JSON Schemas](../schemas/README.md) · [Deployment](deployment.md) · [Recovery](recovery.md) · [Measured limitations](../BENCHMARK_RESULTS.md)
