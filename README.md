# TraceDocs Next

**Where does the document say that?** TraceDocs checks an answer against its sources, one claim at a time. Follow a finding to the exact passage, see which documents share an origin and export a record another person can check offline.

**[Download the offline demo · ZIP, 746 KB](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portable.zip)** · [Read the illustrated walkthrough](docs/presentation.md) · [Review draft PR #1](https://github.com/Milothik/TraceDocs/pull/1)

> **0.8.0-dev · Research branch**
>
> GitHub opens `main` by default. To find this work again, select **Code → main → codex/tracedocs-next** or bookmark the [Next README](https://github.com/Milothik/TraceDocs/blob/codex/tracedocs-next/README.md). The public installation and `main` remain unchanged.

![Studio compares the answer’s 90-day claim with the 30 days highlighted on line 7 of the retention policy.](media/studio-en.png)

## Try it in one minute

Extract the [ZIP](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portable.zip) and open **TraceDocs-Next.html** in a recent desktop version of Chrome or Chromium. The browser runs the [synthetic example](examples/audit-en.json) locally. No account, server or API key is required. Select **EN** to switch to Spanish.

| Select | What to check |
| --- | --- |
| **01 · Contradiction** | The answer says 90 days. The policy says **30 days** on line 7. |
| **02 · Shared source** | Open **Graph**. Two documents support the claim. The guide derives from the policy, so both belong to one known source family. |
| **03 · Missing condition** | The answer leaves out the exception for a legal hold. |
| **04 · Insufficient evidence** | Choose **Find related passages → Olfi**. You can inspect suggestions without changing the verdict. |
| **05 · Wrong citation** | The policy supports a 24-hour limit. The cited passage in the guide does not. Choose **Export → Selected claim** to save a JSON receipt. |

Choose **New audit** to try your own documents and paste an answer. Full reports include the source texts. Keep those downloads private. PDFs need a readable text layer. Scans, complex tables and paraphrases need human review.

[Download instructions and checksums](demo/README.md) · [Evidence graph](media/graph.png) · [Olfi review](media/olfi-review.png) · [Mobile reader](media/studio-mobile-reader.png) · [Language support](docs/localization.md)

## What changed in Next

| Capability | Where to inspect it |
| --- | --- |
| Check a whole answer, review each citation and compare documents in English or Spanish. | [Studio](public_src/studio) · [Developer quickstart](docs/quickstart.md) |
| Track source versions, dates, shared provenance, exact quotes and the scope of each judgment. | [Evidence engine](public_src/next) · [Decision rules](docs/architecture.md) |
| Replay an audit, check an individual claim against the original text or export Web Annotations. | [CLI](docs/cli.md) · [JSON Schemas](schemas/README.md) |
| Retrieve just the evidence an agent needs through seven MCP tools, stream progress over HTTP and delete a retained report. | [MCP client](examples/agent.mjs) · [HTTP client](examples/http.mjs) · [WebMCP](docs/mcp.md) |
| Reproduce Olfi’s 24 bilingual acceptance cases and compare candidate passages at a fixed reading budget. | [Acceptance checks](acceptance/README.md) · [Ranking experiment](experiments/olfi/README.md) |
| Compare versions and detect changes in retrieval, abstention and citation quality. | [Baseline](docs/baseline.md) · [Published tables](benchmark/results/v1/README.md) · [MeaningCI](docs/meaningci.md) |

[Compare with main](https://github.com/Milothik/TraceDocs/compare/main...codex/tracedocs-next) · [Compare with 0.7.0 RC1](https://github.com/Milothik/TraceDocs/compare/codex/tracedocs-0.7.0-rc1...codex/tracedocs-next) · [Branch history](https://github.com/Milothik/TraceDocs/commits/codex/tracedocs-next/) · [Changelog](CHANGELOG.md)

## What the measurements show

We evaluated 1,200 synthetic cases and 300 SciFact development claims. Local rules got **154 of 240** decisions right on the synthetic test split. On SciFact they evaluated all 3,106 claim–fragment pairs and recovered **0 of 366** annotated sentences. Coverage tells you how much the evaluator checked. It cannot tell you how much evidence it missed.

A separate experiment measured suggestions for human review. At up to five passages per claim and 1,410 suggestions per method, Olfi retrieved **257 of 366** reference sentences and Next BM25 retrieved **244**. The advantage was uncertain at three passages. A suggested passage still needs review before it can count as evidence.

The portable demo uses local rules. A server can enable **TypeSafe Jev** with a call budget and no lexical prefilter. Its scores have no calibration as probabilities of truth. The published comparisons use offline methods. The evidence so far does not justify a 1.0 release.

[Results and limitations](BENCHMARK_RESULTS.md) · [Reproduce the benchmark](benchmark/README.md) · [Local NLI](experiments/nli/README.md) · [Jev review](docs/research/jev.md) · [Research survey](docs/research/landscape.md)

## Run from source

Use Node.js 24 (minimum 22.13) and Python 3.

```sh
git clone --branch codex/tracedocs-next https://github.com/Milothik/TraceDocs.git
cd TraceDocs
npm ci
npm run build
npm start
```

Open [Studio](http://127.0.0.1:3000/TraceDocs/studio/), [Studio in Spanish](http://127.0.0.1:3000/TraceDocs/studio/?lang=es) or the [classic interface](http://127.0.0.1:3000/TraceDocs/). In another terminal, run the following from the repository root.

```sh
mkdir -p data
node scripts/tracedocs.mjs audit < examples/audit-en.json > data/report.json
node scripts/tracedocs.mjs replay < data/report.json
node scripts/tracedocs.mjs receipt c1 < data/report.json > data/c1.json
node scripts/tracedocs.mjs check --sources examples/audit-en.json < data/c1.json
node examples/agent.mjs
```

Expect `MATCH` from replay, two source texts and one quote range checked, and `CONTRADICTED` for the first claim. The receipt is unsigned. Checking the text and offsets cannot certify authorship or establish whether a document is true.

## Documentation

| Goal | Start here |
| --- | --- |
| Integrate an agent | [API](docs/api.md) · [MCP and WebMCP](docs/mcp.md) · [Agent guide](docs/agents.md) · [Examples](examples) |
| Run a private installation | [Deployment](docs/deployment.md) · [Data flows and security](SECURITY.md) · [Recovery](docs/recovery.md) |
| Review the work | [Project state](PROJECT_STATE.md) · [Research log](RESEARCH_LOG.md) · [Decisions](DECISIONS.md) · [Roadmap](ROADMAP.md) |
| Contribute | [Setup and test commands](CONTRIBUTING.md) · [Agent instructions](AGENTS.md) · [Next steps](NEXT_STEPS.md) |

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [Classic documentation](docs/classic.md)
