import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {example} from '../public_src/web/example.js';
import {makeSession} from '../public_src/web/session.js';
import {reviewPolicyChange,previousRule} from '../public_src/next/impact.js';
import {openRegister} from '../public_src/next/registry.js';
import {registerGraph} from '../public_src/next/registry-graph.js';
import {syntheticPdf} from './fixtures/pdf-fixtures.mjs';

async function download(page,target){
  const download=page.waitForEvent('download');
  await target.click();
  const file=await download;
  assert.match(file.suggestedFilename(),/^tracedocs-\d{3}-[0-9a-f]{12}(-graph|\.tracedocs)\.json$/);
  return JSON.parse(await readFile(await file.path(),'utf8'));
}
export async function legacySession(lang){
  const input=example(lang);
  const old=await reviewPolicyChange(input,{rule:previousRule});
  const session=await makeSession(input,old.reviewId,input.claims.map(()=>({decision:'revise',note:'Private earlier note'})));
  return Buffer.from(JSON.stringify(session));
}
const upload=(page,index,buffer)=>page.locator('dialog input[type=file]').nth(index).setInputFiles({
  name:'session.json',mimeType:'application/json',buffer});
const step=(p,seq)=>p.waitForFunction(n=>document.querySelector('.reg-timeline')?.value===String(n)&&
  !!document.querySelector('.reg-detail'),seq);
async function fill(page,fields){
  // The keyboard has a single focus. Serialize text entry across controls.
  for(const [field,text] of Object.entries(fields))await page.locator('[name="'+field+'"]').fill(text);
}

async function customRegister(p,inspect){
  await p.locator('.reg-files').click();
  await p.locator('dialog .export-item').nth(1).click();
  const text='The permit lasts 60 days.';
  await fill(p,{name:'Permits',asOf:'2025-01-01',statement:text});
  const loadPDF=async(days)=>{
    await p.locator('.reg-form input[type=file]').setInputFiles({
      name:'revision-'+days+'.pdf',mimeType:'application/pdf',
      buffer:syntheticPdf([['The permit lasts '+days+' days.']])
    });
    await p.waitForFunction(count=>document.querySelector('textarea[name=text]')?.value.includes(count+' days.'),days);
  };
  await loadPDF(60);
  await inspect(p,'register-start');
  await p.locator('.reg-form .primary').click();
  await step(p,1);
  assert.equal(await p.locator('.reg-row').count(),1);
  await p.locator('.reg-add').click();
  await fill(p,{entryId:'ANSWER-02',statement:text});
  await p.locator('dialog select').selectOption('answer');
  await p.locator('dialog [value="REQ-01"]').check();
  await p.locator('.reg-form .primary').click();
  await step(p,2);
  assert.equal(await p.locator('.reg-step').count(),2);
  await p.locator('.reg-update').click();
  await fill(p,{asOf:'2025-02-01'});
  await loadPDF(20);
  await p.locator('.reg-form .primary').click();
  await step(p,3);
  assert.deepEqual(await p.locator('.reg-passage mark').allTextContents(),['60','20']);
  for(const [side,n] of [['before','60'],['after','20']]){
    await p.locator('.'+side+' .quote-link').first().click();
    assert.equal(await p.locator('.source-body mark').textContent(),text.replace('60',n));
    await p.locator('.pdf-preview .btn').click();
    await p.locator('.pdf-surface canvas').waitFor();
    await p.keyboard.press('Escape');
  }
  await p.locator('.reg-update').click();
  await p.locator('dialog select').selectOption('+new');
  await fill(p,{documentId:'COPY','source-name':'Source B',text:'Distribution requires a valid permit.'});
  await p.locator('.reg-form .primary').click();
  await step(p,4);
  await p.locator('.reg-update').click();
  await p.locator('dialog select').selectOption('+date');
  await fill(p,{asOf:'2025-03-01'});
  await p.locator('.reg-form .primary').click();
  await step(p,5);
  const saved=await download(p,p.locator('.reg-save'));
  const {view}=await openRegister(saved);
  assert.equal(view.documents.size,2);
  assert.equal(view.asOf,'2025-03-01');
  assert.equal(view.entries.get('ANSWER-02').kind,'answer');
  assert.deepEqual(view.entries.get('ANSWER-02').dependsOn,['REQ-01']);
  assert.doesNotMatch(JSON.stringify(saved),/%PDF|base64,/);
}

