# Scope transfer protocol · 30 December 2026

**Question.** When the sentence an agent quotes survives, can the reviewer still find the clause that limits it? Measure the action and the destination separately. Retaining a valid quote is insufficient if the answer is now unsafe to reuse.

## Before opening the results

* Freeze the scenario files with Git before implementing a new rule. They are intentionally small, hand-authored fictional contrast sets, not production samples or independent human annotations. Never claim a blind test. Paired controls share a scenario and must stay in the same split.
* Use the prior industrial (100 actions), policy (38 + 16 + 8) and four stress examples as exposed development data. Use the first group below for debugging. Reserve the second group for a first transfer measurement after committing the candidate. Keep the first snapshot and publish any subsequent retest under a separate name. No tuning on transfer for the first pass.
* Each group describes one controlled instruction and multiple independent possible revisions. The instruction is the claim. An optional header belongs to both snapshots. The reference initially points to the exact instruction. Each variant specifies the new source, the required intervention, and the 1-based destination of the decisive line when one exists. A disappearing clause has no target in B. Inputs are extracted Unicode text. Names, document IDs, effective intervals and review dates are explicit. The matched cases include changed precedence, operational constraints, effective dates, appendices, editorial edits and unrelated restrictions. Human review may overturn any label.
* Compare exact whole-line relocation, the original context-review/3 audit and an updated local audit. All paths receive identical input. The first is a text baseline and uses no semantic evidence. The two audit paths must visit every active pair before considering context. Never let a candidate, warning, heading or linked source assert support. Report only quote-checked, revision-bound locations. Do not spend provider quota.
* Scores by split and method: review precision/recall/F1 with counts, correct three-way action, false keep, missed citation repairs, decisive location recall, completeness and wrong quote/offset/version count. Contain false alarms by testing the closest negative control for every risk. Review means a change may affect reuse. Move means repair the reference to the unique unchanged sentence. Keep means there is no effect on that instruction under the scenario assumptions. All outputs require a person.
* Count a location only when the change is flagged and the target fragment occurs in the relevant evidence/context or the unique move. Returning the unchanged main sentence alone is a failure whenever a different line is decisive. Require exact fragment ID, line, version and character range against the input separately. This does not test PDF geometry. Report wall time separately from the deterministic results.
* Engineering stop conditions for the current candidate: any missed mandatory review, silently broken citation, incorrect location, incomplete evaluation or automatic approval. A clean engineering run would not justify safety, compliance or commercial claims. The next valid field study requires licensed documents, independent dual review and correction logs.

## Observations

Protocol 590356a preceded candidate 82037d0. Measurement a9d4222 preceded [first transfer](results-transfer.json) at 5e8a45b. The first transfer had **one critical miss**, a detached exclusion in a marked footnote (waste/exception). The fifth rule was written after seeing this miss. Its [retest](results-v5-transfer.json) on the same inputs is a regression check only.

| Split and method | Action correct | Review detected | False alarms | Decisive locations |
|---|---:|---:|---:|---:|
| Development · exact | 22/37 | 5/19 | 1 | 2/20 |
| Development · rule 3 | 20/37 | 4/19 | 2 | 4/20 |
| Development · rules 4 and 5 | 31/37 | 19/19 | 6 | 20/20 |
| Transfer · exact | 17/38 | 2/22 | 1 | 2/24 |
| Transfer · rule 3 | 17/38 | 3/22 | 2 | 5/24 |
| Transfer · rule 4 | 29/38 | 21/22 | 8 | 23/24 |
| Exposed transfer · rule 5 | 30/38 | 22/22 | 8 | 24/24 |

A standalone review can be wrong in either direction. On the first transfer, rule 4 had 21 true flags among 29. Rule 5 flags unrelated statements about books, a vending machine, travel, cleaning, payroll software, lockers, refunds and appointments. These are eight of fourteen keep controls. No customer savings can be inferred. Trials need to count time spent dismissing alerts. In the 100-action [industrial suite](../industrial/README.md) exact matching still wins on overall actions. The scope suite deliberately selects cases where a literal sentence survives. Pooling them would hide the difference in difficulty.

Rule 5 checked all 240 active pairs across both scope splits. The 202 displayed evidence and context excerpts passed document ID, version, location and slice checks. A matched destination is a navigation check, not an entailment result. The exact comparator has no semantic output. Time measurements printed by the runner include audit construction and validation, exclude file conversion and do not simulate hosted inference.

## Repeat

```sh
npm run test:scope
node acceptance/scope/run.mjs --transfer --strict  # first transfer, exits 1
node acceptance/scope/run.mjs --transfer --retest --strict
node acceptance/industrial/run.mjs --legacy --strict  # rule 3, exits 1
node acceptance/policy/run.mjs --legacy --strict      # rule 3, exits 1
```

The runner validates fixture hashes, forces offline operation and compares all rows with their recorded snapshot. The first transfer is the default for this protocol. Add --retest for the current rule. Use --record only when deliberately archiving a new measurement. Never overwrite the first transfer to hide regressions.
