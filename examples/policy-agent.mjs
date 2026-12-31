// Read the bilingual sample, ask the local MCP server for its bounded
// summary and independently re-run the full review before using its IDs.
// The two synthetic documents go to the local stdio child. Stdout has only
// a decision queue with ordinals, categories and digests.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { reviewPolicyChange } from '../public_src/next/impact.js';
import { makeQueue } from '../public_src/next/queue.js';
import { impactSummary,compactImpact } from '../server/impact.mjs';

const language=process.argv[2]??'en';
if(!['en','es'].includes(language)||process.argv.length>3)throw new Error('Choose en or es');
const input=JSON.parse(await readFile(new URL('./policy-change-'+language+'.json',import.meta.url),'utf8'));
const client=new Client({name:'tracedocs-policy-example',version:'1.0'});
try{
  await client.connect(new StdioClientTransport({
    command:process.execPath,args:[fileURLToPath(new URL('../server/stdio.mjs',import.meta.url))],
    env:{TRACEDOCS_NEXT_JEV_API_KEY:'',TRACEDOCS_NEXT_JEV_MAX_CALLS:'0',TYPESAFE_API_KEY:''}
  }));
  const r=await client.callTool({name:'review_policy_change',arguments:input});
  if(r.isError || !r.structuredContent)throw new Error('No review');
  const summary=impactSummary.parse(r.structuredContent);
  const local=await reviewPolicyChange(input);
  const expected=impactSummary.parse(compactImpact(local));
  if(!isDeepStrictEqual(summary,expected)||summary.automaticApproval!==false)throw new Error('Review mismatch');
  for(const item of summary.items){
    for(const side of ['before','after']){
      const finding=item[side];
      if(!finding.coverage.complete)throw new Error('Incomplete review');
      for(const q of [...finding.evidence,...finding.context]){
        if(q.version!==summary[side].documents[0].version || input[side].text.slice(q.start,q.end)!==q.quote)
          throw new Error('Check the original source');
      }
    }
  }
  // Even an unchanged claim still needs a human decision.
  const queue=await makeQueue(local,local.items.map(()=>({decision:'pending'})));
  process.stdout.write(JSON.stringify(queue,null,2)+'\n');
}catch{
  console.error('Policy review failed. Inspect the sources and server version locally.');
  process.exitCode=2;
}finally{await client.close();}
