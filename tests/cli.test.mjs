import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const run=(args,input='') => spawnSync(process.execPath,['scripts/tracedocs.mjs',...args],{input,encoding:'utf8'});
function success(args,input) {
  const result=run(args,input);
  assert.equal(result.status,0,result.stderr);
  return result.stdout;
}

test('standalone JSON CLI can audit, export and replay a real example without server or network',()=>{
  const input=success(['demo','en']);
  const report=success(['audit'],input);
  assert.equal(JSON.parse(success(['replay'],report)).status,'MATCH');
  assert.equal(JSON.parse(success(['estimate'],input)).pairs,100);
  const receipt=success(['receipt','c1'],report);
  assert.equal(JSON.parse(success(['check'],receipt)).sourcesComplete,false);
  assert.equal(JSON.parse(receipt).claim.status,'CONTRADICTED');
  assert.ok(JSON.parse(success(['review','c4'],report)).every(c=>!c.relation));
  assert.ok(JSON.parse(success(['annotations'],report)).length>0);
  assert.equal(run(['check'],receipt.replace('90 days','95 days')).status,2);
});
test('CLI never reflects malformed JSON or enables remote providers from untrusted input',()=>{
  const invalid=run(['audit'],'<sensitive text>');
  assert.equal(invalid.status,2);
  assert.doesNotMatch(invalid.stderr,/sensitive text/);
  const data=JSON.parse(success(['demo','es']));
  assert.equal(run(['audit'],JSON.stringify({...data,provider:'jev'})).status,2);
});

test('CLI rejects a report with undeclared data before projecting a receipt',()=>{
  const report=JSON.parse(success(['audit'],success(['demo','en'])));
  report.claims[0].privateNote='unrelated contents';
  const out=run(['receipt','c1'],JSON.stringify(report));
  assert.equal(out.status,2);
  assert.equal(out.stdout,'');
  assert.doesNotMatch(out.stderr,/unrelated contents/);
});
