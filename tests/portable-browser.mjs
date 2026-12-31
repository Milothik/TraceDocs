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
  const policy=await browser.newPage({offline:true,viewport:{width:1280,height:840}});
  policy.setDefaultTimeout(12000);
  policy.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,200));});
  policy.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,180));});
  policy.on('request',r=>{if(r.url().startsWith('http')&&!r.isNavigationRequest())errors.push('network request');});
  const entry=direct?pathToFileURL('dist/TraceDocs.html').href:'http://localhost/TraceDocs.html';
  if(!direct)await policy.route(entry,r=>r.fulfill({contentType:'text/html',path:'dist/TraceDocs.html'}));
  await policy.goto(entry);
  await policy.locator('.preview-result').waitFor();
  assert.deepEqual(await policy.locator('.sample-readout dd').allTextContents(),['6','120 / 120','78','42']);
  assert.equal(await policy.locator('.hero .classic-link').getAttribute('href'),'https://noirway.nite.black/TraceDocs/classic.html');
  await policy.locator('#roadmap-provider').selectOption('open');
  await policy.locator('#roadmap-count').press('ArrowRight');
  await policy.locator('.languages [lang=es]').click();
  assert.equal(await policy.locator('#roadmap-provider').inputValue(),'open');
  assert.equal(await policy.locator('.roadmap-total').textContent(),'63');
  await policy.locator(".hero .primary").click();
  await policy.locator(".detail").waitFor();
  assert.equal(await policy.locator(".answer-row").count(),4);
  assert.match(await policy.locator(".after .excerpt").innerText(),/20 piezas/);
  await policy.locator(".after .quote-link").first().click();
  await policy.locator(".pdf-preview .btn").click();
  await policy.locator("canvas").waitFor();
  await policy.keyboard.press("Escape");
  await policy.evaluate(()=>location.hash="");
  await policy.locator(".hero").waitFor();
  await policy.locator('.hero a[href="#demo"]').click();
  await policy.locator('.detail').waitFor();
  assert.equal(await policy.locator('.answer-row').count(),6);
  assert.match(await policy.locator('#statement-title').innerText(),/90 días/);
  const studio=await policy.locator('.links a').nth(1).getAttribute('href');
  assert.equal(studio,new URL('TraceDocs-Next.html?lang=es',entry).href);
  await policy.locator('.languages [lang=en]').click();
  await policy.locator('.detail').waitFor();
  await policy.locator('.results .work-title .quiet').click();
  await policy.locator('#before').fill('The permit lasts 60 days.');
  await policy.locator('input[type=file]').nth(2).setInputFiles({
    name:'permit.pdf',mimeType:'application/pdf',buffer:syntheticPdf([['The permit lasts 20 days.']])
  });
  await policy.locator('.file-label').filter({hasText:'permit.pdf'}).waitFor();
  await policy.locator('#statements').fill('The permit lasts 60 days.');
  await policy.locator('.run-bar .primary').click();
  await policy.locator('.detail').waitFor();
  assert.match(await policy.locator('.after .excerpt').innerText(),/20 days/);
  await policy.locator('.after .quote-link').click();
  await policy.locator('.pdf-preview .btn').click();
  await policy.locator('canvas').waitFor();
  await policy.keyboard.press('Escape');
  await policy.evaluate(()=>location.hash='register');
  await policy.locator('.reg-detail').waitFor();
  assert.equal(await policy.locator('.reg-row').count(),5);
  await policy.locator('.reg-step[data-entry="BOT-02"]').click();
  await policy.locator('.reg-cause').click();
  assert.deepEqual(await policy.locator('.reg-passage mark').allTextContents(),['12','20']);
  await policy.locator('.reg-timeline').selectOption('2');
  await policy.locator('.reg-row .ok').first().waitFor();
  assert.equal(await policy.locator('.reg-row .ok').count(),5);
  assert.equal(await policy.locator('.reg-edit').count(),0);
  await policy.evaluate(()=>location.hash='sop');
  await policy.locator('.track-review').click();
  await policy.locator('dialog .dark').click();
  await policy.locator('.reg-detail').waitFor();
  assert.equal(await policy.locator('.reg-row').count(),4);
  assert.equal(await policy.locator('.reg-last').count(),0);
  await policy.locator('.reg-passage.after .quote-link').first().click();
  await policy.locator('.pdf-preview .btn').click();
  await policy.locator('.pdf-surface canvas').waitFor();
  await policy.keyboard.press('Escape');
  await policy.goBack();
  await policy.locator('.detail').waitFor();
  assert.equal(await policy.locator('.answer-row').count(),4);
  console.log('Verified offline website, both languages, policy comparison, PDF preview and register transfer with PDF replay');
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
