import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { syntheticPdf, PAGE_LINES } from './fixtures/pdf-fixtures.mjs';

// Browser API shim sufficient for text-only PDF.js in Node; actual browser is tested separately.
globalThis.DOMMatrix ??= class {};
const { pdfBlocks, extractedLines, PDF_IMPORT_POLICY, PDFJS_VERSION } = await import('../public_src/pdf_index.js');
const file = (pages = PAGE_LINES) => new File([syntheticPdf(pages)], 'samples.pdf', { type:'application/pdf' });

test('PDF.js is pinned to verified patched Mozilla release and aliases match', async () => {
  assert.equal(PDFJS_VERSION, '6.5.438');
  assert.deepEqual(PDF_IMPORT_POLICY, { enableScripting: false, enableXfa: false });
  for (const [prefix, digest] of [['pdf.min','522ad2c83bc8a0010e7f0cc60d0892b77c8d2bf2c9702dc12288311d94270f42'],['pdf.worker.min','b4c8353ded0d88d2e2009574a29eb4e0c3ff7e942ecdf51ef5f71566a9667f31']]) {
    const a=await readFile(new URL(`../public_src/vendor/${prefix}.js`,import.meta.url));
    const b=await readFile(new URL(`../public_src/vendor/${prefix}.mjs`,import.meta.url));
    assert.deepEqual(a,b);assert.equal(createHash('sha256').update(a).digest('hex'),digest);
  }
});
test('line extraction keeps the first line, handles empty EOL markers and resets coordinates', () => {
  const item=(str,y,hasEOL=false)=>({ str,transform:[1,0,0,1,0,y],hasEOL });
  assert.deepEqual(extractedLines([item('FIRST',700),item('fragment',700),item('',700,true),item('SECOND',680),item('THIRD',660,true)]),['FIRST fragment','SECOND','THIRD']);
  assert.deepEqual(extractedLines([item('SOLE',700)]),['SOLE']);
});
test('PDF page-first-line and page/line chunks are correct, without crossing page boundaries', async () => {
  const rows=await pdfBlocks(file());
  assert.deepEqual(rows,[
    {text:PAGE_LINES[0].slice(0,8).join(' '),location:'PDF page 1 · lines 1–8'},
    {text:PAGE_LINES[0].slice(8).join(' '),location:'PDF page 1 · lines 9–10'},
    {text:PAGE_LINES[1].join(' '),location:'PDF page 2 · lines 1–3'},
    {text:PAGE_LINES[2][0],location:'PDF page 3 · lines 1–1'},
  ]);
  assert.equal(rows.filter(b=>b.text.includes('Shared control phrase')).length,2);
});
test('PDF import can run after a failed parse, and a subsequent document starts at page 1', async () => {
  await assert.rejects(pdfBlocks(new File(['not a PDF'],'invalid.pdf')));
  const a=await pdfBlocks(file([['NEW_DOCUMENT_FIRST_LINE']]));
  assert.deepEqual(a,[{text:'NEW_DOCUMENT_FIRST_LINE',location:'PDF page 1 · lines 1–1'}]);
});
test('CSP is restrictive and the UI has no inline event handler', async () => {
  for(const entry of ['index','classic']) {
    const html=await readFile(new URL('../public_src/'+entry+'.html',import.meta.url),'utf8');
    assert.doesNotMatch(html,/\son\w+\s*=/i);
  }
  const worker=(await import('../worker/index.js')).default;
  const res=await worker.fetch(new Request('https://local.test/'),{});
  const csp=res.headers.get('content-security-policy');
  assert.match(csp,/script-src 'self'/);assert.match(csp,/worker-src 'self'/);assert.doesNotMatch(csp,/unsafe-inline|unsafe-eval/);
  const script=await worker.fetch(new Request('https://local.test/vendor/pdf.worker.min.js?v=6.5.438'),{});
  assert.equal(script.status,200);assert.equal(script.headers.get('content-security-policy'),csp);
});
