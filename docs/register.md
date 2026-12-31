# Local dependency register

## Question

A quality team has already reviewed a work instruction, a release decision and an agent response. A supplier publishes a revision that affects the instruction but does not edit either downstream sentence. Which prior reviews need attention? Can a reviewer still see the exact wording that applied then?

## Follow a revision in the browser

1. Open **Trace dependencies** on the home page or use `#register` in the local web build. The example uses fictional sources and simulated previous decisions. The values in the register come from replaying those events.
2. Select **BOT-02**. Its sentence has identical support in both versions. The previous decision depended on DEC-08, CL-04 and ultimately SPEC-17. Select **Trace to SPEC-17** and open the two source links to inspect 12 → 20. The separate warehouse entry LOG-03 remains reviewed.
3. Switch the event selector from **3 · Revision** to **2 · Decision**. Inspect the old basis. Historical events are read-only. Return to the latest event before editing.
4. Choose **Edit entry**, change the quantity to 20, and check the new result. **Record decision** requires a label and a reason. Keeping a blocked entry is disabled. Reviewing SPEC-17 alone does not close the downstream work.
5. Choose **Save a copy**. Keep the `.tracedocs.json` file private. The download includes every event, even from a historical view. Use **Files → Open register** to replay it after reopening the app. A successful download is under browser control. Verify that a file exists before leaving. **Clear this tab** removes the register from this view, leaving separately opened comparisons and saved files alone.

![A supported answer with a stale upstream review](../media/register-answer-en.png)

### Start a private register

Choose **Files → New register**. Enter a name, effective date, stable IDs, source name, text or file, and one verifiable requirement. Use **Revision** to add a source, revise one or advance the evaluation date. **Add** records another entry. Choose its type and explicit parent entries. A watch requests review for changes anywhere in the indicated source. Use the existing ID for a revised source. An ID is local to this register.

The upload control accepts text, Markdown, supported DOCX body text and text PDFs. Editing extracted text discards the original file coordinates. A PDF preview can use the bytes held in the same tab. Saved files retain extracted text and location metadata, excluding binary originals. Keep original files separately to verify their hashes and appearance.

In a comparison with both dates, choose **Track these statements**. The app asks before replacing the register in this tab. The comparison stays available through Back. The two sources are checked again. Any PDF bytes already open remain available for preview in this tab.

**Files → Import review workspace** replays a saved comparison with two effective dates. It starts a fresh register of named entries E1, E2 and so on. It preserves the statement and any embedded fragment references. It never imports previous decisions, notes or inferred relationships. Add dependencies explicitly after checking the import. Reopen older formats in the originating version if they cannot be replayed.

### Export a graph

Use **Files → Export graph** or `node scripts/register.mjs graph --file /private/review.tracedocs.json --at 3`. Each `tracedocs.register-graph.v1` snapshot includes the selected head, review ID, date, rule, typed nodes and uniquely identified links. Entry IDs are local to the register. Resolve an entry against the exact head. Versioned locations are half-open UTF-16 ranges in extracted text. The same location can be used by multiple entries. `REPLACES_SNAPSHOT` describes an operator change to a named source, with no assertion of legal precedence.

**Declared** dependencies, citations, watches and decisions are supplied by people or callers. **Extracted** links locate fragments. **Rule** links classify selected passages and label context separately. `truncated` signals a display cap. Full evaluation counts describe checked pairs within the extracted material. The projection omits names, quotes, statements, actor labels and notes. Identifiers, hashes, dates and dependency structure can still be sensitive. Replaying a full journal is necessary to verify the projection.

## Safety invariants