export async function checkRegister({inspect,load,tab,press},lang){
  const es=lang==='es';
  const p=await load(await tab(es?390:1440,es?844:1080),'?lang='+lang+'#register');
  try{
    await step(p,3);
    const files=()=>press(p,'.reg-files','Enter');
    assert.equal(await p.locator('.reg-row').count(),5);
    assert.equal(await p.locator('.reg-row .ok').count(),1);
    assert.doesNotMatch(await p.locator('.register').innerText(),/false|undefined|NaN/);
    assert.deepEqual(await p.locator('.reg-passage mark').allTextContents(),['12','20']);
    await inspect(p,'register-'+lang);
    await press(p,'.reg-step[data-entry="BOT-02"]','Enter');
    assert.equal(await p.locator('.reg-notice').count(),1);
    assert.equal(await p.locator('.reg-detail .after .SUPPORTED').count(),1);
    await inspect(p,'register-chain-'+lang);
    await press(p,'.reg-decide','Enter');
    assert.equal(await p.locator('dialog option[value=retain]').count(),0);
    await inspect(p,'register-blocked-'+lang);
    await p.keyboard.press('Escape');
    await press(p,'.reg-cause','Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'reg-statement');
    await press(p,'.reg-passage.after .quote-link','Enter');
    assert.match(await p.locator('.source-body mark').innerText(),/20/);
    await p.keyboard.press('Escape');
    if(es){
      await p.locator('.reg-select').selectOption('LOG-03');
      assert.equal(await p.locator('.reg-detail .ok').count(),1);
      await p.locator('.reg-select').selectOption('SPEC-17');
    }else{
      await p.locator('.reg-filter').selectOption('stale');
      assert.equal(await p.locator('.reg-row').count(),4);
    }
    await p.locator('.reg-timeline').selectOption('2');
    await step(p,2);
    assert.equal(await p.locator('.reg-row .ok').count(),5);
    assert.equal(await p.locator('.reg-edit,.reg-add,.reg-update,.reg-decide').count(),0);
    await inspect(p,'register-earlier-'+lang);
    await p.locator('.reg-sources').click();
    assert.equal(await p.locator('dialog .raw-version').count(),5);
    assert.equal(await p.locator('dialog .raw-version button').count(),0);
    await p.keyboard.press('Escape');
    await p.locator('.reg-timeline').selectOption('3');
    await step(p,3);
    const original=await download(p,p.locator('.reg-save'));
    const {view}=await openRegister(original);
    await files();
    const graph=await download(p,p.locator('dialog .export-item').nth(3));
    assert.deepEqual(graph,registerGraph(view));
    await p.locator('.reg-edit').click();
    const revised=view.entries.get('SPEC-17').statement.replace('12','20');
    await fill(p,{statement:revised});
    await inspect(p,'register-edit-'+lang);
    await p.locator('.reg-form .primary').click();
    await step(p,4);
    await p.locator('.reg-decide').click();
    await p.locator('dialog select').selectOption('retain');
    await fill(p,{actor:'Local QA',note:'Rechecked <b>20</b> parts.'});
    await p.locator('.reg-form .primary').click();
    await step(p,5);
    assert.equal(await p.locator('.reg-row .ok').count(),2);
    await p.locator('.reg-last summary').click();
    assert.match(await p.locator('.reg-last').innerText(),/<b>20<\/b>/);
    assert.equal(await p.locator('.reg-last b').count(),0);
    const saved=await download(p,p.locator('.reg-save'));
    assert.equal((await openRegister(saved)).view.rows.get('BOT-02').stale,true);
    await files();
    await p.locator('dialog .export-item').last().click();
    await p.locator('.reg-empty').waitFor();
    await files();
    await upload(p,0,Buffer.from(JSON.stringify({...saved,head:original.head})));
    await p.locator('.error').waitFor();
    assert.equal(await p.locator('.reg-row').count(),0);
    await files();
    await upload(p,0,Buffer.from(JSON.stringify(saved)));
    await step(p,5);
    assert.equal(await p.locator('#reg-statement').innerText(),revised);
    await files();
    await upload(p,1,await legacySession(lang));
    await step(p,2);
    assert.equal(await p.locator('.reg-row').count(),6);
    assert.equal(await p.locator('.reg-last,.reg-row .ok').count(),0);
    assert.doesNotMatch(JSON.stringify(await download(p,p.locator('.reg-save'))),/Private earlier note|Local QA/);
    if(!es)await customRegister(p,inspect);
    await p.setViewportSize({width:320,height:760});
    await inspect(p,'register-narrow-'+lang);
  }finally{await p.context().close();}
}
