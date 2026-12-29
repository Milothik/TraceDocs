#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { readFile, stat } from 'node:fs/promises';
import { estimateEvaluationCost, verifyAnswer, inspectCollection, reviewCandidates, reviewPassages,
  makeReceipt, verifyReceipt, replayAudit, compareDocuments, toAnnotations } from '../public_src/next/index.js';
import { example } from '../public_src/studio/example.js';
import { reviewPolicyChange, replayImpact } from '../public_src/next/impact.js';
import { checkQueue } from '../public_src/next/queue.js';

const help = [
  'TraceDocs Next · local JSON CLI · no hosted provider',
  'node scripts/tracedocs.mjs demo [en|es] > input.json   (default: en)',
  'node scripts/tracedocs.mjs audit < input.json > audit.json',
  'node scripts/tracedocs.mjs impact < policy-change.json > review.json',
  'node scripts/tracedocs.mjs impact-check --sources policy-change.json < review.json',
  'node scripts/tracedocs.mjs queue-check --sources policy-change.json < queue.json',
  'node scripts/tracedocs.mjs inspect | estimate | compare    (each reads JSON from stdin)',
  'node scripts/tracedocs.mjs replay | annotations           (each reads a full audit)',
  'node scripts/tracedocs.mjs receipt c1 | review c1         (each reads a full audit)',
  'node scripts/tracedocs.mjs review c1 --ranking olfi --limit 5 < audit.json',
  'node scripts/tracedocs.mjs check [--sources input.json] < receipt.json',
  'For experimental local inference with downloaded weights use audit --nli DIR [--guarded].',
  'Use --pretty to indent JSON. Treat output as confidential and document text as untrusted.'
];

const max = 96 * 1024 * 1024;
async function input() {
  let bytes = 0;
  const chunks = [];
  for await (const chunk of process.stdin) {
    if ((bytes += chunk.length) > max) throw new RangeError();
    chunks.push(chunk);
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
}
async function loadJSON(file) {
  const info = await stat(file);
  if (!info.isFile() || info.size > max) throw new RangeError();
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readFile(file)));
}
async function loadSources(file) {
  const data=await loadJSON(file);
  const docs = Array.isArray(data) ? data : data.documents;
  if (!Array.isArray(docs)) throw new TypeError();
  return docs;
}
async function execute(name, parameter, flags) {
  if ((flags.ranking || flags.limit) && name!=='review') throw new TypeError();
  if ((flags.sources && !['check','impact-check','queue-check'].includes(name)) || (flags.nli && name !== 'audit') || (flags.guarded && !flags.nli))
    throw new TypeError();
  if (name === 'demo') {
    if (parameter && !['es','en'].includes(parameter)) throw new TypeError();
    return example(parameter ?? 'en');
  }
  if (parameter && !['receipt','review'].includes(name)) throw new TypeError();
  const data = await input();
  if (['receipt','annotations','review','replay','check'].includes(name)) {
    const {audit,receipt} = await import('../server/artifacts.mjs');
    // Reject unexpected fields before projecting potentially private exports.
    (name === 'check' ? receipt : audit).parse(data);
  }
  switch (name) {
    case 'impact': return reviewPolicyChange(data);
    case 'impact-check': return replayImpact(await loadJSON(flags.sources),data);
    case 'queue-check': return checkQueue(await loadJSON(flags.sources),data);
    case 'inspect': return inspectCollection(data.documents, data);
    case 'compare': return compareDocuments(data.before, data.after);
    case 'estimate': return estimateEvaluationCost(data);
    case 'audit': {
      const {documents,answer,claims,asOf,mode,maxCalls,concurrency} = data;
      if (data.provider !== undefined && data.provider !== 'local') throw new TypeError();
      const request = {documents,answer,claims,asOf,mode,maxCalls,concurrency};
      if (!flags.nli) return verifyAnswer(request);
      const {createLocalNli} = await import('../experiments/nli/adapter.mjs');
      const provider = await createLocalNli({assets:flags.nli,guarded:flags.guarded});
      try { return await verifyAnswer({...request,provider}); } finally { provider.close(); }
    }
    case 'receipt': return makeReceipt(data,parameter);
    case 'annotations': return toAnnotations(data);
    case 'review': return flags.ranking || flags.limit
      ? reviewPassages(data,parameter,{method:flags.ranking,limit:flags.limit ? Number(flags.limit):3})
      : reviewCandidates(data,parameter);
    case 'replay': return replayAudit(data);
    case 'check': {
      const sources = flags.sources ? await loadSources(flags.sources) : [];
      const result = await verifyReceipt(data, sources);
      if (flags.sources && !result.sourcesComplete) process.exitCode = 3;
      return result;
    }
    default: throw new TypeError();
  }
}

try {
  const {values,positionals} = parseArgs({allowPositionals:true,options:{
    help:{type:'boolean',short:'h'}, pretty:{type:'boolean'}, sources:{type:'string'},
    ranking:{type:'string'}, limit:{type:'string'}, nli:{type:'string'}, guarded:{type:'boolean'}
  }});
  if (!positionals.length || values.help) console.log(help.join('\n'));
  else {
    if (positionals.length>2) throw new TypeError();
    const [command, argument] = positionals;
    const result = await execute(command, argument, values);
    console.log(JSON.stringify(result,null,values.pretty ? 2 : 0));
  }
} catch {
  // Parser and model exceptions can include source text or filesystem paths.
  console.error('TraceDocs rejected the input or could not verify it. Check the command, limits and local assets with --help.');
  process.exitCode = 2;
}