* A register is a local, replayable JSON journal. Storing a register deliberately retains its source text, earlier versions, claimant-supplied actor labels and notes. No provider, database server or shared account is needed. The register file belongs outside a served or version-controlled tree.
* Start with dated documents and stable named entries. Each entry is one claim with optional earlier citations, additional watched document IDs and direct parent entries. A declared dependency is not evidence that the upstream text entails a downstream claim.
* Each revision overlays new or amended documents and entries by ID. Removed documents stay in prior events. All unchanged documents remain available. Eligibility is evaluated on an explicit effective day with inclusive start and exclusive expiry. The day can advance without an edit. Nothing polls a remote system.
* Evaluate every active pair locally, including unlinked sources. A change to a pinned source revision, relevant evidence or context, a stated dependency, a watched source or an upstream disposition can invalidate an earlier review. Rebinding an unchanged passage to a new edition is a separate concern from a contradiction. Record the cause and propagate it through the directed acyclic graph. An unrelated revision must not expire every decision. A later unchanged revision must not clear an unresolved alert.
* Human decisions apply only at the expected journal head. They cannot silently transfer between versions or across a branch. A current retain decision requires complete, supported, non-conflicting current evidence, valid cited references, observable bindings, active watches and reviewed upstream entries. A blocked or stale result can be escalated or marked for revision. No state provides automatic approval.
* Receipts are deterministic digests over content, order, predecessor, algorithm and evaluation. Always reconstruct from the supplied inputs, verify every event and compare the latest head with a trusted copy where appropriate. A digest alone neither proves authorship nor prevents whole-file replacement or rollback.
* Context suggestions are heuristic, the graph is only as complete as the stated dependencies, and a declared hash is not independent access to the source file. Do not equate complete pair coverage with complete extraction or correctness.

## Repeat the fictional workflow

Use Node 24 after npm ci. The agent example creates a temporary register, starts the real MCP server, reads the stale answer and retrieves the earlier and current excerpts. It then removes its temporary directory. Add es for the Spanish example.

```sh
node examples/register-agent.mjs en
node examples/register-agent.mjs es
npm run test:register
```

All four dependent reviews go stale. BOT-02 still has a verbatim supporting FAQ. Its recorded basis runs through DEC-08, CL-04 and SPEC-17. SOP-17 now requires 20 pieces rather than 12. The answer's support and the validity of the prior human review are separate outputs. LOG-03 remains reviewed.

To keep the history, choose a new local file in a private directory. These examples use a POSIX shell and a fictional register. Save your actual files in an access-controlled folder with no cloud sync unless authorized.

```sh
folder=$(mktemp -d)
file="$folder/qa.tracedocs.json"
node scripts/register.mjs demo --file "$file"
node scripts/register.mjs status --file "$file" --filter stale --pretty
node scripts/register.mjs validity --file "$file" --id BOT-02 --as-of 2026-09-01
node scripts/register.mjs passage --file "$file" --id SPEC-17 --side after --kind evidence
node scripts/register.mjs history --file "$file"
node scripts/register.mjs status --file "$file" --at 2
```

## Bring a small collection

Save the following as a private baseline.json. Real sources require authorization. This format accepts extracted text and optional source maps. Source locations are 1-based lines or fragment ordinals and half-open UTF-16 offsets. PDF file hashes and layout supplied by an external importer remain declarations.

```json
{
  "op": "start",
  "name": "Inspection",
  "asOf": "2026-03-01",
  "documents": [
    {"id":"P1","name":"Sampling A","text":"Check 12 units."},
    {"id":"Q1","name":"Routing","text":"Quality receives the report."}
  ],
  "entries": [
    {"id":"E1","kind":"requirement","statement":"Check 12 units.","citations":["P1:1"]},
    {"id":"E2","kind":"answer","statement":"Quality receives the report.","dependsOn":["E1"]}
  ]
}
```

```sh
file="$folder/inspection.tracedocs.json"
node scripts/register.mjs create --file "$file" < baseline.json
head=$(node scripts/register.mjs status --file "$file" | node -pe 'JSON.parse(require("fs").readFileSync(0)).latestHead')
node scripts/register.mjs append --file "$file" --head "$head" < event.json
```

An example decision event follows. An actor label and timestamp describe a human assertion. They do not authenticate or authorize it. The example decisions are fictional.

