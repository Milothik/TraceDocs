import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

async function exercise(transport, mode = 'auto') {
  const client=new Client({name:'tracedocs-interop',version:'1.0'},{versionNegotiation:{mode}});
  try {
    await client.connect(transport);
    const version=client.getNegotiatedProtocolVersion();
    console.log('Official MCP client', transport.constructor.name, version, client.getServerVersion()?.name);
    assert.equal(client.getServerVersion().name,'tracedocs-next');
    const {tools}=await client.listTools();
    assert.equal(tools.length,8);
    for(const entry of tools) {
      assert(entry.inputSchema?.properties);
      assert(entry.outputSchema?.properties);
    }
    const call=async(name,args)=>{
      const r=await client.callTool({name,arguments:args});
      assert(!r.isError,JSON.stringify(r.content).slice(0,200));
      return r.structuredContent;
    };
    const documents=[{id:'one',name:'Report',text:'Approved for 14 days.\nNot public.'}];
    const impact=await call('review_policy_change',{before:{text:'Returns are available.'},
      after:{text:'Returns are available.\nThis does not apply to opened items.'},
      claims:['Returns are available. [policy:1]']});
    assert.equal(impact.automaticApproval,false);
    assert.equal(impact.items[0].category,'CONTEXT');
    assert.equal(impact.items[0].after.context[0].relation,null);
    assert.equal(impact.items[0].after.context[0].line,2);
    assert(!('handle' in impact));
    const c=await call('inspect_collection',{documents,limit:1});
    assert.equal(c.next,1);
    const task={documents,answer:'Approved for 14 days. [one:1]',provider:'local',model:'local-rules-1.1'};
    const preflight=await call('estimate_evaluation_cost',task);
    assert.equal(preflight.proposal.remoteCallCeiling,0);
    const run={...task,acceptedPlan:preflight.proposal.planId,idempotencyKey:randomUUID()};
    const planned=await call('verify_answer',run);
    assert.equal(planned.runReceipt.planId,preflight.proposal.planId);
    assert.equal(planned.runReceipt.attempts,2);
    const duplicate=await client.callTool({name:'verify_answer',arguments:run});
    assert.equal(duplicate.isError,true);
    assert.equal(duplicate.content[0].text,'DUPLICATE_REQUEST');
    const r=await call('verify_answer',{documents,answer:'Approved for 14 days. [one:1]',retain:true});
    assert.equal(planned.auditId,r.auditId);
    assert.equal(r.claims[0].status,'SUPPORTED');
    const review=await call('read_audit',{handle:r.handle,claimId:'c1',section:'review',ranking:'olfi',reviewLimit:5});
    assert.equal(review.review.adjudication,'NOT_EVALUATED');
    assert.equal(review.review.method,'olfi');
    assert.ok(review.items.every(i=>i.relation===null));
    const document=await call('get_source_fragment',{handle:r.handle,fragmentId:'one:1'});
    assert.equal(document.text,'Approved for 14 days.');
    const graph=await call('read_audit',{handle:r.handle,section:'edges'});
    assert(graph.items.some(e=>e.type==='SUPPORTS'));
    await call('forget_audit',{handle:r.handle});
    const result=await client.callTool({name:'get_source_fragment',arguments:{handle:r.handle,fragmentId:'one:1'}});
    assert.equal(result.isError,true);
    return version;
  } finally { await client.close(); }
}

test('official SDK interoperates with the Node Streamable HTTP endpoint', {timeout:30000}, async t=>{
  const server=spawn(process.execPath,['app.mjs'],{env:{...process.env,PORT:'0',TRACEDOCS_HOST:'127.0.0.1',
    TYPESAFE_API_KEY:'',TRACEDOCS_BASE_PATH:'TraceDocs',TRACEDOCS_TOKEN:''},stdio:['ignore','pipe','inherit']});
  t.after(()=>server.kill());
  const port=await new Promise((ok,fail)=>{
    server.once('exit',()=>fail(Error('server stopped')));
    server.stdout.on('data',bytes=>{const m=String(bytes).match(/listening on (\d+)/);if(m)ok(m[1]);});
  });
  const url=new URL('http://127.0.0.1:'+port+'/TraceDocs/mcp/next');
  const version=await exercise(new StreamableHTTPClientTransport(url));
  assert.equal(version,'2026-07-28');
  assert.equal(await exercise(new StreamableHTTPClientTransport(url), 'legacy'), '2025-11-25');
  const bad=await fetch(url,{method:'POST',headers:{origin:'https://other.invalid','content-type':'application/json'},body:'{}'});
  assert.equal(bad.status,403);
});

test('official SDK interoperates with stdio', {timeout:30000}, async()=>{
  const version=await exercise(new StdioClientTransport({command:process.execPath,args:['server/stdio.mjs']}));
  assert.equal(version,'2026-07-28');
});
