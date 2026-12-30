import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {sop} from '../../public_src/web/sop.js';
import {replayImpact} from '../../public_src/next/impact.js';
import {lineGuard} from './guard.mjs';

const read=name=>readFile(new URL('./demo/'+name,import.meta.url));
for(const lang of ['en','es']){
  const sample=sop(lang);
  const {input,report}=JSON.parse(await read('sop-'+lang+'.json'));
  assert.deepEqual(input.claims,sample.claims);
  assert.equal((await replayImpact(input,report)).status,'MATCH');
  assert.equal(report.automaticApproval,false);
  assert.equal(lineGuard(input,report).flags.length,0);
  for(const [side,count] of [['before','12'],['after','20']]){
    const file=sample[side];
    const pdf=await read(lang+'-'+file.name);
    assert.deepEqual(pdf,Buffer.from(await file.arrayBuffer()));
    assert.equal(input[side].sha256,createHash('sha256').update(pdf).digest('hex'));
    assert.equal(input[side+'Date'],sample[side+'Date']);
    const hit=report.items[0][side].evidence[0];
    assert.equal(hit.page,2);
    assert.equal(hit.quote,input[side].text.slice(hit.start,hit.end));
    assert(hit.quote.includes(count));
    assert(pdf.toString('latin1').includes('('+hit.quote+') Tj'));
  }
  console.log(lang,'both PDF hashes, dates, source text and replay verified',report.reviewId);
}
