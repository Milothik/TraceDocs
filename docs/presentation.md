# TraceDocs Next in ten questions

[Download the offline demo](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portable.zip) · [Project overview](../README.md) · [Results and limitations](../BENCHMARK_RESULTS.md)

Development build 0.8.0-dev · 31 December 2026

## Show why a supported answer needs a new review

Open **TraceDocs.html**, choose **Trace dependencies** and select BOT-02. Follow **Trace to SPEC-17**. Move back one event, then return to the revision. Four reviews require attention while the warehouse record stays current. These links were declared explicitly in the fictional exercise. [Inspect the scenario](register.md).

![The answer still has support but its review is stale](../media/register-answer-en.png)

## Start with the changed policy

Open **TraceDocs.html** in the [desktop package](../demo/README.md). Select **Try a policy example**, then answer **02**. The rule about refunds still appears verbatim and the citation is valid. Annual subscriptions are now excluded in the next sentence. The review desk separates this possible exception from the evidence that supports the original statement.

![Reviewing a separate exception](../media/policy-context.png)

Select **Policy edits** to find unlinked changes. Reviewers can send a text-free decision queue to an agent and keep both documents private. The earlier rule missed two indirect restrictions in eight contrast examples. Rule 5 found both on retest and flagged one unrelated change. [Read the evidence and limits](policy-review.md).

The ten questions below use the separate Evidence Studio example. Open **TraceDocs-Next.html** to follow along.

## 1. Where does the source say that?

An agent says the service keeps audit logs for **90 days**. The policy says **30 days**. Select claim 01 to inspect the sentence on line 7, the document version and the method that found the disagreement.

![Claim 01 and the highlighted sentence in the retention policy](../media/studio-en.png)

The browser calculates these results from a [synthetic English example](../examples/audit-en.json) when Studio opens.

## 2. Can a correct claim have the wrong citation?

Yes. In claim 05 the download link expires after 24 hours. The supplied citation `guide:4` tells the reader to choose a date range. The 24-hour limit appears in `policy:8`. The claim is `SUPPORTED` and the citation is `UNSUPPORTED`.

A reviewer can keep the claim and replace its reference. Claim 03 calls for a different correction. The answer omits the condition that backups are deleted after 60 days **if no legal hold applies**.

## 3. Do two documents give two independent confirmations?

The guide and policy both say that exports are encrypted at rest. The guide declares the policy as its source. In the graph, both passages support claim 02. In the provenance analysis they belong to one known family. Remove that family’s evidence and the decision changes to `INSUFFICIENT_EVIDENCE`. Unknown dependencies can remain.

![Claim 02 connected to the same sentence in the policy and the export guide](../media/graph.png)

[How TraceDocs groups sources and versions](architecture.md#source-identity-and-coordinates)

## 4. What can another reviewer check?

The receipt for claim 01 records `policy:4`, line 7, and the half-open UTF-16 range `[138, 179)` in the extracted English policy. In JavaScript, `text.slice(138, 179)` returns the complete sentence including the period.

> The service keeps audit logs for 30 days.

With independent copies of both texts, a reviewer can check their SHA-256 digests and the quote at that location. The [Spanish example](localization.md) has different text and offsets. A receipt is unsigned. Authorship and meaning need independent review.

[Verify offline](cli.md) · [Receipt schema](../schemas/receipt.schema.json)

## 5. How does an agent use it?

The [MCP example](../examples/agent.mjs) estimates 100 pairs, verifies five claims, requests just one evidence item and fetches the original fragment. It checks the source version and quote before deleting the temporary report. Retention requires an explicit request and lasts up to 15 minutes. A client may keep its own copies.

[Eight MCP tools](mcp.md) · [HTTP client with progress](../examples/http.mjs) · [Agent guide](agents.md)

## 6. What do fewer evaluations cost?

Each method received the same documents for the 240 synthetic test cases. The calls below count local evaluations. They carry no Jev billing information.

| Mode | Local calls | Evidence recovered | Correct decisions | Incomplete decisions |
| --- | ---: | ---: | ---: | ---: |
| Audit | 4,860 | 154 / 260 | 154 / 240 | 0 |
| Balanced | 2,268 | 152 / 260 | 103 / 240 | 60 |
| Fast | 2,160 | 143 / 260 | 103 / 240 | 60 |

Both preview modes left pairs without a full evaluation. Even when a relevant sentence was present, missing coverage could prevent a final decision. [Synthetic test data](../benchmark/results/v1/test.json)

## 7. Did the method transfer to scientific abstracts?

The 300 SciFact development claims included 366 annotated sentences in the supplied abstracts. The local rules evaluated all 3,106 pairs and recovered **none** of those sentences. A correct abstention can count toward decision accuracy even when the evaluator recovers no evidence.

| Evaluator | Reference sentences recovered | Correct decisions |
| --- | ---: | ---: |
| Local rules 1.1 | 0 / 366 | 112 / 300 |
| Direct natural language inference (NLI) | 42 / 366 | 132 / 300 |
| Guarded NLI | 18 / 366 | 124 / 300 |

Each model variant had two truncated pairs. The analysis treats those judgments as incomplete. The experiment only used abstracts already associated with the claims. [SciFact data](../benchmark/results/v1/external.json) · [NLI experiment](../experiments/nli/README.md)

## 8. What did Olfi contribute?

The first handoff added [24 bilingual acceptance cases](../acceptance/README.md) and document import tests. The second supplied a way to rank passages using words, character sequences and neighboring text. Studio offers it after evaluation to help a reviewer choose what to read.

![Olfi suggests five passages for claim 04. Opening one leaves the claim and its evidence unchanged.](../media/olfi-review.png)

With the same number of suggestions for each claim, up to five, Olfi recovered **257 of 366** reference sentences and Next BM25 recovered **244**. The gain was 3.55 percentage points with a 95% interval of 0.71 to 6.34. At three passages the advantage was uncertain. Against Olfi’s own BM25 implementation, the interval at five also included zero. Whether suggestions help a person correct more answers remains open.

[Reproduce the candidate comparison](../experiments/olfi/README.md)

## 9. What information reaches Jev?

The offline demo uses local rules. A server operator can enable Jev, and a client can request it with a call budget. The server sends the claim and a passage or a group of excerpts to TypeSafe. Jev examines previews without a lexical prefilter. TraceDocs records the observations and coverage. The model scores have no calibration as probabilities of truth.

[Jev terms and limits](research/jev.md) · [Data flows](../SECURITY.md)

## 10. Is this ready for 1.0?

The current build lets a reviewer inspect quotes and replay local audits. The next evaluation needs fresh human-reviewed cases, real agent tasks, cross-document inferences and tables. The observed public installation also differs from the original Git revisions. The development branch remains separate from production.

[Roadmap](../ROADMAP.md) · [Recovery](recovery.md) · [Try the demo](../demo/README.md)
