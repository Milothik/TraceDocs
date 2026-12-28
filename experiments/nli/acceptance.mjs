import { writeFile } from 'node:fs/promises';
import { evaluate } from '../../acceptance/run.mjs';
import { createLocalNli } from './adapter.mjs';
import { replayAudit } from '../../public_src/next/index.js';
import assert from 'node:assert/strict';

const [, , assets, output] = process.argv;
const results = {};
for (const name of ['rules','direct','guarded']) {
  const provider = name==='rules' ? undefined : await createLocalNli({assets,guarded:name==='guarded'});
  try {
    const reports = [];
    const result = await evaluate({provider, save:(id,report)=>reports.push(report)});
    const { cases, ...counts } = result;
    for (const r of reports) {
      if (r.coverage.complete) assert.equal((await replayAudit(r)).status,'MATCH');
    }
    const stats = provider?.stats ?? null;
    results[name] = {...counts,stats, rows:cases.map(({caseId,predicted,correct,exact,retrieved,required,
      falseSupport,provider,coverage})=>({caseId,predicted,correct,exact,retrieved,required,falseSupport,provider,coverage}))};
    console.log(name, JSON.stringify({...counts,stats}));
  } finally {provider?.close();}
}
if (output) await writeFile(output,JSON.stringify(results,null,2)+'\n',{flag:'wx'});
