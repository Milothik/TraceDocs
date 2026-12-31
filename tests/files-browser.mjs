// Exercises the generated bundle and embedded local assets, with zero provider calls.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import worker from '../worker/index.js';

const server = createServer(async (req, res) => {
  const response = await worker.fetch(new Request(new URL(req.url, 'http://localhost')));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const executablePath = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
let browser;
try {
  browser = await chromium.launch({ executablePath });
  const page = await browser.newPage();
  const external = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => { if (!req.url().startsWith(url) && req.url().startsWith('http')) external.push(req.url()); });
  await page.setContent('<style>body{margin:60px;font:18px Arial}</style><p>First entry.</p><div style="break-before:page">The permit lasts 60 days.</div>');
  const pdf = await page.pdf({ format: 'A4' });
  await page.goto(url + '/classic.html');
  const results = await page.evaluate(async data => {
    const { readDocument, renderPage } = await import('./next/files.js');
    const { verifyAnswer } = await import('./next/index.js');
    const sample = 'The permit lasts 60 days.';
    const file = new File([new Uint8Array(data)], 'fixture.pdf');
    const doc = await readDocument(file);
    const report = await verifyAnswer({ documents: [doc], answer: sample });
    const canvas = document.createElement('canvas');
    await renderPage(file, 2, canvas);
    const rects = report.fragments.find(f => f.page === 2).rects;
    const rect = rects[0];
    const ctx = canvas.getContext('2d');
    const inside = rect && Array.from(ctx.getImageData(rect.x * canvas.width, rect.y * canvas.height,
      rect.width * canvas.width, rect.height * canvas.height).data).some(x => x < 128);
    const zip = new JSZip();
    zip.file('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Agreement</w:t></w:r></w:p>' +
      '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>' + sample + '</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>');
    const word = new File([await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })], 'fixture.docx');
    const w = await readDocument(word);
    const wordResult = await verifyAnswer({ documents: [w], answer: sample });
    const text = await readDocument(new File(['# Test\r\n' + sample], 'text.md'));
    let rejected = 0;
    for (const bad of [new File(['bad'], 'bad.pdf'), new File(['bad'], 'bad.docx'),
      new File([new Uint8Array([0xff])], 'invalid.txt'), new File(['binary\0'], 'bad.txt')]) {
      try { await readDocument(bad); } catch { rejected++; }
    }
    return {
      status: report.claims[0].status, page: report.claims[0].evidence[0]?.page, rects, inside,
      word: wordResult.claims[0].evidence[0], text: text.text, rejected,
      hasByteHash: doc.sha256 !== report.documents[0].textHash,
      wordData: Array.from(new Uint8Array(await word.arrayBuffer()))
    };
  }, Array.from(pdf));
  assert.equal(results.status, 'SUPPORTED');
  assert.equal(results.page, 2);
  assert(results.rects.length > 0 && results.inside, 'PDF rectangle should contain rendered ink');
  assert(results.hasByteHash);
  assert.equal(results.word.section, 'Agreement');
  assert.equal(results.word.paragraph, 2);
  assert.equal(results.word.page, null);
  assert.equal(results.rejected, 4);
  assert.equal(results.text, '# Test\r\nThe permit lasts 60 days.');
  for (const [name, buffer] of [['classic.pdf', pdf], ['classic.docx', Buffer.from(results.wordData)]]) {
    await page.locator('#documentFile').setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
    await page.waitForFunction(filename => document.querySelector('#corpusCount').textContent.includes(filename), name, { timeout: 5000 });
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log('Chromium passed PDF page 2 and rendered ink, DOCX table, UTF-8 CRLF, 4 invalid inputs, Classic PDF/DOCX, no external traffic');
} finally {
  await browser?.close();
  server.close();
}
