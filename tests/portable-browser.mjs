import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { syntheticPdf } from './fixtures/pdf-fixtures.mjs';
createRequire(import.meta.url)('../public_src/vendor/jszip.min.js');

const direct = process.argv.includes('--file');
const browser = await chromium.launch(direct ? {} : {executablePath: process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)});
try {
  const page = await browser.newPage({offline: true, locale:'es-ES', viewport: {width: 1360, height: 830}});
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') console.error(m.text().slice(0,200)); });
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message.slice(0,180)); });
  page.on('request', r => { if (r.url().startsWith('http') && !r.isNavigationRequest()) errors.push('network request'); });
  if (direct) {
    await page.goto(pathToFileURL('dist/TraceDocs-Next.html').href);
  } else {
    await page.route('http://localhost/studio.html', route => route.fulfill({ contentType: 'text/html', path: 'dist/TraceDocs-Next.html' }));
    await page.goto('http://localhost/studio.html');
  }
  await page.locator('.claim-button').first().waitFor();
  assert.equal(await page.locator('.claim-button').count(), 5);
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.match(await page.locator('.claim-button').first().innerText(), /90 days/);
  assert.match(await page.locator('mark').first().innerText(), /30 days/);
  await page.locator('.language').selectOption('es');
  await page.locator('.claim-button').first().filter({hasText:'90 días'}).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  assert.match(await page.locator('mark').first().innerText(), /30 días/);
  await page.locator('.language').selectOption('en');
  await page.locator('.claim-button').first().filter({hasText:'90 days'}).waitFor();
  for (const tab of ['graph','compare','trace','source']) await page.locator('[data-focus='+tab+']').click();
  await page.locator('.claim-button').nth(3).click();
  await page.locator('.review-pick').click();
  await page.locator('.review-method').selectOption('olfi');
  await page.locator('.review-limit').selectOption('5');
  await page.locator('.review-line').first().waitFor();
  assert.equal(await page.locator('.review-line').count(),5);
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({state:'hidden'});
  const word = new JSZip();
  word.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>The lab is open.</w:t></w:r></w:p></w:body></w:document>');
  for (const [name, buffer, claim] of [
    ['letter.txt',Buffer.from('The permit lasts 60 days.'),'The permit lasts 60 days.'],
    ['letter.pdf',syntheticPdf([['The permit lasts 60 days.']]),'The permit lasts 60 days.'],
    ['word.docx',await word.generateAsync({type:'nodebuffer'}),'The lab is open.']
  ]) {
    await page.locator('.appbar .new').click();
    await page.locator('input[type=file]').setInputFiles({name,buffer,mimeType:'application/octet-stream'});
    await page.locator('.input-item').first().waitFor();
    await page.locator('#editor-answer').fill(claim);
    await page.locator('dialog .modal-actions > button.primary:visible').last().click();
    await page.locator('dialog').waitFor({state:'hidden'});
    await page.waitForFunction(()=>document.querySelectorAll(".claim-button").length===1);
    assert.equal(await page.locator('.claim-button').count(), 1);
    assert.match(await page.locator('.claim-button').first().innerText(),/^Supported$/im);
    console.log('Verified offline', name);
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
