// Run npm run build:site first. Optional TRACEDOCS_SITE_URL must point
// to an extracted copy on the loopback interface. Never test a public host.
import { strict as assert } from 'node:assert';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile,mkdtemp,rm,mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join,resolve,sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium,firefox,webkit } from 'playwright';
import { syntheticPdf } from './fixtures/pdf-fixtures.mjs';
import { replayImpact,reviewPolicyChange } from '../public_src/next/impact.js';
import { checkQueue,makeQueue } from '../public_src/next/queue.js';
import { makeSession } from '../public_src/web/session.js';
import {checkRegister,legacySession} from './register-browser.mjs';
import { example } from '../public_src/web/example.js';
import { createRequire } from 'node:module';
createRequire(import.meta.url)('../public_src/vendor/jszip.min.js');

const dir=await mkdtemp(join(tmpdir(),'tracedocs-site-'));
const engine=process.env.TRACEDOCS_BROWSER??'chromium';
const extract=join(dir,'TraceDocs');
let server,browser,base;
const errors=[],requests=[],violations=[];
const output=process.env.TRACEDOCS_SCREENSHOTS;
const inspect=async(page,name)=>{
  await page.evaluate(()=>document.fonts.ready);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert(overflow<=1,name+' width exceeded by '+overflow);
  const result=await page.evaluate(async()=>{
    const {violations}=await window.axe.run(document,{runOnly:{type:'tag',
      values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
    return violations.map(v=>[v.id,v.impact,v.nodes.slice(0,3).map(n=>n.target),v.nodes[0].failureSummary?.slice(0,160)]);
  });
  if(result.length){violations.push([name,result]);console.error(name,JSON.stringify(result));}
  // Playwright's WebKit screenshot helper injects inline styles. Exercise the
  // real CSP unchanged, including the axe scan, without that helper.
  if(output && engine!=='webkit')await page.screenshot({path:join(output,name+'.png'),caret:'initial'});
  console.log('Checked',name);
};
async function tab(width=1440,height=960){
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.addInitScript({path:'node_modules/axe-core/axe.min.js'});
  await ctx.addInitScript(()=>{
    window.addEventListener('securitypolicyviolation',e=>console.error('CSP violation '+e.violatedDirective));
  });
  ctx.on('page',page=>{
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,130));});
    page.setDefaultTimeout(12000);
  });
  await ctx.route('**/*',route=>{
    const req=route.request(), u=new URL(req.url());
    if(!u.protocol.startsWith('http'))return route.continue();
    if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname)||req.method()!=='GET'||
       u.pathname.includes('/api/')||u.pathname.endsWith('/mcp')||!['','?lang=es','?lang=en'].includes(u.search)){
      errors.push('Unexpected request '+req.method()+' '+u.pathname);
      return route.abort();
    }
    requests.push(u.pathname);
    return route.continue();
  });
  return ctx.newPage();
}
const pick=async(p,i)=>p.locator('.answer-row').nth(i).click();
const view=async(p,name)=>p.locator('[data-view="'+name+'"]').click();
const press=async(p,selector,key)=>{await p.locator(selector).focus();await p.keyboard.press(key);};
const file=async(p,i,name,buffer)=>{
  await p.locator('input[type=file]').nth(i).setInputFiles({name,buffer,mimeType:'application/octet-stream'});
  await p.locator('.editor,.results').waitFor();
};
const load=async(p,hash='')=>{
  const r=await p.goto(base.href+hash);
  assert.equal(r.status(),200);
  assert.equal(await p.locator('meta[http-equiv="Content-Security-Policy"]').count(),1);
  return p;
};
async function download(page,index){
  await page.locator('.results .work-title .primary').click();
  const wait=page.waitForEvent('download');
  await page.locator('.export-item').nth(index).click();
  const d=await wait;
  assert.equal(await d.failure(),null);
  return readFile(await d.path(),'utf8');
}
async function checkComparison(page,lang){
  const report=await reviewPolicyChange(example(lang));
  const queue=await makeQueue(report,report.items.map((_,i)=>({decision:i===1?'escalate':'pending'})));
  const open=()=>press(page,'.compare-queue','Enter');
  const load=buffer=>page.locator('dialog.handoff input[type=file]').setInputFiles({
    name:'queue.json',mimeType:'application/json',buffer});
  await open();
  await load(Buffer.from(JSON.stringify({...queue,unexpected:'private marker'})));
  await page.locator('.handoff .error').waitFor();
  assert.equal(await page.locator('.handoff-row').count(),0);
  assert.doesNotMatch(await page.locator('.handoff').innerText(),/private marker/);
  await load(Buffer.from(JSON.stringify(queue)));
  await page.locator('.handoff-count').waitFor();
  assert.equal(await page.locator('.handoff-row').count(),6);
  assert.equal(await page.locator('.handoff-row.differs').count(),lang==='es'?1:2);
  await inspect(page,'decisions-'+lang);
  await page.locator('.handoff input[type=checkbox]').check();
  assert.equal(await page.locator('.handoff-row').count(),lang==='es'?1:2);
  await page.locator('.handoff-row').filter({hasText:/refund|reembolso/}).click();
  await page.locator('.incoming-note').waitFor();
  assert.match(await page.locator('#statement-title').innerText(),/refund|reembolso/);
  assert.equal(await page.locator('.decision select').inputValue(),'pending');
  assert.match(await page.locator('.incoming-note').innerText(),/specialist|especialista/);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'statement-title');
  const out=JSON.parse(await download(page,2));
  assert.equal(out.rows[1].decision,'pending');
  await open();
  await load(Buffer.alloc(65537));
  await page.locator('.handoff .error').waitFor();
  assert.equal(await page.locator('.handoff-row').count(),6);
  await page.locator('.handoff-clear').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.incoming-note').count(),0);
  if(lang==='en'){
    await pick(page,2);
    assert.equal(await page.locator('.decision textarea').inputValue(),'Review the shifted clause.');
  }
}
async function checkModels(width,lang){
  const page=await tab(width,width===320?720:920);
  try{
    await load(page,'?lang='+lang+'#providers');
    await page.locator('.sample-readout dd').first().waitFor();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'providers');
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
    assert.equal(await page.locator('form,input:not([type=range])').count(),0);
    assert.equal(await page.locator('a.classic-link').count(),2);
    for(const a of await page.locator('a.classic-link').all()){
      assert.equal(await a.getAttribute('href'),'https://noirway.nite.black/TraceDocs/classic.html');
      assert.equal(await a.getAttribute('rel'),'noreferrer noopener');
      assert.equal(await a.locator('svg').count(),1);
    }
    const measurements=['6','120 / 120','78','42'];
    assert.deepEqual(await page.locator('.sample-readout dd').allTextContents(),measurements);
    const model=page.locator('#roadmap-provider'),description=page.locator('#roadmap-description');
    const total=page.locator('.roadmap-total');
    assert.equal(await total.innerText(),'60');
    assert.match(await description.innerText(),/Jev/);
    await inspect(page,'providers-'+lang+'-'+width);
    await model.selectOption('open');
    assert.match(await description.innerText(),/infrastruct|infraestruct/);
    await model.selectOption('openai');
    assert.match(await description.innerText(),/API/);
    await model.focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'roadmap-count');
    await page.keyboard.press('ArrowRight');
    assert.equal(await total.innerText(),'63');
    await inspect(page,'simulator-'+lang+'-'+width);
    const other=lang==='en'?'es':'en';
    await page.locator('.languages [lang="'+other+'"]').click();
    assert.equal(await page.locator('html').getAttribute('lang'),other);
    assert.equal(await model.inputValue(),'openai');
    assert.equal(await total.innerText(),'63');
    for(const [key,value] of [['Home','1'],['End','1000']]){
      for(const field of ['count','units'])await page.locator('#roadmap-'+field).press(key);
      assert.equal(await total.innerText(),value);
    }
    await press(page,'.roadmap-agent a','Enter');
    await page.waitForFunction(()=>document.activeElement.id==='agents');
    await press(page,'.footer a[href="#providers"]','Enter');
    await page.waitForFunction(()=>document.activeElement.id==='providers');
    assert.equal(await model.inputValue(),'openai');
    assert.equal(await total.innerText(),'1000');
    await page.locator('.sample-readout dd').first().waitFor();
    assert.deepEqual(await page.locator('.sample-readout dd').allTextContents(),measurements);
    await page.reload();
    assert.equal(await model.inputValue(),'jev');
    assert.equal(await total.innerText(),'60');
  }finally{await page.context().close();}
}
async function run(){
  if(output)await mkdir(output,{recursive:true});
  if(process.env.TRACEDOCS_SITE_URL){
    base=new URL(process.env.TRACEDOCS_SITE_URL);
    assert(['localhost','127.0.0.1'].includes(base.hostname)&&base.pathname.endsWith('/')&&base.protocol==='http:');
  }else{
    execFileSync(process.execPath,['tools/python3.mjs','scripts/siteground.py','--check','--extract',extract]);
    server=createServer(async(req,res)=>{
      const url=new URL(req.url,'http://localhost');
      const path=resolve(dir,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if(!path.startsWith(extract+sep)){res.writeHead(404).end();return;}
      try{
        const data=await readFile(path);
        const mime=path.endsWith('.html')?'text/html':path.endsWith('.js')?'text/javascript':'text/css';
        res.writeHead(200,{'Content-Type':mime+'; charset=utf-8','X-Content-Type-Options':'nosniff'});
        res.end(data);
      }catch{res.writeHead(404).end();}
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    base=new URL('http://127.0.0.1:'+server.address().port+'/TraceDocs/');
  }
  assert(['chromium','firefox','webkit'].includes(engine));
  browser=await {chromium,firefox,webkit}[engine].launch(engine==='chromium'?
    {executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)}:{});
  console.log('Engine',engine,browser.version());
  for(const lang of ['en','es'])await checkRegister({inspect,load,tab,press},lang);
  if(process.env.TRACEDOCS_CHECK_REGISTER_ONLY==='1'){
    assert.deepEqual(violations,[]);
    assert.deepEqual(errors,[]);
    return;
  }
  for(const lang of ['en','es']){
    const sop=await load(await tab(lang==='en'?1440:390), '?lang='+lang);
    await sop.locator('.hero .primary').click();
    await sop.locator('.detail').waitFor({timeout:15000});
    assert.equal(await sop.locator('.answer-row').count(),4);
    await inspect(sop,'sop-'+lang);
    for(const side of ['before','after']){
      const quote=sop.locator('.'+side+' .quote-link').first();
      assert.match(await quote.innerText(),/2/);
      await quote.click();
      await sop.locator('.pdf-preview .btn').click();
      const canvas=sop.locator('.pdf-surface canvas');
      await canvas.waitFor();
      assert(await canvas.evaluate(c=>{
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        for(let i=0;i<pixels.length;i+=4)if(pixels[i]>240&&pixels[i+2]<205)return true;
        return false;
      }));
      await inspect(sop,'sop-'+lang+'-'+side);
      await sop.keyboard.press('Escape');
    }
    const input=JSON.parse(await download(sop,4));
    const report=JSON.parse(await download(sop,3));
    assert.equal((await replayImpact(input,report)).status,'MATCH');
    for(const [side,n] of [['before','12'],['after','20']]){
      const hit=report.items[0][side].evidence[0];
      assert.equal(hit.page,2);
      assert(hit.quote.includes(n));
      assert.equal(hit.quote,input[side].text.slice(hit.start,hit.end));
    }
    if(output)await (await import('node:fs/promises')).writeFile(join(output,'sop-'+lang+'.json'),JSON.stringify({input,report},null,2)+'\n');
    await sop.locator('.track-review').click();
    await sop.locator('dialog .quiet').click();
    assert.equal(await sop.locator('.detail').count(),1);
    await sop.locator('.track-review').click();
    await sop.locator('dialog .dark').click();
    await sop.locator('.reg-detail').waitFor();
    assert.equal(await sop.locator('.reg-row').count(),4);
    assert.equal(await sop.locator('.reg-last').count(),0);
    assert.equal(new URL(sop.url()).hash,'#register');
    for(const [side,n] of [['before','12'],['after','20']]){
      await sop.locator('.reg-passage.'+side+' .quote-link').first().click();
      assert.match(await sop.locator('.source-body mark').innerText(),new RegExp(n));
      await sop.locator('.pdf-preview .btn').click();
      await sop.locator('.pdf-surface canvas').waitFor();
      await sop.keyboard.press('Escape');
    }
    await sop.goBack();
    await sop.locator('.detail').waitFor();
    assert.equal(await sop.locator('.answer-row').count(),4);
    await sop.context().close();
  }
  for(const width of [1440,768,320])for(const lang of ['en','es'])await checkModels(width,lang);
  const page=await load(await tab());
  await page.locator('.preview-result').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  await inspect(page,'home-en');
  await page.locator('.switch').nth(1).click();
  assert.match(await page.locator('.preview-reason').innerText(),/Check context/);
  await page.locator('.switch').nth(2).click();
  assert.match(await page.locator('.preview-reason').innerText(),/Citation moved/);
  await press(page,'.hero a[href="#demo"]','Enter');
  await page.locator('.detail').waitFor();
  assert.equal(await page.locator('.answer-row').count(),6);
  assert.deepEqual(await page.locator('.compare mark').allTextContents(),['90','30']);
  await inspect(page,'demo-en');
  await press(page,'.after .quote-link','Enter');
  assert.equal(await page.locator('dialog mark').textContent(),'We keep audit logs for 30 days.');
  await inspect(page,'source-en');
  await page.keyboard.press('Escape');
  await pick(page,1);
  assert.match(await page.locator('.condition').innerText(),/Annual subscriptions/);
  await inspect(page,'context-en');
  await pick(page,2);
  assert.match(await page.locator('.move').innerText(),/policy:6.+policy:7/);
  await page.locator('.after .reference').click();
  assert.equal(await page.locator('dialog mark').textContent(),'# Data exports');
  await page.keyboard.press('Escape');
  await view(page,'edits');
  assert.equal(await page.locator('.diff-line').count(),6);
  await inspect(page,'edits-en');
  await view(page,'trail');
  assert.match(await page.locator('.audit-columns').innerText(),/42/);
  await inspect(page,'trail-en');
  await view(page,'answers');
  await page.locator('.decision select').selectOption('revise');
  await page.locator('.decision textarea').fill('Review the shifted clause.');
  const reportText=await download(page,0);
  assert.match(reportText,/Review the shifted clause/);
  const session=await download(page,1);
  const queue=JSON.parse(await download(page,2));
  const machine=JSON.parse(await download(page,3)),input=JSON.parse(await download(page,4));
  assert.equal((await checkQueue(input,queue)).decisions.revise,1);
  assert.doesNotMatch(JSON.stringify(queue),/audit logs|policy:|Review the shifted|Service policy/);
  assert.deepEqual(input,example());
  assert.equal((await replayImpact(input,machine)).status,'MATCH');
  assert(!JSON.stringify(machine).includes('Review the shifted clause'));
  await checkComparison(page,'en');
  await page.locator('.results .work-title .quiet').click();
  await page.locator('.editor').waitFor();
  await inspect(page,'editor-en');
  await page.locator('.run-bar .primary').click();
  await page.locator('.error').waitFor();
  await inspect(page,'error-en');
  await file(page,0,'broken.json',Buffer.from('{}'));
  await page.locator('.error').waitFor();
  const forged=await makeSession({...input,afterDate:'2027-01-03'},machine.reviewId,JSON.parse(session).notes);
  await file(page,0,'mismatch.json',Buffer.from(JSON.stringify(forged)));
  assert.match(await page.locator('.error').innerText(),/could not be verified/);
  await file(page,0,'workspace.json',Buffer.from(session));
  await page.locator('.detail').waitFor();
  await pick(page,2);
  assert.equal(await page.locator('.decision textarea').inputValue(),'Review the shifted clause.');
  assert.equal(await page.locator('.decision select').inputValue(),'revise');
  await page.locator('.results .work-title .primary').click();
  await inspect(page,'export-en');
  await page.keyboard.press('Escape');
  await page.locator('.results .work-title .quiet').click();
  await page.locator('dialog .dark').click();
  await page.locator('#before').waitFor();
  assert.equal(await page.locator('#before').inputValue(),'');
  assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length,document.cookie]),[0,0,'']);
  await file(page,0,'previous.json',await legacySession('en'));
  await page.locator('.results>.condition').waitFor();
  assert.match(await page.locator('.results>.condition').innerText(),/Historical rules/);
  assert.equal(await page.locator('.decision textarea').inputValue(),'Private earlier note');
  await page.locator('.tools button').last().click();
  await page.locator('dialog .dark').click();
  await page.locator('.run-bar .primary').click();
  await page.locator('dialog .dark').click();
  await page.locator('.detail').waitFor();
  assert.equal(await page.locator('.results>.condition').count(),0);
  assert.equal(await page.locator('.decision textarea').inputValue(),'');
  assert.equal(await page.locator('.decision select').inputValue(),'pending');
  await page.context().close();

  const mobile=await load(await tab(390,844),'?lang=es');
  await mobile.locator('.preview-result').waitFor();
  await inspect(mobile,'home-es-mobile');
  await press(mobile,'.menu','Enter');
  await mobile.locator('.links.open').waitFor();
  await mobile.keyboard.press('Escape');
  await mobile.locator('.hero a[href="#demo"]').click();
  await mobile.locator('.detail').waitFor();
  await inspect(mobile,'demo-es-mobile');
  await checkComparison(mobile,'es');
  await mobile.locator('.jump').click();
  await pick(mobile,1);
  assert.match(await mobile.locator('.condition').innerText(),/suscripciones anuales/);
  await mobile.locator('.condition .quote-link').click();
  await inspect(mobile,'source-es-mobile');
  await mobile.keyboard.press('Escape');
  await mobile.locator('.languages button[lang="en"]').click();
  await mobile.getByText('Customers can request a refund within 14 days.',{exact:true}).first().waitFor({state:'attached'});
  await mobile.locator('.languages button[lang="es"]').click();
  await mobile.locator('.results .work-title .quiet').click();
  await mobile.locator('.editor').waitFor();
  await inspect(mobile,'editor-es-mobile');
  for(const w of [320,360,600,768,1024]){
    await mobile.setViewportSize({width:w,height:820});
    assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,'Viewport '+w);
  }
  await mobile.context().close();

  const local=await load(await tab(1280,920),'#review');
  await local.locator('.editor').waitFor();
  await file(local,1,'bad.pdf',Buffer.from('bad file'));
  await local.locator('.error').waitFor();
  await file(local,1,'policy.txt',Buffer.from('One line.\r\nThe period is 30 days.'));
  assert.match(await local.locator('.file-label').first().innerText(),/policy.txt/);
  await local.locator('#before').fill('The period is 30 days.');
  assert.doesNotMatch(await local.locator('.file-label').first().innerText(),/policy.txt/);
  const untrusted='<img src=x onerror=alert(1)> local-sensitive-canary';
  await file(local,2,'policy.md',Buffer.from('The period is 60 days.\n'+untrusted));
  await file(local,3,'list.txt',Buffer.from('The period is 30 days. [policy:1]'));
  await local.locator('.date-field input').first().fill('2026-03-15');
  await local.locator('.date-field input').last().fill('2026-01-01');
  await local.locator('.run-bar .primary').click();
  assert.match(await local.locator('.error').innerText(),/earlier date/);
  await local.locator('.date-field input').last().fill('2026-12-01');
  await local.locator('.run-bar .primary').click();
  await local.locator('.detail').waitFor();
  const uploaded=JSON.parse(await download(local,3));
  assert.equal(uploaded.before.hashScope,'utf8_text');
  assert.equal(uploaded.after.hashScope,'declared_file_bytes');
  await view(local,'edits');
  assert.equal(await local.locator('.diff-line img').count(),0);
  assert((await local.locator('.diff').innerText()).includes(untrusted));
  await local.locator('.panel select').selectOption('unlinked');
  assert.equal(await local.locator('.unlinked').count(),1);
  await local.locator('.tools button').last().click();
  await local.locator('#before').fill(Array(201).fill('The period is 30 days.').join('\n'));
  await local.locator('#statements').fill(Array(100).fill('The period is 30 days.').join('\n'));
  await local.locator('.run-bar .primary').click();
  assert.match(await local.locator('.error').innerText(),/too large/);
  await local.locator('#before').fill(Array(160).fill('Text to check.').join('\n'));
  await local.locator('.run-bar .primary').click();
  await local.locator('.progress-state button').click();
  await local.locator('.editor').waitFor();
  const doc='The new request is routed to support.';
  let pdf;
  if(engine==='chromium'){
    const writer=await local.context().newPage();
    await writer.setContent('<p>Header</p><p style="break-before:page">'+doc+'</p>');
    pdf=await writer.pdf();
    await writer.close();
  }else pdf=syntheticPdf([['Header'],[doc]]);
  const zip=new globalThis.JSZip();
  zip.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'+doc+'</w:t></w:r></w:p></w:body></w:document>');
  await file(local,1,'old.docx',await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
  await file(local,2,'new.pdf',pdf);
  await local.locator('#statements').fill(doc);
  await local.locator('.run-bar .primary').click();
  await local.locator('.detail').waitFor();
  assert.match(await local.locator('.after .quote-link').innerText(),/Page 2/);
  await local.locator('.after .quote-link').click();
  await local.locator('.pdf-preview .btn').click();
  await local.locator('.pdf-surface canvas').waitFor();
  assert.match(await local.locator('.pdf-visual').innerText(),/Highlight follows/);
  assert(await local.locator('.pdf-surface canvas').evaluate(canvas=>{
    const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    for(let i=0;i<data.length;i+=4)if(data[i]>240&&data[i+2]<205)return true;
    return false;
  }));
  await inspect(local,'marked-pdf-en');
  await local.keyboard.press('Escape');
  const src=JSON.parse(await download(local,4));
  const report=JSON.parse(await download(local,3));
  assert.equal((await replayImpact(src,report)).status,'MATCH');
  const studio=await local.locator('.links a').nth(1).getAttribute('href');
  assert(studio.startsWith(base.href));
  const single=await local.context().newPage();
  await single.goto(studio);
  await single.locator('.claim-button').first().waitFor();
  assert.equal(await single.locator('.claim-button').count(),5);
  await local.context().close();
  assert.deepEqual(violations,[]);
  assert.deepEqual(errors,[]);
  assert(!requests.some(r=>r.includes('canary')||r.includes('jev.js')));
  console.log(engine,'passed the packaged bilingual website, replay, imports, cancellation, security and Studio. Static GETs:',requests.length);
}
try{await run();}
finally{
  await browser?.close();
  if(server)server.close();
  await rm(dir,{recursive:true,force:true});
  if(errors.length)console.error(errors);
}
