# Fictional industrial change-impact benchmark v1

20 source-disjoint fictional procedure groups, 100 prior statements, 51 mandatory reviews, 44 keep actions and 5 citation repairs. Groups are fixed before the first run; the first 15 (75 statements) are development and the last five (25) are transfer probes. **Author-generated, not independently annotated or blind.** The fixture tests changed numbers, actors, authorization, deadlines, equivalence, restrictions in annexes, table-like text, moved references, expired and future documents, and simulated incomplete PDF extraction. No real process instruction or company document is contained here. Real industrial data and blinded reviewer labels are still required.

## Reproduce

Run `node acceptance/industrial/run.mjs` (Node 24; no external dependencies and zero provider calls). It compares exact deterministic results to `results.json`, including fixture SHA-256, per-case actions, citation validity and both candidate rankings. Run with `--write` only when intentionally replacing an explicitly reviewed baseline. `--strict` currently exits nonzero; do not disable it. `tests/industrial-guard.test.mjs` exercises the separate experimental collection-scope guard.

## Results

| Method | Correct actions / 100 | Missed mandatory / 51 | False alarms / 44 | Repairs missed / 5 |
|---|---:|---:|---:|---:|
| Exact-literal comparator | 94 | 4 | 2 | 0 |
| TraceDocs native (unchanged engine) | 93 | 3 | 4 | 0 |
| Experimental conservative collection-scope guard | 86 | 0 | 14 | 0 |

The native engine caught an additional mandatory review compared with literal matching but made more false alarms. The scope guard routes the three remaining cross-document misses to manual scope review, at the explicit cost of ten extra false alarms. It is not a semantic adjudicator and does not prove a contradiction. It is a post-audit conservative triage policy, not a shipping engine change. Users must review every item; no automatic approvals. On the 25 transfer probes native and guard each scored 23/25, with zero observed mandatory misses; literal matched 25/25. Guard was designed after observing development misses; none of these numbers is independent evidence of generalized reliability.

All 20 replay IDs matched; 172 reported exact evidence/context ranges were checked against the active original text, and five unique citation moves were verified. There were 194 manually designated evidence targets across both versions; the native displayed output located 162, including 62/94 current targets. Exact location verification is not semantic correctness. This test uses textual rows and simulated missing-page warnings, not a full OCR or table-extraction benchmark.

Candidate retrieval, **not verification**, matches budgets exactly (all active fragments ranked, zero-score tails retained). Earlier sources are exact-string anchors (100/100 at 1 for both, not discriminative). For current sources: 90/94 at cap 1, 93/94 at cap 3 and cap 5 for both lexical BM25 and Olfi word/character rank; current budgets 95, 285 and 475 passages respectively. One indirect target remains unread even at 5. No difference in this tiny suite. Dense embeddings, a real judge, full-document LLM and matched real token budgets are **unmeasured**; no claim of beating RAG or LLM.

## Annotation schema / next dataset

Fixture groups define an immutable group ID, language, split, two dated source collections with stable document IDs and exact source text, prior statements and citation references. Gold entries describe action, mandatory or normal severity, rationale, and zero or more exact passages (`documentId`, `quote`) per version. The runner validates that each gold passage belongs to an active source. Expired and incompletely extracted documents have no asserted current evidence target. Extend the next version with separately reviewed requirement structure (actor, obligation, scope, threshold/unit, exceptions, affected document links, page/offset), independent reviewers, reviewer disagreement and severity reasons. Freeze source groups before evaluation; do not reuse these templates as an ostensibly blind holdout. Compare standard hybrid RAG (BM25+dense+judge), full-context LLM and exhaustive TraceDocs only on permissioned data and owner-approved budget, separately measure retrieval, adjudication, abstention, source position and manual action. Review false-support rate, scope coverage, latency/cost, reviewer minutes and independent annotated critical misses. Keep release gate red until independently validated.
