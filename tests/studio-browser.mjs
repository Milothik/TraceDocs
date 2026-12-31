import { strict as assert } from 'node:assert';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import worker from '../worker/index.js';
import { replayAudit, verifyReceipt } from '../public_src/next/index.js';

const out = process.env.TRACEDOCS_SCREENSHOTS;
if (out) await mkdir(out,{recursive:true});
const errors = [], requests = [], violations = [];
const server = createServer(async (req, res) => {
  const response = await worker.fetch(new Request(new URL(req.url, 'http://localhost')));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const executablePath = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
let browser;
async function setup(width, height, lang) {
  const page = await browser.newPage({ viewport: {width, height}, reducedMotion:'reduce', locale:'es-ES' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('request',req=>{
    if (req.method() !== 'GET' || (/^https?:/.test(req.url()) && !req.url().startsWith(url + '/')))
      requests.push([req.method(),req.url().slice(0,100)]);
  });
  await page.addInitScript({path:'node_modules/axe-core/axe.min.js'});
  await page.goto(url + '/studio/' + (lang ? '?lang=' + lang : ''));
  await page.locator('.claim-button').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('.claim-button').count(),5);
  assert.equal(await page.locator('html').getAttribute('lang'),lang ?? 'en');
  return page;
}
async function inspect(page, name, capture=false) {
  const width = await page.evaluate(()=>document.documentElement.scrollWidth - innerWidth);
  assert(width<=1, name+' viewport overflow '+width);
  const items = await page.evaluate(async () => {
    const {violations} = await window.axe.run(document, { runOnly: {type:'tag',
      values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']} });
    return violations.map(v=>[v.id,v.impact,v.nodes.map(n=>n.target).slice(0,3),v.nodes[0].failureSummary?.slice(0,220)]);
  });
  if (items.length) {console.error(name,JSON.stringify(items)); violations.push([name,...items]);}
  if (out && capture) await page.screenshot({path:join(out,name+'.png')});
  console.log('Checked', name);
}
const clickTab = (p,name) => p.locator('[data-focus='+name+']').click();
async function openMobileReader(page, name, capture=false) {
  const first = page.locator('.claim-button').first();
  await first.click();
  const button = page.locator('.compact-claim');
  // Keep the tap target usable even when the translated claim fits on one line.
  assert.ok((await button.boundingBox()).height >= 44);
  await inspect(page,name,capture);
  await button.click();
  assert.equal(await page.locator('dialog blockquote').innerText(),await button.innerText());
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({state:'hidden'});
}
const download = async (p, format) => {
  await p.locator('dialog select').selectOption(format);
  const [file] = await Promise.all([p.waitForEvent('download'),p.locator('dialog button.primary').click()]);
  const raw = await readFile(await file.path(), 'utf8');
  return format === 'txt' ? raw : JSON.parse(raw);
};
try {
  browser = await chromium.launch({executablePath});
  const p = await setup(1360,820);
  const claims = p.locator('.claim-button');
  assert.match(await claims.first().innerText(),/90 days/);
  assert.match(await p.locator('mark').first().innerText(),/30 days/);
  await inspect(p,'studio-en',true);
  await claims.nth(1).focus();
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('button:focus').getAttribute('data-focus'),'claim-1');
  for (const tab of ['graph','compare','trace','source']) {
    await clickTab(p,tab);
    assert.equal(await p.locator('.views [aria-current]').getAttribute('data-focus'),tab);
    await inspect(p,tab,tab==='graph');
  }
  await claims.nth(3).click();
  await p.locator('.review-pick').click();
  await p.locator('.review-line').first().waitFor();
  await p.locator('.review-method').selectOption('olfi');
  await p.locator('.review-limit').selectOption('5');
  await p.locator('.review-line').first().waitFor();
  assert.ok(await p.locator('.review-line').count()<=5);
  await inspect(p,'olfi-review',true);
  await p.locator('.review-line').first().click();
  await p.locator('.unverified').waitFor();
  assert.match(await claims.nth(3).innerText(),/insufficient evidence/i);
  assert.equal(await p.locator('.dock .status').count(),0);
  await claims.last().click();
  assert.equal(await p.locator('.citation-check.flag').count(),1);
  await p.locator('.citation-check.flag').click();
  assert.match(await p.locator('.dock').innerText(),/guide:4/);
  await p.locator('.top-export').click();
  await inspect(p,'export');
  const receipt = await download(p,'receipt');
  assert.equal(receipt.claim.id,'c5');
  const audit = await download(p,'json');
  assert.equal((await replayAudit(audit)).status,'MATCH');
  assert.equal((await verifyReceipt(receipt,audit.documents)).sourcesComplete,true);
  assert.ok((await download(p,'annotations')).every(a=>a.type==='Annotation'));
  assert.ok((await download(p,'txt')).includes(audit.auditId));
  await p.keyboard.press('Escape');
  await p.locator('dialog').waitFor({state:'hidden'});
  await p.locator('.language').selectOption('es');
  await claims.first().filter({hasText:'90 días'}).waitFor();
  assert.match(await p.locator('mark').first().innerText(),/30 días/);
  assert.equal(await p.locator('html').getAttribute('lang'),'es');
  await inspect(p,'studio-es',true);
  await p.locator('.language').selectOption('en');
  await claims.first().filter({hasText:'90 days'}).waitFor();
  await p.locator('.appbar .new').click();
  await inspect(p,'editor');
  const submit = p.locator('dialog .modal-actions > button.primary:visible').last();
  await submit.click();
  await p.locator('dialog [role=alert]').filter({hasText:/./}).waitFor();
  const files = p.locator('input[type=file]');
  await files.setInputFiles({name:'invalid.pdf',mimeType:'application/pdf',buffer:Buffer.from('invalid')});
  await p.waitForFunction(()=>!document.querySelector('dialog fieldset').disabled && !!document.querySelector('dialog [role=alert]').textContent);
  assert.equal(await p.locator('.input-item').count(),0);
  const sentence='The archive retains files for 41 days.';
  const lines=Array.from({length:6000},(_,i)=>'Row '+i+': status pending.');
  lines[3472]=sentence;
  lines[0]='<h2>Untrusted markup</h2>';
  await files.setInputFiles({name:'archive.txt',mimeType:'text/plain',buffer:Buffer.from(lines.join('\r\n'))});
  await p.locator('.input-item').waitFor();
  await p.locator('#editor-answer').fill(sentence);
  await submit.click();
  await p.locator('dialog').waitFor({state:'hidden',timeout:45000});
  await p.waitForFunction(()=>document.querySelectorAll('.claim-button').length===1);
  assert.equal(await p.locator('mark').first().innerText(),sentence);
  assert.match(await p.locator('.dock').innerText(),/3,?473/);
  await p.locator('.file-actions .button.quiet').first().click();
  await p.locator('dialog input[type=search]').fill('Untrusted');
  assert.equal(await p.locator('.outline-line').count(),1);
  await p.locator('.outline-line').first().click();
  await p.locator('dialog').waitFor({state:'hidden'});
  await p.locator('.sheet').filter({hasText:'Untrusted markup'}).waitFor();
  assert.equal(await p.locator('.sheet h2').count(),0);
  assert.match(await p.locator('.sheet').innerText(),/Untrusted markup/);
  await p.close();
  const spanish=await setup(390,844,'es');
  assert.match(await spanish.locator('.claim-button').first().innerText(),/90 días/);
  await inspect(spanish,'studio-mobile-es',true);
  await openMobileReader(spanish,'studio-mobile-reader-es');
  await spanish.close();
  const phone=await setup(390,844,'en');
  await inspect(phone,'studio-mobile-en',true);
  await openMobileReader(phone,'studio-mobile-reader',true);
  await clickTab(phone,'graph');
  await inspect(phone,'mobile-graph');
  await clickTab(phone,'mobile-claim');
  await phone.locator('.claim-button').nth(3).click();
  await clickTab(phone,'source');
  await phone.locator('.review-pick').click();
  await phone.locator('.review-method').selectOption('olfi');
  await phone.locator('.review-line').first().waitFor();
  await inspect(phone,'mobile-review',true);
  await phone.keyboard.press('Escape');
  await clickTab(phone,'mobile-claim');
  await phone.setViewportSize({width:320,height:650});
  await inspect(phone,'compact');
  await phone.close();
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[]);
  assert.equal(violations.length,0,'Review the accessibility diagnostics above');
  console.log('Studio passed. No provider traffic or external requests.');
} finally { await browser?.close(); server.closeAllConnections(); server.close(); }
