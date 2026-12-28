import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Exercise the real WebMCP handlers without a browser dependency or live quota.
class Element {
  children = [];
  value = '';
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  addEventListener(name, fn) { this[name] = fn; }
  remove() {}
}

test('document changes invalidate pending results and edits invalidate pending claims', async t => {
  const elements = new Map(), tools = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  globalThis.DOMMatrix = class {};
  globalThis.document = {
    createElement: () => new Element(),
    getElementById: element,
    modelContext: { registerTool: tool => tools.set(tool.name, tool.execute) }
  };
  const demo = JSON.parse(await readFile(new URL('../public_src/demo.json', import.meta.url)));
  let finish;
  t.mock.method(globalThis, 'fetch', async url => {
    if (url === './demo.json') return Response.json(demo);
    if (url === './api/status') return Response.json({ jev_available: true });
    assert.equal(url, './api/evaluate');
    return new Promise(resolve => {
      finish = () => resolve(Response.json({
        status: 'supported', metrics: {}, usage: { used: 1 }, trace: { block_scores: [] },
        evidence: [{ block_id: 'b00001', section: 'Title', text: 'Source', jev_score: .9 }]
      }));
    });
  });
  await import('../public_src/app.js');
  await tools.get('inspect_document')();
  const evaluate = tools.get('evaluate_document_evidence');
  const stale = evaluate({ question: 'First question?' });
  await element('documentFile').change({ target: { files: [new File(['word\n'.repeat(45)], 'paper.txt')] } });
  finish();
  await assert.rejects(stale, /changed/);
  assert.equal(element('exportTrace').disabled, true);
  assert.equal((await tools.get('inspect_document')()).block_count, 45);
  const fresh = evaluate({ question: 'Second question?' });
  finish();
  await fresh;
  assert.equal(element('exportTrace').disabled, false);
  assert.equal(element('results').children[0].children.at(-1).textContent, 'Copy citation');
  const verify = tools.get('verify_claim')({ block_id: 'b00001', claim: 'A new claim' });
  element('query').value = 'Edited question';
  element('query').input();
  finish();
  await assert.rejects(verify, /changed/);
  await assert.rejects(tools.get('get_trace')(), /Evaluate/);
  assert.equal(element('evaluate').disabled, true);
  assert.equal(element('exportTrace').disabled, true);
});
