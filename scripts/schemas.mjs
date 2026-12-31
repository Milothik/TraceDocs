import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { audit, receipt, annotations, sectionItems, exportRequest } from '../server/artifacts.mjs';
import { tools, sectionPage } from '../server/contracts.mjs';
import { registerTools, registerEvent, registerFile } from '../server/register/contracts.mjs';
import { impactReport, reviewQueue } from '../server/impact.mjs';

const root = new URL('../schemas/', import.meta.url);
const check = process.argv.includes('--check');
if (!check) await mkdir(root, {recursive:true});

function schema(object, io = 'output') {
  return z.toJSONSchema(object,{target:'draft-2020-12',reused:'ref',io});
}

async function emit(name, value) {
  const url = new URL(name, root);
  const bytes = JSON.stringify(value, null, 2) + '\n';
  if (!check) await writeFile(url, bytes);
  else if (await readFile(url,'utf8') !== bytes) throw new Error('Outdated '+name+'. Run npm run schemas');
}

for (const [name, shape] of Object.entries({audit,receipt,annotations,impact:impactReport})) {
  await emit(name+'.schema.json',schema(shape));
}
const entries = {};
for (const [name,t] of Object.entries(tools)) {
  const inputSchema = schema(t.input,'input');
  if (['estimate_evaluation_cost','verify_answer'].includes(name)) {
    inputSchema.oneOf = [{required:['answer']},{required:['claims']}];
    inputSchema.allOf = [
      {if:{required:['model'],properties:{model:{pattern:'^jev-'}}},
        then:{required:['provider'],properties:{provider:{const:'jev'}}}},
      {if:{required:['model'],properties:{model:{pattern:'^local-'}}},
        then:{properties:{provider:{const:'local'}}}},
      {if:{required:['provider'],properties:{provider:{const:'jev'}}},
        then:{properties:{maxCalls:{minimum:1,maximum:120}}}}
    ];
  }
  if (name==='verify_answer') {
    inputSchema.allOf.push({if:{required:['provider'],properties:{provider:{const:'jev'}}},
      then:{required:['maxCalls']}});
    const fields=['model','acceptedPlan','idempotencyKey'];
    inputSchema.allOf.push({if:{anyOf:fields.map(key=>({required:[key]}))},then:{required:fields}});
  }
  if (name==='read_audit') {
    inputSchema.allOf = [
      {if:{properties:{section:{const:'review'}}},then:{required:['claimId']},
        else:{not:{anyOf:[{required:['ranking']},{required:['reviewLimit']}]}}},
      {if:{required:['claimId']},then:{properties:{section:{enum:[
        'claims','sensitivity','evidence','trace','previews','review']}}}}
    ];
  }
  const outputSchema = schema(name==='read_audit'
    ? z.discriminatedUnion('section',Object.keys(sectionItems).map(sectionPage)) : t.output);
  entries[name] = {description:t.description,inputSchema,outputSchema};
}
await emit('tools.json',entries);
await emit('register-tools.json',Object.fromEntries(Object.entries(registerTools).map(([name,t])=>[
  name,{description:t.description,inputSchema:schema(t.input,'input'),outputSchema:schema(t.output)}
])));
await emit('register-event.schema.json',schema(registerEvent,'input'));
await emit('register.schema.json',schema(registerFile,'input'));
await emit('review-queue.schema.json',schema(reviewQueue));
await emit('export-request.schema.json',schema(exportRequest,'input'));
console.log('TraceDocs contracts '+(check?'verified':'written'));
