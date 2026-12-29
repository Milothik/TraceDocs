import { AsyncLocalStorage } from 'node:async_hooks';
import { createService,ServiceError } from '../../server/service.mjs';
import { mcpHandler } from '../../server/mcp.mjs';
import { identityBoundary,accessIssuer,resource,metadata,scopes } from './identity.mjs';

const required=Object.freeze({
  inspect_collection:'evidence:estimate',estimate_evaluation_cost:'evidence:estimate',
  verify_answer:'evidence:review',compare_documents:'evidence:review',review_policy_change:'evidence:review',
  read_audit:'audit:read',get_source_fragment:'audit:read',forget_audit:'audit:forget'
});
const permitted=(name,grants)=>Object.hasOwn(required,name)&&grants.includes(required[name]);
const json=(value,status=200,headers={})=>Response.json(value,{status,headers:{'cache-control':'no-store',...headers}});
const deny=()=>json({error:'invalid_token'},401,{
  'www-authenticate':'Bearer resource_metadata="'+metadata+'", scope="evidence:estimate"'});

// This isolated resource has no network listener, token issuance, provider
// configuration or ambient permission. Use an injected SDK fetch transport.
export function protectedFixture(options){
  const service=createService({now:options.now});
  const identity=identityBoundary({...options,onRevoke:id=>service.forgetPrincipal(id)});
  const storage=new AsyncLocalStorage();
  const guarded={
    async execute(name,args,context){
      const authorization=storage.getStore();
      if(!authorization||context.principal!==authorization.principal||!permitted(name,authorization.scope))
        throw new ServiceError('SCOPE_REQUIRED',403);
      try{authorization.check(required[name]);}catch{throw new ServiceError('GRANT_EXPIRED',403);}
      if(args.provider==='jev')throw new ServiceError('NO_HOSTED_INFERENCE',403);
      const signal=AbortSignal.any([authorization.signal,...(context.signal?[context.signal]:[])]);
      const result=await service.execute(name,args,{...context,signal});
      try{authorization.check(required[name]);}
      catch{
        if(result.handle)await service.execute('forget_audit',{handle:result.handle},{principal:context.principal});
        throw new ServiceError('GRANT_EXPIRED',403);
      }
      return result;
    }
  };
  const mcp=mcpHandler(guarded,permitted);
  async function fetchFixture(input,init){
    const req=new Request(input,init);
    if(req.url===metadata&&req.method==='GET'){
      return json({resource,authorization_servers:[accessIssuer],
        scopes_supported:scopes.filter(s=>s!=='trial:run'),bearer_methods_supported:['header']});
    }
    if(req.url!==resource)return json({error:'not_found'},404);
    if(req.headers.has('origin')||req.headers.has('cookie'))return json({error:'agent_only'},403);
    const auth=req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i);
    if(!auth)return deny();
    let access;
    try{access=await identity.authorize(auth[1]);}catch{return deny();}
    const headers=new Headers();
    for(const [name,value] of req.headers)if(name.startsWith('mcp-')||
      ['accept','content-type','content-length','last-event-id'].includes(name))headers.set(name,value);
    // Drop the actual bearer and any incidental HTTP credentials before the SDK.
    const response=await storage.run(access,()=>mcp.fetch(new Request(req,{headers}),
      {authInfo:{token:'',clientId:access.principal,scopes:[...access.scope]}}));
    const out=new Headers(response.headers);
    out.set('cache-control','no-store');
    return new Response(response.body,{headers:out,status:response.status});
  }
  return {identity,fetch:fetchFixture,async close(){identity.close();service.close();await mcp.close();}};
}
