import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluate, fixtures, inputOf } from '../acceptance/run.mjs';
import { verifyAnswer, checkSourceCitation } from '../public_src/next/index.js';

test('Olfi handoff contains 12 paired phenomena, hashes and exact ranges in two units', () => {
  const cases = fixtures();
  assert.equal(cases.length, 24);
  assert.equal(new Set(cases.map(c => c.category)).size, 12);
  for (const c of cases) {
    const input = inputOf(c);
    assert.deepEqual(Object.keys(input).sort(), ['asOf','claims','documents','mode']);
    assert.deepEqual(input.claims, [{text:c.claim}]);
    assert(!JSON.stringify(input).includes('expected'));
    assert.equal(cases.filter(r => r.category === c.category && r.language !== c.language).length, 1);
  }
});

test('acceptance runner separates wrong source, negative evidence, and incomplete coverage', async () => {
  const main = await evaluate();
  assert.equal(main.citations, 10);
  assert.equal(main.complete, main.count);
  assert(main.cases.every(c => c.citationChecks.every(check => check.location === 'EXACT')));
  const absent = await evaluate({maxCalls: 0});
  assert.equal(absent.complete, 0);
  assert(absent.cases.every(c => c.predicted === 'EVALUATION_INCOMPLETE'));
  assert.equal(absent.calls, 0);
});

test('a selector is verified by location, occurrence, version, then semantic links within that range', async () => {
  const input = inputOf(fixtures()[0]);
  const report = await verifyAnswer(input);
  const selector = {documentId: 'A', start: 3, end: 20, quote: 'Lote 8: aprobado.'};
  const check = changes => checkSourceCitation(report, 'c1', { ...selector, ...changes });
  assert.equal(check({}).occurrence, 1);
  assert.equal(check({occurrence: 2}).location, 'OCCURRENCE_MISMATCH');
  assert.equal(check({version: 'v0'}).location, 'VERSION_MISMATCH');
  assert.equal(check({start: 2}).location, 'TEXT_MISMATCH');
  assert.equal(check({start: 39, end: 56, occurrence: 2}).location, 'EXACT');

  const source = 'Team A is open. Team B is closed.';
  const other = await verifyAnswer({ documents: [{id: 'T', name: 'Terms', text: source}], answer:'Team A is open.' });
  const result = checkSourceCitation(other,'c1',{ documentId:'T', start:16, end:source.length, quote:source.slice(16) });
  assert.equal(result.location,'EXACT');
  assert.equal(result.status,'UNSUPPORTED');
});
