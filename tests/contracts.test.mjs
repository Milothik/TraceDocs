import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import Ajv2020 from 'ajv/dist/2020.js';
import { audit, receipt, annotations, sectionItems } from '../server/artifacts.mjs';
import { createService } from '../server/service.mjs';
import { reviewPolicyChange } from '../public_src/next/impact.js';
import { createNextHTTP } from '../server/http.mjs';
import { makeReceipt, verifyAnswer, createEvaluationCache, toAnnotations } from '../public_src/next/index.js';

const read = file => JSON.parse(readFileSync(new URL('../'+file,import.meta.url)));
const ajv = new Ajv2020({strict:false,validateFormats:false});
const compile = file => ajv.compile(read('schemas/'+file+'.schema.json'));
const validate = {audit:compile('audit'),receipt:compile('receipt'),annotations:compile('annotations'),
  request:compile('export-request')};
const contracts = read('schemas/tools.json');
const fixture = read('examples/audit-en.json');
const text = '☕ Café.\nThe deadline is 90 days.';
const doc = {id:'p',name:'Policy',text};
const base = {documents:[doc],answer:'The deadline is 30 days. [p:2]'};
function matches(validator,payload) {
  assert.equal(validator(payload),true,JSON.stringify(validator.errors));
}

test('published JSON Schemas match code and compile independently',()=>{
  execFileSync(process.execPath,[new URL('../scripts/schemas.mjs',import.meta.url).pathname,'--check']);
  for (const {inputSchema,outputSchema} of Object.values(contracts)) {
    ajv.compile(inputSchema);
    ajv.compile(outputSchema);
  }
  const input = ajv.compile(contracts.verify_answer.inputSchema);
  assert(!input({documents:[doc]}));
  assert(!input({...base,claims:[{text:'duplicate'}]}));
  assert(!input({...base,provider:'jev'}));
  assert(!input({...base,provider:'jev',maxCalls:121}));
  matches(input,{...base,provider:'jev',maxCalls:1});
  assert(!ajv.compile(contracts.read_audit.inputSchema)({section:'review',handle:'a'.repeat(48)}));
});

test('schema and Zod admit real audit modes, geometry, abstention, partial runs, cache and Unicode exports',async()=>{
  const cache=createEvaluationCache();
  const lines=Array.from({length:27},(_,i)=>'Fact number '+i+'.').join('\n');
  const layout = {start:0,end:7,page:1,paragraph:1,section:'☕',rects:[{x:0,y:.5,width:.4,height:.3}]};
  const withSpans={documents:[{...doc,spans:[layout],derivedFrom:['other'],warnings:['layout'],
    sha256:'b'.repeat(64),validFrom:'1999-01-01'}],claims:[{text:'☕ Café.',kind:'quote'}],asOf:'2025-01-01'};
  for (const input of [fixture,withSpans,{...base,cache},{...base,cache},{...base,maxCalls:0},
    {...base,mode:'fast',documents:[{...doc,text:lines}]},
    {...base,mode:'balanced',maxCalls:0,documents:[{...doc,text:lines}]},
    {...base,mode:'exhaustive',answer:'Is this supported?'},
    {...base,provider:{id:'fixture',version:'1',evaluate:()=>({relation:'SUPPORTS',choice:'x',scores:{feature:.54},tokens:7})}}]) {
    const report=await verifyAnswer(input);
    const slip=await makeReceipt(report,'c1');
    const notes=await toAnnotations(report,{context:3});
    for (const [name,shape,value] of [['audit',audit,report],['receipt',receipt,slip],['annotations',annotations,notes]]) {
      matches(validate[name],value);
      assert.deepEqual(shape.parse(value),value);
    }
    assert(!validate.audit({...report,unexpected:true}));
    assert(!validate.receipt({...slip,calibrated:true}));
    slip.documents[0].text='content';
    assert(!validate.receipt(slip));
    if (notes.length) {
      notes[0].target.selector[1].start=-1;
      assert(!validate.annotations(notes));
    }
  }
});

test('all eight operations and ten page variants obey the standalone schemas',async t=>{
  const service=createService(),ctx={principal:'test'};
  t.after(()=>service.close());
  async function run(name,args) {
    const {inputSchema,outputSchema}=contracts[name];
    matches(ajv.compile(inputSchema),args);
    const output=await service.execute(name,args,ctx);
    matches(ajv.compile(outputSchema),output);
    return output;
  }
  await run('inspect_collection',{documents:fixture.documents});
  await run('compare_documents',{before:fixture.documents[0],after:fixture.documents[1]});
  for(const lang of ['en','es']){
    const request=read('examples/policy-change-'+lang+'.json');
    const result=await run('review_policy_change',request);
    const full=await reviewPolicyChange(request);
    matches(compile('impact'),full);
    assert.equal(result.reviewId,full.reviewId);
    assert.equal(result.excerptLimit,1);
    assert.equal(result.schema,'tracedocs.impact-summary.v1');
    assert.equal(result.items[2].moves[0].to,'policy:7');
    assert(!('text' in result.after.documents[0]));
    await assert.rejects(run('review_policy_change',{...request,provider:'jev'}));
  }
  await run('estimate_evaluation_cost',fixture);
  const {handle}=await run('verify_answer',{...fixture,retain:true});
  await run('get_source_fragment',{handle,fragmentId:'guide:1'});
  for(const section of Object.keys(sectionItems)){
    const page=await run('read_audit',{handle,section,...(section==='review'?{claimId:'c4',ranking:'olfi'}:{})});
    assert(!ajv.compile(contracts.read_audit.outputSchema)({...page,items:[{secret:true}]}));
  }
  await run('forget_audit',{handle});
});

test('explicit invalid or ambiguous export requests can never fall through to a full audit',async t=>{
  const http=createNextHTTP();
  t.after(()=>http.close());
  const post=async(path,data)=>http.fetch(new Request('http://localhost/api/next/'+path,
    {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}),'127.0.0.1');
  const {handle}=await (await post('verify_answer',{...base,retain:true})).json();
  for (const params of [{format:''},{format:null},{format:false},{claimId:'c1'},{format:'receipt'},
    {format:'json',claimId:'c1'},{format:'annotations',scope:'one'},{formatt:'receipt'}]) {
    const input={handle,...params};
    assert(!validate.request(input));
    const r=await post('export_audit',input);
    assert.equal(r.status,400);
    assert.deepEqual(await r.json(),{error:'INVALID_EXPORT'});
  }
  const request={handle,format:'receipt',claimId:'c1'};
  matches(validate.request,request);
  const slip=await (await post('export_audit',request)).json();
  matches(validate.receipt,slip);
  assert(!JSON.stringify(slip).includes('Café'));
});
