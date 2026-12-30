# TraceDocs Next wire contracts

[Local register](../docs/register.md) · [File](register.schema.json) · [Event](register-event.schema.json) · [Separate stdio tools](register-tools.json). Always replay against the pinned head. A valid JSON shape alone does not establish a valid history.

These JSON Schemas target draft 2020-12. Generate them with `npm run schemas` and check for drift with `npm run schemas -- --check`. The generator reads [the portable artifact shapes](../server/artifacts.mjs) and [the Node service contracts](../server/contracts.mjs). No remote schema resolver is required.

| File | Payload | Information exposed |
| --- | --- | --- |
| [impact.schema.json](impact.schema.json) | Reproducible browser or CLI change report | Claims, excerpts, context alerts, review ID, source hashes and citation suggestions |
| [review-queue.schema.json](review-queue.schema.json) | Decision queue | Review ID, row IDs, categories, decisions and checksum. Excludes claims, document text, names and notes. |
| [audit.schema.json](audit.schema.json) | One complete export from the local engine, Studio or HTTP | Source texts, answer, trace, score vectors, geometry, decisions and graph |
| [receipt.schema.json](receipt.schema.json) | One claim and its references | Quoted passages including counterevidence, source IDs, headings, lineage, hashes, scores and dates |
| [annotations.schema.json](annotations.schema.json) | Array of TraceDocs Web Annotation projections | Claim text and evidence quotes, optional surrounding text, text selectors, hashes and provenance |
| [export-request.schema.json](export-request.schema.json) | HTTP-only export request | Private handle, optional format and claim ID for a receipt |
| [tools.json](tools.json) | Dictionary keyed by tool name | Each entry has a description and two independent schemas |

For tools, compile each `inputSchema` and `outputSchema` independently. Local references resolve within that schema. The offline catalog expands the ten possible page types of `read_audit` and adds cross-field constraints. MCP discovery uses a smaller generic envelope for these pages. The service validates the actual variant before returning it.

A schema checks the shape of an artifact. Also call `verifyReceipt` with independent text or `replayAudit` for the additional checks described in [the CLI guide](../docs/cli.md). An unsigned checksum supplies no proof of authorship. JSON Schema and JS string lengths use different units for supplementary characters. Runtime limits use UTF-16 code units. The engine additionally enforces total sizes, ordering, unique identifiers, real calendar dates, source bounds, and provider budgets. Use the same Node major for exact regeneration.

To validate an export on disk, run this from the repository root with dependencies installed.

```sh
node scripts/tracedocs.mjs audit < examples/audit-en.json > /tmp/td-example.json
node --input-type=module <<'JS'
import Ajv2020 from 'ajv/dist/2020.js'
import { readFileSync } from 'node:fs'
const read = p => JSON.parse(readFileSync(p, 'utf8'))
const validate = new Ajv2020({strict:false,validateFormats:false}).compile(read('schemas/audit.schema.json'))
if (!validate(read('/tmp/td-example.json'))) process.exitCode = 1
JS
```

The example checks structure locally. The schema contains date patterns. Production clients can also enable strict format validation with an appropriate validator. The CLI applies the runtime Zod shapes to imported reports and receipts before continuing. Reject undeclared fields and unknown versions when passing private material to another party.
