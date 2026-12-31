// Real SDK client, local stdio transport, synthetic file, no remote access.
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {fileURLToPath} from 'node:url';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {registerExample} from '../public_src/next/registry-demo.js';
import {storeAt} from '../server/register/store.mjs';

const lang=process.argv[2]??'en';
assert(['en','es'].includes(lang));
const dir=await mkdtemp(join(tmpdir(),'tracedocs-agent-'));
const file=join(dir,'sample.tracedocs.json');
const client=new Client({name:'tracedocs-register-example',version:'1.0'});
try{
  const {journal}=await registerExample(lang);
  await storeAt(file).create(journal);
  await client.connect(new StdioClientTransport({command:process.execPath,env:{},
    args:[fileURLToPath(new URL('../server/register/stdio.mjs',import.meta.url)),'--file',file]}));
  const call=async(name,args)=>{
    const result=await client.callTool({name,arguments:args});
    assert(!result.isError&&result.structuredContent?.automaticApproval===false);
    return result.structuredContent;
  };
  const page=await call('get_change_impact',{filter:'stale'});
  const expectedHead=page.latestHead;
  const item=await call('check_validity',{expectedHead,id:'BOT-02',asOf:'2026-09-01'});
  assert.equal(item.validity,'STALE');
  assert.equal(item.item.status,'SUPPORTED');
  const cause=item.causePath.at(-1);
  const event=item.item.change.sequence;
  const select=side=>call('read_dependency',{expectedHead,id:cause,side,kind:'evidence',at:event});
  const old=await select('before'),updated=await select('after');
  assert.equal(updated.source.relation,'CONTRADICTS');
  assert.notEqual(old.source.version,updated.source.version);
  console.log(JSON.stringify({fixture:true,head:expectedHead,counts:page.counts,
    status:item.item.status,validity:item.validity,path:item.causePath,earlier:old.source,current:updated.source,
    automaticApproval:false},null,2));
}finally{
  await client.close();
  await rm(dir,{recursive:true,force:true});
}
