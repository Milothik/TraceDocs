# Local dependency register

## Question

A quality team has already reviewed a work instruction, a release decision and an agent response. A supplier publishes a revision that affects the instruction but does not edit either downstream sentence. Which prior reviews need attention? Can a reviewer still see the exact wording that applied then?

## Safety invariants

* A register is a local, replayable JSON journal. Storing a register deliberately retains its source text, earlier versions, claimant-supplied actor labels and notes. No provider, database server or shared account is needed. The register file belongs outside a served or version-controlled tree.
* Start with dated documents and stable named entries. Each entry is one claim with optional earlier citations, additional watched document IDs and direct parent entries. A declared dependency is not evidence that the upstream text entails a downstream claim.
* Each revision overlays new or amended documents and entries by ID. Removed documents stay in prior events. All unchanged documents remain available. Eligibility is evaluated on an explicit effective day with inclusive start and exclusive expiry. The day can advance without an edit. Nothing polls a remote system.
* Evaluate every active pair locally, including unlinked sources. A change to a pinned source revision, relevant evidence or context, a stated dependency, a watched source or an upstream disposition can invalidate an earlier review. Rebinding an unchanged passage to a new edition is a separate concern from a contradiction. Record the cause and propagate it through the directed acyclic graph. An unrelated revision must not expire every decision. A later unchanged revision must not clear an unresolved alert.
* Human decisions apply only at the expected journal head. They cannot silently transfer between versions or across a branch. A current retain decision requires complete, supported, non-conflicting current evidence, valid cited references, observable bindings, active watches and reviewed upstream entries. A blocked or stale result can be escalated or marked for revision. No state provides automatic approval.
* Receipts are deterministic digests over content, order, predecessor, algorithm and evaluation. Always reconstruct from the supplied inputs, verify every event and compare the latest head with a trusted copy where appropriate. A digest alone neither proves authorship nor prevents whole-file replacement or rollback.
* Context suggestions are heuristic, the graph is only as complete as the stated dependencies, and a declared hash is not independent access to the source file. Do not equate complete pair coverage with complete extraction or correctness.
