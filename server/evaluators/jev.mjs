import { createJevProvider } from '../../public_src/next/jev.js';
import { maxMessageBytes, ProfileError } from './catalog.mjs';

const origin='https://api.typesafe.ai/v1/systemone';
const discard=body=>{void body?.cancel().catch(()=>{});};

// Bound the decoded stream too. A compressed body may be larger than its
// Content-Length header. Only this endpoint is ever given the operator key.
async function boundedRequest(request,url,options){
  if(url!==origin||options.method!=='POST'||options.redirect!=='error'||
     Buffer.byteLength(options.body)>maxMessageBytes)throw new ProfileError('INVALID_RESPONSE');
  let response;
  try{response=await request(url,options);}
  catch{throw new ProfileError('UNAVAILABLE');}
  if(!response?.ok){
    discard(response?.body);
    throw new ProfileError([429,529].includes(response?.status)?'RATE_LIMITED':'UNAVAILABLE');
  }
  if(!response.body||Number(response.headers.get('content-length'))>maxMessageBytes){
    discard(response.body);
    throw new ProfileError('INVALID_RESPONSE');
  }
  const reader=response.body.getReader(), chunks=[];
  let size=0;
  try{
    while(true){
      options.signal.throwIfAborted();
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>maxMessageBytes)throw new ProfileError('INVALID_RESPONSE');
      chunks.push(value);
    }
    const decoded=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
    return {ok:true,json:async()=>JSON.parse(decoded)};
  }catch{
    void reader.cancel().catch(()=>{});
    throw new ProfileError('INVALID_RESPONSE');
  }finally{reader.releaseLock();}
}

export function configuredJev({apiKey,profile,requester=globalThis.fetch,counts,attempt}){
  if(profile.provider!=='jev')throw new ProfileError('PROVIDER_MODEL_MISMATCH');
  const jev=createJevProvider({apiKey,model:profile.model,request:(...args)=>boundedRequest(requester,...args)});
  return Object.freeze({...jev,async evaluate(input){
    attempt();
    let done=false;
    const record=code=>{
      if(!done)counts.set(code,(counts.get(code)??0)+1);
      done=true;
    };
    const stop=()=>record(input.signal.reason?.name==='TimeoutError'?'TIMEOUT':'CANCELLED');
    input.signal.addEventListener('abort',stop,{once:true});
    try{
      input.signal.throwIfAborted();
      const data=await jev.evaluate(input);
      if(data.tokens!=null&&data.tokens>10000000)throw new ProfileError('INVALID_RESPONSE');
      record('OK');
      return data;
    }catch(error){
      if(input.signal.aborted)stop();
      else record(error instanceof ProfileError?error.message:'INVALID_RESPONSE');
      // The executor keeps the failed pair incomplete. Never surface vendor
      // payloads, native fetch errors or credentials to a caller.
      throw new Error('EVALUATION_FAILED');
    }finally{input.signal.removeEventListener('abort',stop);}
  }});
}
