// Optional real-browser acceptance check. No paid API, credentials, or production endpoints.
// Run: npm run build && node tests/browser-import-smoke.mjs
// Install Playwright separately or set PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { syntheticPdf, PAGE_LINES } from './fixtures/pdf-fixtures.mjs';
const require=createRequire(import.meta.url);
const { chromium }=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
require('../public_src/vendor/jszip.min.js');
const JSZip=globalThis.JSZip;
const dir=await mkdtemp(join(process.cwd(),'tracedocs-import-'));
const port=Number(process.env.TRACEDOCS_TEST_PORT||41771);
const origin=`http://127.0.0.1:${port}`;
const local=`${origin}/TraceDocs/classic.html`;
const server=spawn(process.execPath,['app.mjs'],{env:{...process.env,PORT:String(port),TYPESAFE_API_KEY:'',TRACEDOCS_DATA_FILE:join(dir,'quota.json'),TRACEDOCS_BASE_PATH:'TraceDocs'},stdio:['ignore','pipe','pipe']});
let browser;
const calls=[], errors=[], consoleErrors=[], stubbedExternal=[];
try {
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Local server did not start')),10000);
    server.stdout.on('data',d=>{if(d.toString().includes('listening')){clearTimeout(timer);resolve();}});
    server.stderr.on('data',d=>process.stderr.write(d));server.on('exit',code=>{clearTimeout(timer);reject(new Error(`server exited ${code}`));});
  });
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE || existsSync('/usr/bin/chromium') ? {executablePath:process.env.CHROMIUM_EXECUTABLE || '/usr/bin/chromium'} : {}),args:['--no-sandbox','--disable-dev-shm-usage','--renderer-process-limit=1']});
  const context=await browser.newContext();
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());calls.push(`${route.request().method()} ${url.pathname}`);
    if(url.origin==='https://fonts.googleapis.com') {stubbedExternal.push(url.origin);return route.fulfill({status:200,contentType:'text/css',body:''});}
    if(url.origin!==origin || url.pathname.endsWith('/api/evaluate') || url.pathname.endsWith('/mcp')) return route.abort();
    return route.continue();
  });
  const page=await context.newPage();
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text());});
  const response=await page.goto(local,{waitUntil:'networkidle'});
  assert.equal(response.status(),200);
  assert.match(response.headers()['content-security-policy'],/script-src 'self'/);
  const count=page.locator('#corpusCount');
  await count.waitFor();
  const input=page.locator('#documentFile');
  const upload=async(name,mime,buffer)=>{
    await input.setInputFiles({name,mimeType:mime,buffer});
    await page.waitForFunction(()=>document.querySelector('#uploadStatus').textContent.startsWith('Structured locally:')||document.querySelector('#uploadStatus').textContent.startsWith('Could not load file:'));
    return page.locator('#uploadStatus').textContent();
  };
  // Wait for the default case before replacing it.
  await page.locator("#loadDemo").click();
  await page.waitForFunction(()=>document.querySelector('#corpusCount').textContent.includes('blocks'));
  const pdfStatus=await upload('page-lines.pdf','application/pdf',syntheticPdf());
  assert.match(pdfStatus,/Structured locally: page-lines.pdf.*4 blocks/);
  let cards=await page.locator('#results .result').allTextContents();
  assert.equal(cards.length,4);
  assert.match(cards[0],/PDF page 1 · lines 1–8.*PAGE_ONE_FIRST_LINE/s);
  assert.match(cards[1],/PDF page 1 · lines 9–10.*PAGE_ONE_LAST_LINE/s);
  assert.match(cards[2],/PDF page 2 · lines 1–3.*PAGE_TWO_FIRST_LINE/s);
  assert.match(cards[3],/PDF page 3 · lines 1–1.*PAGE_THREE_FIRST_LINE/s);
  await page.locator('#results .result').nth(2).getByRole('button',{name:'Inspect block and source'}).click();
  assert.match(await page.locator('#dialogMeta').textContent(),/PDF page 2 · lines 1–3/);
  assert.equal(await page.locator('#sourceText').textContent(),PAGE_LINES[1].join(' '));
  await page.locator('#closeDialog').click();
  assert.equal(await page.locator('#rawLink').isHidden(),true);
  const bad=await upload('invalid.pdf','application/pdf',Buffer.from('not a PDF'));
  assert.match(bad,/Could not load file:/);
  const newPdf=await upload('replacement.pdf','application/pdf',syntheticPdf([['NEW_DOCUMENT_FIRST_LINE']]));
  assert.match(newPdf,/replacement.pdf.*1 blocks/);
  cards=await page.locator('#results .result').allTextContents();
  assert.equal(cards.length,1);assert.match(cards[0],/PDF page 1 · lines 1–1.*NEW_DOCUMENT_FIRST_LINE/s);
  assert.doesNotMatch(cards[0],/PAGE_(ONE|TWO|THREE)/);
  const zip=new JSZip();
  zip.file('word/document.xml',`<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>DOCX_FIRST_HEADING</w:t></w:r></w:p><w:p><w:r><w:t>DOCX_SECOND_PARAGRAPH</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>DOCX_TABLE_CELL</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>`);
  const docxStatus=await upload('local-doc.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document',await zip.generateAsync({type:'nodebuffer'}));
  assert.match(docxStatus,/local-doc.docx.*3 blocks/);
  cards=await page.locator('#results .result').allTextContents();
  assert.match(cards[0],/paragraph 1.*DOCX_FIRST_HEADING/s);
  assert.match(cards[1],/paragraph 2.*DOCX_SECOND_PARAGRAPH/s);
  assert.match(cards[2],/table cell 3.*DOCX_TABLE_CELL/s);
  assert.equal(await page.locator('#exportTrace').isDisabled(),true);
  // Harmless inline-script canary: browser security policy must block it.
  const inlineRan=await page.evaluate(()=>{const script=document.createElement('script');script.textContent='globalThis.__tracedocsCspCanary = true';document.body.appendChild(script);return globalThis.__tracedocsCspCanary===true;});
  assert.equal(inlineRan,false);
  assert.ok(calls.some(x=>x.includes('/vendor/pdf.worker.min.js')),'browser fetched real PDF worker');
  assert.ok(!calls.some(x=>x.includes('/api/evaluate')||x.includes('/mcp')),'no evaluation requests');
  assert.deepEqual(errors,[]);assert.deepEqual(stubbedExternal,[]);
  const unexpected=consoleErrors.filter(x=>!/Content Security Policy|Executing inline script|Failed to load resource.*404/.test(x));
  assert.deepEqual(unexpected,[]);
  console.log(JSON.stringify({browser:browser.version(),pdf:{first_lines:3,blocks:4,source_dialog:true,replacement:true,invalid_recovery:true},docx:{heading:true,paragraph:true,table_cell:true},csp_inline_canary_blocked:true,worker_fetch:true,jev_calls:0,page_errors:errors,console_errors:consoleErrors,stubbed_external_font_stylesheets:stubbedExternal},null,2));
} finally { if(errors.length) console.error({errors,consoleErrors,calls}); await browser?.close();server.kill();await rm(dir,{recursive:true,force:true}); }