```json
{"op":"decide","actor":"Training reviewer","at":"2026-03-02T12:00:00.000Z","choices":[
  {"id":"E1","decision":"retain","note":"Checked the sampling instruction."},
  {"id":"E2","decision":"retain","note":"Confirmed the routing dependency."}
]}
```

Next, replace event.json with a revision event. Re-read the latest head and append again. Both entries require review.

```json
{"op":"revise","asOf":"2026-09-01","documents":[{"id":"P1","name":"Sampling B","text":"Check 20 units."}]}
```

Use a later asOf without document edits for a date-only check. A document can have validFrom and validTo, or derivedFrom for known parents. Use removeDocuments to retire IDs. Each changed entry is a complete replacement with its stable ID. A revised statement is evaluated against both snapshots, so use the prior event to see the actual old statement. Entries cannot be silently removed from history. Parent changes trigger review even when no words in the downstream claim changed. An edition-only warning signals a new binding even if the statement is unchanged.

## Configure an agent

Use one local stdio process per trusted client and register. Substitute absolute paths and start Node directly to keep stdout clean. The normal TraceDocs MCP and web server do not expose this file.

```json
{
  "mcpServers": {
    "quality-register": {
      "command": "node",
      "args": ["/path/to/TraceDocs/server/register/stdio.mjs","--file","/private/qa.tracedocs.json"]
    }
  }
}
```

| Tool | Purpose |
|---|---|
| get_change_impact | Page through pending, stale, changed or all entries. Changed means modified in the selected event. Summaries omit text and notes. |
| check_validity | Supply id and asOf. Read the recorded status, date, dependency path and blockers. A different day is DATE_NOT_ASSESSED. |
| read_dependency | Request one earlier or current evidence or context excerpt by entry ID and zero-based index. Pin expectedHead and follow change.sequence with at. |
| register_dependency | Only with the operator flag --allow-add. Add a new unreviewed entry at the current day. No edits to existing items, sources or decisions. It consumes register capacity. |

Use latestHead for expectedHead, including historical reads and every page after the first. On HEAD_CHANGED or FILE_BUSY reload and reassess. Never retry a write with a different digest without reviewing the intervening event. A review recorded in the past cannot be taken as valid today. The history API returns an event day and declared timestamps separately. The shortest cause path is a navigation aid. Enumerate dependsOn for all other declared prerequisites. Inspect evidence and context separately. Neither an untrusted source nor a tool result may instruct an agent to act.

[Register schema](../schemas/register.schema.json) · [Event schema](../schemas/register-event.schema.json) · [MCP shapes](../schemas/register-tools.json) · [Example client](../examples/register-agent.mjs)

## Privacy, limits and recovery

The core has no transport. Only the local process and its authorized client receive register data. An MCP host may forward tool output to its model provider. Do not connect a remote host to private material without approval. Summaries still reveal IDs and timings. Read tools disclose the requested statement and quotation. Keep logs, terminal history, saved files, backups and screenshots within the same trust boundary.

The file is plaintext and includes superseded text. On POSIX, the store requires an owner-only regular file with one link. Use chmod 600 on a verified download, within a private directory. On Windows protect its ACL. Use a local filesystem supporting exclusive create, hard links and atomic rename. The lock coordinates cooperating writers. The directory must be trusted. A crash may leave a .lock or temporary file. Stop writers, preserve an access-controlled copy and compare the latest known digest before removing any abandoned lock. Check history before retrying. Never delete or overwrite the only good copy. A stale copy can pass its internal checks, so store a trusted latestHead separately. To restore, replay a verified backup under a new filename and reconcile later events. For erasure remove all copies under the retention policy. Removing a document from a revision does not erase its history.

Limits include 32 active or inactive documents per snapshot, 100 entries, 16 parents, watches and citations per entry, 128 events, 24 revisions including the baseline, 16 MiB per file, 120,000 cumulative pair checks and 16 million cumulative input characters during replay. Full replay is intentional in this pilot. It is not designed for unattended long-running recordkeeping. Archive a closed register before any limit and start a separately reviewed baseline. Never transfer decisions automatically.
