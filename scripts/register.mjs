#!/usr/bin/env node
import {parseArgs} from 'node:util';
import {startRegister,registerLimits} from '../public_src/next/registry.js';
import {registerExample} from '../public_src/next/registry-demo.js';
import {changeImpact,checkValidity,readDependency} from '../public_src/next/registry-read.js';
import {storeAt,errorCode,RegisterError} from '../server/register/store.mjs';
import {registerGraph} from '../public_src/next/registry-graph.js';

const commands={
  demo:['lang'],create:[],append:['head'],status:['head','at','filter','offset','limit'],
  validity:['head','at','id','as-of'],passage:['head','at','id','side','kind','index'],
  history:['head'],graph:['head','at']
};
const help=[
  'TraceDocs register • one private local file, no network',
  'node scripts/register.mjs demo --file <file> [--lang en|es]',
  'node scripts/register.mjs create --file <file> < baseline.json',
  'node scripts/register.mjs status --file <file> [--filter all|pending|stale|changed] [--offset N] [--limit N]',
  'node scripts/register.mjs validity --file <file> --id <entry> --as-of YYYY-MM-DD',
  'node scripts/register.mjs passage --file <file> --id <entry> --side before|after --kind evidence|context [--index 0]',
  'node scripts/register.mjs history --file <file>',
  'node scripts/register.mjs graph --file <file> [--at N]',
  'node scripts/register.mjs append --file <file> --head <latest digest> < event.json',
  'Use --at N for a historical read and --head <latest digest> to pin the file.',
  'Use --pretty for indentation. Passage reads disclose untrusted text. Protect the file and output.'
].join('\n');

async function input(){
  const data=[];
  let bytes=0;
  for await(const part of process.stdin){
    bytes+=part.length;
    if(bytes>registerLimits.bytes)throw new RegisterError('FILE_SIZE');
    data.push(part);
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(data)));
}
function number(value){
  if(value===undefined)return undefined;
  if(!/^\d{1,6}$/u.test(value))throw new RegisterError('INVALID_NUMBER');
  return Number(value);
}
async function run(){
  const opts=Object.fromEntries(['file',...Object.values(commands).flat()].map(k=>[k,{type:'string'}]));
  const {positionals,values:f}=parseArgs({allowPositionals:true,options:{...opts,pretty:{type:'boolean'},help:{type:'boolean'}}});
  if(f.help)return console.log(help);
  const [name]=positionals;
  if(positionals.length!==1||!Object.hasOwn(commands,name)||
    Object.keys(f).some(key=>!['file','pretty',...commands[name]].includes(key)))throw new RegisterError('USAGE');
  const store=storeAt(f.file);
  const options={expectedHead:f.head,at:number(f.at)};
  let state;
  if(name==='demo'||name==='create'){
    if(f.lang&&!['en','es'].includes(f.lang))throw new RegisterError('USAGE');
    const initial=name==='demo'?await registerExample(f.lang):await startRegister(await input());
    state=await store.create(initial.journal);
  }else if(name==='append'){
    if(!f.head)throw new RegisterError('HEAD_REQUIRED');
    state=await store.append(await input(),options);
  }else state=await store.read(options);
  const {view}=state;
  let result;
  if(name==='graph')result=registerGraph(view);
  else if(name==='history')result={head:view.head,history:view.history,work:view.work,automaticApproval:false};
  else if(name==='validity')result=checkValidity(view,{id:f.id,asOf:f['as-of']});
  else if(name==='passage')result=readDependency(view,{id:f.id,side:f.side,kind:f.kind,index:number(f.index)});
  else result=changeImpact(view,{filter:f.filter,limit:number(f.limit),offset:number(f.offset)});
  console.log(JSON.stringify(result,null,f.pretty?2:0));
}
try{await run();}
catch(error){
  console.error(errorCode(error)+' · See node scripts/register.mjs --help');
  process.exitCode=2;
}
