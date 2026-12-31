import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

// This sample never configures a provider or sends input to a remote host.
// The exposed console output below is safe only for the synthetic fixture.
const input = JSON.parse(await readFile(new URL('./audit-en.json',import.meta.url)));
const client = new Client({ name:'tracedocs-review-example', version:'1.0' });
const transport = new StdioClientTransport({
  command:process.execPath, args:[fileURLToPath(new URL('../server/stdio.mjs',import.meta.url))],
  env:{ TRACEDOCS_NEXT_JEV_API_KEY:'', TRACEDOCS_NEXT_JEV_MAX_CALLS:'0' }
});
async function call(name,args) {
  const result = await client.callTool({name,arguments:args});
  if (result.isError || !result.structuredContent) throw Error('Tool failed: '+name);
  return result.structuredContent;
}
let handle;
try {
  await client.connect(transport);
  const task = {...input,provider:'local',model:'local-rules-1.1',mode:'audit',retain:true};
  const plan = await call('estimate_evaluation_cost',task);
  assert.equal(plan.pairs,100);
  assert.equal(plan.proposal.status,'AVAILABLE');
  assert.equal(plan.proposal.profile.recipient,'this_process');
  assert.equal(plan.proposal.remoteCallCeiling,0);
  assert.equal(plan.proposal.retentionMinutes,15);
  const audit = await call('verify_answer',{...task,acceptedPlan:plan.proposal.planId,idempotencyKey:randomUUID()});
  handle = audit.handle;
  assert.equal(audit.runReceipt.planId,plan.proposal.planId);
  assert.equal(audit.runReceipt.auditId,audit.auditId);
  assert.equal(audit.runReceipt.remoteAttempts,0);
  assert(handle && audit.coverage.complete);
  const [first,,,,last] = audit.claims;
  assert.equal(first.status,'CONTRADICTED');
  assert.equal(last.status,'SUPPORTED');
  assert.equal(last.citationChecks[0].status,'UNSUPPORTED');
  const page = await call('read_audit',{handle,section:'evidence',claimId:first.id,limit:1});
  assert.equal(page.auditId,audit.auditId);
  const link = page.items[0];
  const source = await call('get_source_fragment',{handle,fragmentId:link.fragmentId});
  assert.equal(link.version,source.version);
  assert.equal(source.text.slice(link.start-source.start,link.end-source.start),link.quote);
  console.log(JSON.stringify({protocol:client.getNegotiatedProtocolVersion(),pairs:plan.pairs,
    status:first.status,claim:first.text,quote:link.quote,location:source.id,
    also:{status:last.status,citation:last.citationChecks[0].status}},null,2));
} finally {
  try { if (handle) await call('forget_audit',{handle}); }
  finally { await client.close(); }
}
