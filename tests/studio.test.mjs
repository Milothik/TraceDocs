import test from 'node:test';
import assert from 'node:assert/strict';
import Ajv from 'ajv';
import { inspectCollection } from '../public_src/next/source.js';
import { workspace, exactSelection, segments, validRect } from '../public_src/studio/model.js';
import { agentAccess } from '../public_src/studio/agent.js';
import { citation, textReport } from '../public_src/studio/report.js';

async function fixture() {
  const input = {
    documents: [{ id: 's1', name: 'one.txt', text: 'Private note.\r\n  🐈\tLa hora es 4.' }],
    answer: 'La hora es 4.',
  };
  const collection = await inspectCollection(input.documents);
  const passage = collection.fragments[1];
  const evidence = {
    id: 'e1', documentId: 's1', fragmentId: passage.id, relation: 'SUPPORTS',
    quote: input.answer, start: passage.end - input.answer.length, end: passage.end,
  };
  const coverage = { evaluated: 2, total: 2, previewOnly: 0, skipped: 0, complete: true };
  const report = {
    ...collection, auditId: 'audit-123', createdAt: '2026-12-28T10:00:00Z',
    coverage, provider: { id: 'local', version: 'v1' },
    claims: [{ id: 'c1', text: input.answer, status: 'SUPPORTED', coverage,
      evidence: [evidence], citationChecks: [{ reference: 's1:2', status: 'VALID' }] }],
  };
  return workspace(input, report);
}

test('Studio applies highlight only to an exact slice within the active fragment', async () => {
  const view = await fixture();
  assert.equal(exactSelection(view).quote, view.input.answer);
  assert.match(citation(view), /s1:2/);
  const text = textReport(view.report, false);
  assert.match(text, /s1:2/);
  assert(!text.includes('Private note'));
  view.link.start--;
  assert.equal(exactSelection(view), undefined);
  view.goTo('unknown');
  assert.equal(exactSelection(view), undefined);
});

test('Studio keeps long text and line breaks reachable without splitting surrogate pairs', () => {
  const text = 'a'.repeat(4999) + '😀' + 'b'.repeat(13500) + '\n\r\n' + 'y\r\n'.repeat(501) + 'z';
  const pages = segments({ text });
  assert(pages.length > 3);
  assert.equal(pages.flatMap(p => p.lines).map(l => text.slice(l.start, l.next)).join(''), text);
  assert.equal(pages.at(-1).lines.at(-1).line, 504);
  assert(pages.every(p => p.lines.every(l => !/[\uD800-\uDBFF]$/u.test(text.slice(l.start, l.end)))));
  assert(validRect({ x: 0, y: 0, width: 1, height: 1 }));
  assert(!validRect({ x: .1, y: .1, width: 1, height: .3 }));
});

for (const modern of [true, false]) {
  test('Studio WebMCP contract, consent, data boundaries and revocation (' + (modern ? 'draft' : 'legacy') + ')', async () => {
    const { report } = await fixture();
    const registry = new Map();
    const manager = {
      registerTool(tool, { signal }) {
        registry.set(tool.name, tool);
        if (modern) signal.addEventListener('abort', () => registry.delete(tool.name));
      },
      unregisterTool(name) { registry.delete(name); },
    };
    const agent = agentAccess(modern ? { toolManager: manager } : { document: { modelContext: manager } });
    assert.equal(registry.size, 0);
    await agent.enable(report);
    assert(agent.enabled);
    assert.equal(registry.size, 2);
    const inspect = registry.get('inspect_audit');
    const read = registry.get('get_evidence');
    const summary = await inspect.execute({});
    const args = { auditId: summary.auditId, claimId: summary.claims[0].id };
    const result = await read.execute(args);
    assert.equal(result.evidence[0].quote, report.claims[0].text);
    assert.equal(result.sourceTrust, 'untrusted_document');
    for (const [tool, data] of [[inspect, summary], [read, result]]) {
      const validator = new Ajv().compile((tool.naturalLanguageProperties ?? tool).outputSchema);
      assert(validator(data), JSON.stringify(validator.errors));
      assert(!JSON.stringify(data).includes('Private note'));
    }
    await assert.rejects(read.execute({ ...args, auditId: 'other' }));
    await assert.rejects(inspect.execute({ offset: -1 }));
    await assert.rejects(inspect.execute({ bad: true }));
    await assert.rejects(inspect.execute({}, { signal: AbortSignal.abort() }));
    summary.coverage.evaluated = 0;
    assert.equal(report.coverage.evaluated, 2);
    agent.disable();
    assert.equal(registry.size, 0);
    await assert.rejects(read.execute(args));
  });
}

test('Studio never grants partial access when browser registration fails', async () => {
  let first;
  const agent = agentAccess({ toolManager: { registerTool(tool) {
    if (first) throw Error('unsupported');
    first = tool;
  } } });
  await assert.rejects(agent.enable((await fixture()).report));
  assert.equal(agent.enabled, false);
  await assert.rejects(first.execute({}));
});
