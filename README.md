# TraceDocs Next

**When a procedure changes, which instructions and agent answers need another review?**

TraceDocs links statements to source passages and records which decisions depend on them. A sentence may still match the manual while an earlier decision has gone stale. Follow the dependency back to the revision that triggered the review.

**[Download the offline app](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portable.zip)** · [Checksums](demo/SHA256SUMS) · [Register guide](docs/register.md) · [Developer quickstart](docs/quickstart.md) · [Draft PR #1](https://github.com/Milothik/TraceDocs/pull/1)

> **0.8.0-dev · Development build.** GitHub normally opens `main`. [Bookmark this branch](https://github.com/Milothik/TraceDocs/tree/codex/tracedocs-next) or select **Code → main → codex/tracedocs-next**. This branch and its offline download include the dependency register. The [public site](https://noirway.nite.black/TraceDocs/) is deployed separately.

![A changed sampling instruction affects four linked reviews. The warehouse instruction keeps its review.](media/register-en.png)

## Try it in one minute

Extract the [ZIP](demo/README.md) into one folder and open **TraceDocs.html** in desktop Chrome or Chromium. Choose **ES** for Spanish. Both examples use fictional data and run locally without an account or API key.

1. Choose **Trace dependencies** and select **BOT-02**. Its sentence still has textual support. Its earlier review relied on another decision.
2. Select **Trace to SPEC-17**. The sampling requirement changed from **12 to 20 parts per batch**. Open the source references to inspect both lines.
3. Switch from event **3** to event **2** to see the earlier decisions. Return to event **3**. The warehouse instruction **LOG-03** is independent and still reviewed. No item receives automatic approval.

[See the answer and its dependency path](media/register-answer-en.png) · [Run the same example with an MCP client](examples/register-agent.mjs)

## Compare a procedure and keep its history

Choose **Review a procedure**. Open both page 2 references for the first checklist item and inspect the [earlier PDF](media/sop-en-before.png) and [current PDF](media/sop-en-after.png). Check the missing retention period and the exception for trial batches. **Compare decisions** lets reviewers inspect disagreements without merging their notes.

Choose **Track these statements** on a dated comparison to start a new register. This replaces any register open in the tab after confirmation. The original comparison stays available through Back. Statements and sources transfer without earlier decisions or notes. Add dependencies explicitly. **Save a copy** downloads an unencrypted history including earlier source text. Keep it private. See the [procedure guide](docs/industrial-review.md) and [data handling](SECURITY.md).

![Checklist CL-04 with SOP-17 revisions A and B side by side](media/sop-en.png)

**What can go wrong?** Rule 5 flagged all 38 mandatory reviews in [100 fictional industrial actions](acceptance/industrial/README.md) and raised four false alarms. Exact line matching scored 98/100 overall against 96/100 for the rules. On the [separate scope transfer](acceptance/scope/README.md), rule 4 missed a footnote. Rule 5 caught it after the case was known, with eight false alarms. Inspect every edit and the original source. [Pilot protocol](docs/industrial-pilot.md)

## Review a service policy

Select **Try a policy example** in the kit or [open the earlier public demo](https://noirway.nite.black/TraceDocs/#demo). [Spanish demo](https://noirway.nite.black/TraceDocs/?lang=es#demo) · [Policy workflow](docs/policy-review.md) · [SiteGround build](docs/siteground.md)

1. **01 · Conflict** shows the earlier promise of 90 days beside the new 30-day rule. Select a passage to see its source.
2. **02 · Check context** shows a valid quotation about refunds. The next sentence excludes annual subscriptions. A reviewer decides whether it matters.
3. **03 · Citation moved** shows why `[policy:6]` now points to a heading and proposes `[policy:7]`. It never rewrites an answer for you.
4. **Policy edits** reveals changes the rules may have missed. **Export** saves a report, a workspace or a queue of decisions without excerpts or notes.

![Two versions of a retention policy beside the answer under review](media/policy-review.png)

Choose **Use my documents** to check your own material. Paste text or use TXT, Markdown, DOCX body text or a PDF with selectable text. Enter one claim per line. Local rules can miss indirect conditions and raise false alarms. Check the original before reusing an answer.

## Check a single answer across sources

Open **TraceDocs-Next.html** from the same download, or choose **Evidence Studio**. Its [five-claim example](examples/audit-en.json) covers a different task. It shows which statements have support, how sources are related and which citations actually support the answer.

![Evidence Studio compares the 90-day claim with 30 days highlighted on line 7 of the policy.](media/studio-en.png)

| Select | What to check |
| --- | --- |
| **01 · Contradiction** | The answer says 90 days. The policy says **30 days** on line 7. |
| **02 · Shared source** | Open **Graph**. Two documents support the claim. The guide derives from the policy, so both belong to one known source family. |
| **03 · Missing condition** | The answer leaves out the exception for a legal hold. |
| **04 · Insufficient evidence** | Choose **Find related passages → Olfi**. You can inspect suggestions without changing the verdict. |
| **05 · Wrong citation** | The policy supports a 24-hour limit. The cited passage in the guide does not. Choose **Export → Selected claim** to save a JSON receipt. |

Choose **New audit** to try your own documents and paste an answer. Full reports include the source texts. Keep those downloads private. PDFs need a readable text layer. Scans, complex tables and paraphrases need human review.

[Download instructions and checksums](demo/README.md) · [Evidence graph](media/graph.png) · [Olfi review](media/olfi-review.png) · [Mobile reader](media/studio-mobile-reader.png) · [Language support](docs/localization.md)

## Models and plans

The [public preview](https://noirway.nite.black/TraceDocs/#providers) explores optional evaluators and plans. The local review is usable today. Hosted trials, customer API keys, paid credits and account sign-in are proposals. There is no checkout or automatic use of a hosted provider on this page.

The **branch build** shows the actual work behind its example. Six statements against two ten-fragment versions yield 120 pairs. The browser evaluates 78 and reuses 42. The [timing experiment](benchmark/policy-scaling.md) measures when reuse costs more time than it saves. The separate simulator illustrates hypothetical monthly units. Its controls never change a review.

![Measured work in one fictional review, followed by the proposed access options](media/models-en.png)

### A reproducible pilot experiment

Run `npm run pilot:demo` after `npm ci` on Node 24. A synthetic identity delegates access to an MCP client, approves one bounded example, inspects a quotation and attempts a second use. The [isolated pilot](experiments/pilot/README.md) simulates all credentials, model responses and usage. Its concurrency and restart checks run with `npm run test:pilot`. The [other evaluator fixtures](experiments/providers/README.md) test quotation handling. No Google account, payment or model API is used.

## What changed in Next

| Capability | Where to inspect it |
| --- | --- |
| Pin an evaluator, preview the recipient and call ceiling, and match the run receipt to the plan. | [Protocol and limitations](docs/evaluator-profiles.md) · [Local SDK example](examples/agent.mjs) |
| Connect an MCP client and independently check each suggested source before handing off a queue. | [Bilingual agent](examples/policy-agent.mjs) · [Run the example](docs/policy-review.md#run-the-mcp-example) |
| Reproduce the static site without replacing Classic or its server endpoints. | [SiteGround build and rollback](docs/siteground.md) · [Published preview audit](docs/releases/2026-12-29-web.md) |
| Compare dated policy versions, inspect moved citations and replay a decision queue. | [Website](public_src/web) · [Policy review](docs/policy-review.md) · [38 paired examples](acceptance/policy/README.md) |
| Check a whole answer, review each citation and compare documents in English or Spanish. | [Studio](public_src/studio) · [Developer quickstart](docs/quickstart.md) |
| Track source versions, dates, shared provenance, exact quotes and the scope of each judgment. | [Evidence engine](public_src/next) · [Decision rules](docs/architecture.md) |
| Replay an audit, check an individual claim against the original text or export Web Annotations. | [CLI](docs/cli.md) · [JSON Schemas](schemas/README.md) |
| Retrieve just the evidence an agent needs through eight MCP tools, stream progress over HTTP and delete a retained report. | [MCP client](examples/agent.mjs) · [HTTP client](examples/http.mjs) · [WebMCP](docs/mcp.md) |
| Reproduce Olfi’s 24 bilingual acceptance cases and compare candidate passages at a fixed reading budget. | [Acceptance checks](acceptance/README.md) · [Ranking experiment](experiments/olfi/README.md) |
| Compare versions and detect changes in retrieval, abstention and citation quality. | [Baseline](docs/baseline.md) · [Published tables](benchmark/results/v1/README.md) · [MeaningCI](docs/meaningci.md) |

[Compare with main](https://github.com/Milothik/TraceDocs/compare/main...codex/tracedocs-next) · [Compare with 0.7.0 RC1](https://github.com/Milothik/TraceDocs/compare/codex/tracedocs-0.7.0-rc1...codex/tracedocs-next) · [Branch history](https://github.com/Milothik/TraceDocs/commits/codex/tracedocs-next/) · [Changelog](CHANGELOG.md)

## What the measurements show

On Olfi’s 38 bilingual development examples, the new policy workflow matched **34 of 38** expected actions. It flagged all 26 changes requiring review and located all four moved citations. It also raised four unnecessary alerts. On eight further contrast cases rule 3 missed two of four required reviews. Rule 5 flagged all four and raised one false alarm. [See the failures and repeat the tests](acceptance/policy/README.md).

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

Open [the new homepage](http://127.0.0.1:3000/TraceDocs/), [the policy demo](http://127.0.0.1:3000/TraceDocs/#demo), [Studio](http://127.0.0.1:3000/TraceDocs/studio/), [Studio in Spanish](http://127.0.0.1:3000/TraceDocs/studio/?lang=es) or the [classic interface](http://127.0.0.1:3000/TraceDocs/classic.html). In another terminal, run the following from the repository root.

```sh
mkdir -p data
node scripts/tracedocs.mjs impact < examples/policy-change-en.json > data/review.json
node scripts/tracedocs.mjs impact-check --sources examples/policy-change-en.json < data/review.json
node scripts/tracedocs.mjs audit < examples/audit-en.json > data/report.json
node scripts/tracedocs.mjs replay < data/report.json
node scripts/tracedocs.mjs receipt c1 < data/report.json > data/c1.json
node scripts/tracedocs.mjs check --sources examples/audit-en.json < data/c1.json
node examples/agent.mjs
node examples/register-agent.mjs en
```

Expect `MATCH` from replay, two source texts and one quote range checked, and `CONTRADICTED` for the first claim. The receipt is unsigned. Checking the text and offsets cannot certify authorship or establish whether a document is true.

## Documentation

| Goal | Start here |
| --- | --- |
| Host just the website | [Static SiteGround package](docs/siteground.md) · [Deployment and rollback](docs/recovery.md) |
| Integrate an agent | [API](docs/api.md) · [MCP and WebMCP](docs/mcp.md) · [Agent guide](docs/agents.md) · [Examples](examples) |
| Run a private installation | [Deployment](docs/deployment.md) · [Data flows and security](SECURITY.md) · [Recovery](docs/recovery.md) |
| Review the work | [Project state](PROJECT_STATE.md) · [Research log](RESEARCH_LOG.md) · [Decisions](DECISIONS.md) · [Roadmap](ROADMAP.md) |
| Contribute | [Setup and test commands](CONTRIBUTING.md) · [Agent instructions](AGENTS.md) · [Next steps](NEXT_STEPS.md) |

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [Classic documentation](docs/classic.md)
