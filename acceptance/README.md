# Bilingual acceptance checks

The Olfi handoff dated 28 December 2026 supplied the four files under olfi/. The PDF patch was reproduced in a separate RC1 worktree. Its fixture generator, first-line and recovery tests, CSP checks and loader cleanup are integrated into Next. The distributed PDF.js legacy files match the verified npm 6.5.438 tarball byte-for-byte. The modern build passed Chromium but failed two extraction tests in Node 24 because Uint8Array.toHex was unavailable.

Run `npm run acceptance` for the local rules and `node --test tests/acceptance.test.mjs` to check the fixtures, coverage and selector contracts. To retain each complete audit, create an output directory outside this checkout and pass it to `node acceptance/run.mjs DIRECTORY`. The generator can recreate the corpus via `python3 acceptance/olfi/build_acceptance.py`.

## Fixed development set

These 24 synthetic fixtures describe 12 phenomena in two languages. Each is a single submitted assertion. They test a different surface from automatic answer segmentation. Only source text, identifiers, names, declared provenance, claim and as-of date reach the audit. No notes, expected status, citation roles or reference spans are used for inference. Every reference is checked against SHA-256, occurrence, Unicode code points and UTF-16. The runner compares exact document and half-open UTF-16 span, independent of edge type. A correct status alone cannot earn a matching span.

The first complete offline run with local-rules 1.1 matched 10/24 claim states and 8/30 expected spans, with 8 spans returned. There were 46 local pair judgments, zero remote calls and zero false supports in this small sample. The 24 trials with a zero-call budget all returned incomplete. Repeated occurrences, qualifiers, multi-hop joins, implied dates, embedded instructions, the two-field Unicode record and compound partial support remain hard. Missing evidence is a real failure even when abstaining is safe.

Ten cases supply a problematic citation. WRONG_OCCURRENCE, WRONG_SUBJECT and WRONG_SOURCE are mapped to UNSUPPORTED. PARTIAL_CITATION and STALE_CITATION require PARTIAL and STALE respectively. The coarse check matched 6/10. All ten source ranges existed. None of these ten is a positive control for a valid citation. The score does not establish discrimination or diagnosis of a particular error. The runner never infers validity intervals from labels, dates mentioned only in prose are not structured metadata. See results-local-v1.json for the full ledger.
