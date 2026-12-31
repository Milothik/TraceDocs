import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectCollection, normalizeWithMap, sourceFragment, sha256 } from '../public_src/next/source.js';
import { groupsFor, preview } from '../public_src/next/plan.js';

const doc = (text, id = 'a', meta = {}) => ({ id, name: id + '.md', text, ...meta });

test('UTF-16 offsets select actual occurrences despite CRLF, emoji, marks and repetition', async () => {
  const text = '# Chapter\r\n\r\n  É 😀\t  e\u0301 \r\n  É 😀\t  e\u0301 \n';
  const c = await inspectCollection([doc(text)]);
  const f = sourceFragment(c, 'a:3');
  assert.equal(f.start, text.lastIndexOf('É'));
  assert.equal(text.slice(f.start, f.end), f.text);
  assert.equal(f.section, 'Chapter');
  assert.equal(f.line, 4);
  assert.equal(f.page, null);
  const map = normalizeWithMap(f.text);
  assert.equal(map.text, 'é 😀 é');
  assert.equal(f.text.slice(map.starts.at(-1), map.ends.at(-1)), 'e\u0301');
  assert.equal(f.text.slice(map.starts[4], map.ends[4]), '\t  ');
  c.documents[0].text = 'stale';
  assert.throws(() => sourceFragment(c, f.id), /mismatch/);
});

test('long text, CR and a surrogate pair at a split preserve the source', async () => {
  const line = 'a'.repeat(1199) + '😀'.repeat(1300);
  const { fragments } = await inspectCollection([doc('Header\r' + line)]);
  assert.equal(fragments.slice(1).map(f => f.text).join(''), line);
  assert(fragments.every(f => !/[\uD800-\uDFFF]/u.test(f.text)));
  assert.equal(fragments.at(-1).line, 2);
});

test('date interval is half open and copies/declared common sources collapse transitively', async () => {
  const docs = [doc('Value 3', 'a', { validTo: '2026-03-01' }), doc('value   3', 'b', { derivedFrom: ['origin'] }),
    doc('Value 4', 'c', { derivedFrom: ['origin'], validFrom: '2026-03-01' }), doc('Value 5', 'd')];
  const c = await inspectCollection(docs, { asOf: '2026-03-01' });
  assert.deepEqual(c.documents.map(d => d.lineage), ['a', 'a', 'a', 'd']);
  assert.deepEqual(c.fragments.map(f => f.active), [false, true, true, true]);
  await assert.rejects(inspectCollection(docs, { asOf: '2025-02-29' }));
  await assert.rejects(inspectCollection([docs[0],docs[0]]));
});

test('hash scope, extractor and layout are version inputs, geometry is constrained', async () => {
  const base = doc('abc');
  const bytes = await sha256('binary');
  const span = { start: 0, end: 3, page: 5, rects: [{ x: 0, y: 0, width: 1, height: .2 }] };
  const versions = new Set();
  for (const extra of [{}, { sha256: bytes }, { extractor: 'native/2' }, { spans: [span] }]) {
    const { documents: [d] } = await inspectCollection([{ ...base, ...extra }]);
    versions.add(d.version);
    assert.equal(d.sha256, extra.sha256 ?? 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  }
  assert.equal(versions.size, 4);
  span.rects[0].x = .01;
  await assert.rejects(inspectCollection([{ ...base, spans: [span] }]));
});

test('preview plans expose every structural member without a lexical gate', () => {
  const text = '😀'.repeat(450) + 'needle';
  const fragments = Array.from({ length: 25 }, (_, i) => ({ id: i, text }));
  assert.equal(groupsFor(fragments, 'audit').length, 0);
  assert.deepEqual(groupsFor(fragments, 'balanced').flatMap(g => g.members), fragments);
  assert.equal([...preview(text, 'fast')].length, 225);
  assert.match(preview(text, 'balanced'), /needle$/);
});
