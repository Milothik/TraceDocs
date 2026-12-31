import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localProvider } from '../../public_src/next/local.js';

const program = fileURLToPath(new URL('worker.py', import.meta.url));

export function classify(scores, guarded = false) {
  if (!Array.isArray(scores) || scores.length !== 3 ||
      scores.some(v => !Number.isFinite(v) || v < 0 || v > 1) ||
      Math.abs(scores.reduce((a,b) => a+b, 0) - 1) > 1e-5) throw Error('Invalid NLI output');
  const [support,neutral,contradiction] = scores;
  const cutoff = guarded ? .95 : .8;
  return { relation: support >= cutoff ? 'SUPPORTS' : contradiction >= cutoff ? 'CONTRADICTS' : 'UNRELATED',
    scores: {support, neutral, contradiction}, choice: 'nli' };
}

// The process is scoped to one caller and loads only local, byte-verified weights.
// Timing out, cancelling or losing the channel terminates the whole child.
export async function createLocalNli({assets,guarded=false,python=process.env.TRACEDOCS_PYTHON || 'python3'}={}) {
  if (typeof assets !== 'string' || !assets || typeof guarded!=='boolean') throw Error('Expected model directory');
  const child = spawn(python, ['-I','-u',program,resolve(assets)], {
    stdio:['pipe','pipe','ignore'], windowsHide:true, shell:false,
    env:{PATH:process.env.PATH, LANG:'C.UTF-8', PYTHONIOENCODING:'utf-8', OMP_NUM_THREADS:'1'}
  });
  const reader = createInterface({input:child.stdout,crlfDelay:Infinity});
  const pending = new Map(), stats={ inferences:0, ruleDecisions:0, truncations:0, tokens:0 };
  let closed = false, number = 0, ready, fail;
  const started = new Promise((ok,no)=>{ready=ok;fail=no;});
  const startup = setTimeout(close,60000);
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(startup);
    child.kill('SIGTERM');
    reader.close();
    const error = Error('Offline model unavailable');
    fail(error);
    for(const request of pending.values()) request.reject(error);
    pending.clear();
  }
  for(const stream of [child,child.stdin,child.stdout,reader]) stream.on('error',close);
  child.once('exit',close);
  reader.on('line',line=>{
    try {
      const row = JSON.parse(line);
      if (row.ready === true) {clearTimeout(startup);ready();return;}
      const request = pending.get(row.id);
      if (!request) return close();
      pending.delete(row.id);
      if (row.error) {
        if (row.error === 'TRUNCATED') stats.truncations++;
        request.reject(Error('Incomplete local input'));
      } else {
        stats.tokens+=row.tokens;
        request.resolve(row);
      }
    } catch { close(); }
  });
  await started;
  return Object.freeze({
    id:'offline-multilingual-minilm', version:'0a71e92a98/' + (guarded?'guard-0.95-r'+localProvider.version:'direct-0.80'),
    method:'model',cacheScope:'text',close,
    get stats(){return {...stats};},
    async evaluate(args) {
      const {fragment,claim,signal,stage} = args;
      signal?.throwIfAborted();
      if (closed || pending.size>=16 || stage!=='full') throw Error('Only full local inference is supported');
      if (guarded) {
        const rule = localProvider.evaluate(args);
        if (rule.relation!=='UNRELATED') {
          stats.ruleDecisions++;
          return {...rule,choice:'local-rule'};
        }
      }
      const id=++number;
      signal?.addEventListener('abort', close,{once:true});
      try {
        stats.inferences++;
        const row = await new Promise((resolve,reject)=>{
          pending.set(id,{resolve,reject});
          child.stdin.write(JSON.stringify({id,passage:fragment.text,claim})+'\n');
        });
        return {...classify(row.values, guarded),tokens:row.tokens};
      } finally { signal?.removeEventListener('abort',close); }
    }
  });
}
