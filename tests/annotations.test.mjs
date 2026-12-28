import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { verifyAnswer } from '../public_src/next/index.js';
import { toAnnotations } from '../public_src/next/annotations.js';

const claim = 'La sede está abierta.';
const fixture = (text, options) => verifyAnswer({
  documents: [{ id: 'public', name: 'private-file-name.txt', text }],
  claims: [{ text: claim }], ...options
});

test('Web Annotation selects two real occurrences after astral characters, combining marks and CRLF', async () => {
  const text = '👩‍🔬 Archivo privado e\u0301.\r\n' + claim + ' ' + claim;
  const report = await fixture(text);
  const items = await toAnnotations(report);
  assert.equal(items.length, 2);
  assert.notEqual(items[0].id, items[1].id);
  assert.deepEqual(items.map(i => i.id), (await toAnnotations(report)).map(i => i.id));
  const source = 'ni:///sha-256;' + createHash('sha256').update(text).digest('base64url');
  for (const [i, a] of items.entries()) {
    assert.match(a.id, /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.equal(a['@context'][0], 'http://www.w3.org/ns/anno.jsonld');
    assert.equal(a.type, 'Annotation');
    assert.equal(a.target.source, source);
    const [quote, pos] = a.target.selector;
    assert.deepEqual(quote, { type: 'TextQuoteSelector', exact: claim });
    assert.equal(pos.type, 'TextPositionSelector');
    assert.equal([...text].slice(pos.start, pos.end).join(''), quote.exact);
    const offset = i === 0 ? text.indexOf(claim) : text.lastIndexOf(claim);
    assert.equal(pos.start, Array.from(text.slice(0, offset)).length);
    assert.equal(a.target['td:utf16Start'], offset);
    assert.equal(a.target['td:version'], report.documents[0].version);
    assert.equal(a['td:relation'], 'SUPPORTS');
    const p = a['prov:wasDerivedFrom'];
    assert.equal(p['td:auditId'], report.auditId);
    assert.equal(p['prov:wasGeneratedBy']['prov:used'].id, source);
    assert.equal(p['prov:wasGeneratedBy']['prov:wasAssociatedWith']['td:provider'], 'local-rules');
  }
  assert(!JSON.stringify(items).includes('Archivo privado'));
  assert(!JSON.stringify(items).includes('private-file-name'));
});

test('neighboring text is opt-in and clipped to a whole grapheme', async () => {
  const report = await fixture('👩‍🔬\n' + claim + '\n🔖');
  const short = (await toAnnotations(report, { context: 2 }))[0].target.selector[0];
  assert.equal(short.prefix, '\n');
  assert.equal(short.suffix, '\n🔖');
  const long = (await toAnnotations(report, { context: 4 }))[0].target.selector[0];
  assert.equal(long.prefix, '👩‍🔬\n');
  await assert.rejects(toAnnotations(report, { context: 100 }));
});

test('declared PDF hash stays separate from the extracted text selector', async () => {
  const sha256 = 'f'.repeat(64);
  const documents = [{ id: 'p', name: 'file.pdf', text: claim, sha256, extractor: 'pdf-fixture/1',
    spans: [{ start: 0, end: claim.length, page: 6 }] }];
  const [a] = await toAnnotations(await fixture(null, { documents }));
  assert.equal(a.target['td:page'], 6);
  assert.equal(a.target['td:sha256'], sha256);
  assert.equal(a.target['td:hashScope'], 'declared_file_bytes');
  assert.equal(a.target.source, 'ni:///sha-256;' + createHash('sha256').update(claim).digest('base64url'));
});

test('counterevidence and incomplete evaluations remain labeled without inventing evidence', async () => {
  const mixed = await fixture(claim + '\nLa sede no está abierta.');
  const annotations = await toAnnotations(mixed);
  assert.deepEqual(annotations.map(a => a['td:relation']), ['SUPPORTS', 'CONTRADICTS']);
  assert(annotations.every(a => a.body['td:status'] === 'AMBIGUOUS'));
  const [incomplete] = await toAnnotations(await fixture(claim + '\nOther.', { maxCalls: 1 }));
  assert.equal(incomplete.body['td:status'], 'EVALUATION_INCOMPLETE');
  assert.equal(incomplete['prov:wasDerivedFrom']['td:complete'], false);
  assert.deepEqual(await toAnnotations(await fixture('Other.')), []);
});

test('rejects stale text, edits to evidence offsets, version mismatch and split graphemes', async () => {
  const report = await fixture(claim + ' e\u0301');
  for (const mutate of [
    r => { r.documents[0].text += '!'; },
    r => { r.claims[0].evidence[0].start++; },
    r => { r.claims[0].evidence[0].version = '0'.repeat(64); },
    r => { r.claims[0].evidence[0].quote = 'mismatch'; },
    r => { r.claims[0].evidence[0].page = 9; },
    r => { r.provider.id = { '@context': 'https://example.invalid' }; },
    r => { r.claims[0].evidence.push(r.claims[0].evidence[0]); }
  ]) {
    const changed = structuredClone(report);
    mutate(changed);
    await assert.rejects(toAnnotations(changed));
  }
  const split = await fixture('e\u0301', { provider: { id: 'fixture', version: 'v1',
    evaluate: () => ({ relation: 'SUPPORTS', scores: {}, matches: [{ relation: 'SUPPORTS', start: 0, end: 1 }] }) } });
  await assert.rejects(toAnnotations(split), /grapheme/);
});

test('projection does not alias a mutable report across asynchronous digest operations', async () => {
  const report = await fixture(claim);
  const projecting = toAnnotations(report);
  report.claims[0].text = 'Changed.';
  report.documents[0].text = 'Changed.';
  const [a] = await projecting;
  assert.equal(a.body.value, claim);
  assert.equal(a.target.selector[0].exact, claim);
});
