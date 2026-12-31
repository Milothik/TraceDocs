import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { verifyReceipt } from '../public_src/next/index.js';

// Only a loopback URL and synthetic data. Never print the private handle.
const port = Number(process.env.PORT ?? 3000);
assert(Number.isInteger(port) && port > 0 && port < 65536);
const root = 'http://127.0.0.1:'+port+'/TraceDocs/api/next/';
const fixture = JSON.parse(await readFile(new URL('./audit-en.json',import.meta.url)));
async function post(operation,body,accept='application/json') {
  const response = await fetch(root+operation,{method:'POST',redirect:'error',headers:{
    'content-type':'application/json',accept,
    ...(process.env.TRACEDOCS_TOKEN?{authorization:'Bearer '+process.env.TRACEDOCS_TOKEN}:{})
  },body:JSON.stringify(body)});
  if (!response.ok) throw Error(operation+' failed with HTTP '+response.status);
  return response;
}
let handle;
try {
  const response = await post('verify_answer',{...fixture,retain:true},'application/x-ndjson');
  let buffer='',events=0;
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    buffer += chunk;
    let end;
    while ((end=buffer.indexOf('\n'))>=0) {
      const row = JSON.parse(buffer.slice(0,end));
      buffer = buffer.slice(end+1);
      if (row.type==='progress') events++;
      if (row.type==='error') throw Error(row.code);
      if (row.type==='result') handle = row.output.handle;
    }
  }
  assert(handle && events && !buffer);
  const slip = await (await post('export_audit',{handle,format:'receipt',claimId:'c1'})).json();
  const checked = await verifyReceipt(slip,fixture.documents);
  assert.equal(checked.evidenceRangesChecked,1);
  assert(checked.sourcesComplete);
  console.log(JSON.stringify({events,checked},null,2));
} finally {
  if (handle) await post('forget_audit',{handle});
}
