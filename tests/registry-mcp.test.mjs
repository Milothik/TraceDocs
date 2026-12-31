import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import {registerExample} from '../public_src/next/registry-demo.js';
import {storeAt} from '../server/register/store.mjs';
import {registerTools} from '../server/register/contracts.mjs';

async function setup(t){
  const dir=await mkdtemp(join(tmpdir(),'tracedocs-stdio-'));
  const file=join(dir,'sample.tracedocs.json'),clients=[];
  t.after(async()=>{
    for(const c of clients)await c.close();
    await rm(dir,{recursive:true,force:true});
  });
  const {journal}=await registerExample();
  const store=storeAt(file);
  await store.create(journal);
  async function connect(writable=false){
    const c=new Client({name:'register-tests',version:'1'});
    clients.push(c);
    await c.connect(new StdioClientTransport({command:process.execPath,env:{},
      args:['server/register/stdio.mjs','--file',file,...(writable?['--allow-add']:[])]}));
    return c;
  }
  return {journal,store,connect};
}

const call=(client,name,args={})=>client.callTool({name,arguments:args});
async function success(client,name,args){
  const r=await call(client,name,args);
  assert(!r.isError,r.content?.[0]?.text?.slice(0,120));
  const result=registerTools[name].output.parse(r.structuredContent);
  assert.deepEqual(JSON.parse(r.content[0].text),result);
  assert.equal(result.automaticApproval,false);
  return result;
}

test('real SDK exposes three bounded read tools and one explicit historical path',{timeout:60000},async t=>{
  const {journal,connect}=await setup(t);
  const client=await connect();
  const tools=(await client.listTools()).tools;
  assert.deepEqual(tools.map(t=>t.name).sort(),['check_validity','get_change_impact','read_dependency']);
  assert(tools.every(t=>t.annotations.readOnlyHint&&!t.annotations.openWorldHint));
  const page=await success(client,'get_change_impact',{filter:'stale',limit:2});
  const expectedHead=page.latestHead;
  assert.equal(expectedHead,journal.head);
  assert.doesNotMatch(JSON.stringify(page),/Fictional|parts per batch|simulated|statement|quote/i);
  assert((await call(client,'get_change_impact',{offset:2})).isError);
  const second=await success(client,'get_change_impact',{expectedHead,offset:page.nextOffset,limit:2,filter:'stale'});
  assert.equal(second.nextOffset,null);
  assert.equal(new Set([...page.items,...second.items].map(i=>i.id)).size,4);
  const current=await success(client,'check_validity',{expectedHead,id:'BOT-02',asOf:'2026-09-01'});
  assert.equal(current.validity,'STALE');
  assert.equal(current.item.status,'SUPPORTED');
  assert.equal(current.causePath.at(-1),'SPEC-17');
  const previous=await success(client,'check_validity',{id:'BOT-02',at:2,expectedHead,asOf:'2026-03-01'});
  assert.equal(previous.validity,'REVIEW_RECORDED');
  assert.equal(previous.head,journal.events[1].head);
  const request={id:'SPEC-17',at:3,expectedHead,kind:'evidence',side:'after'};
  const passage=await success(client,'read_dependency',request);
  assert.equal(passage.source.relation,'CONTRADICTS');
  assert.match(passage.source.quote,/20 parts/u);
  assert((await call(client,'read_dependency',{...request,index:2})).isError);
  assert((await call(client,'get_change_impact',{file:'/other'})).isError);
});

test('opt-in MCP append persists after restart and cannot replace, approve or mutate a source',{timeout:60000},async t=>{
  const {journal,store,connect}=await setup(t);
  const writer=await connect(true);
  const tools=(await writer.listTools()).tools;
  assert.equal(tools.length,4);
  assert.equal(tools.find(t=>t.name==='register_dependency').annotations.readOnlyHint,false);
  const entry={id:'NEWDOC',kind:'training',statement:'Quality reviews the complete packet.',dependsOn:['DEC-08']};
  const args={expectedHead:journal.head,entry};
  const add=values=>call(writer,'register_dependency',values);
  assert((await add({...args,entry:{...entry,decision:'retain'}})).isError);
  assert((await add({...args,documents:[]})).isError);
  assert((await add({...args,entry:{...entry,dependsOn:['NEWDOC']}})).isError);
  assert.equal((await store.read()).journal.head,args.expectedHead);
  const result=await success(writer,'register_dependency',args);
  assert.equal(result.item.state,'NEW');
  assert.equal(result.validity,'BLOCKED');
  assert.equal(result.item.decision,null);
  assert.notEqual(result.latestHead,journal.head);
  assert.equal((await add(args)).content[0].text,'HEAD_CHANGED');
  assert.equal((await add({...args,expectedHead:result.latestHead})).content[0].text,'DUPLICATE_ID');
  await writer.close();
  const reader=await connect();
  const page=await success(reader,'get_change_impact',{});
  assert.equal(page.counts.entries,6);
  assert.equal(page.latestHead,result.latestHead);
  assert((await call(reader,'get_change_impact',{expectedHead:journal.head})).isError);
  assert.equal((await store.read()).journal.events.length,4);
});

test('published register schemas compile and match the actual stored journal and responses',async()=>{
  const ajv=new Ajv2020({strict:false,validateFormats:false});
  const {journal}=await registerExample();
  const json=async name=>JSON.parse(await readFile('schemas/'+name+'.json'));
  assert(ajv.compile(await json('register.schema'))(journal));
  const event=ajv.compile(await json('register-event.schema'));
  for(const record of journal.events)assert(event(record.payload));
  const specs=await json('register-tools');
  assert.deepEqual(Object.keys(specs),Object.keys(registerTools));
  for(const t of Object.values(specs)){
    ajv.compile(t.inputSchema);ajv.compile(t.outputSchema);
  }
  assert(!event({op:'decide',choices:[]}));
});
