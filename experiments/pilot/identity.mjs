import { createHmac,randomBytes,timingSafeEqual } from 'node:crypto';
import { jwtVerify } from 'jose';

// Reserved, unreachable domains. These are isolated contract tests, not
// configuration defaults for a deployed identity provider.
export const site='https://pilot.tracedocs.invalid';
export const resource=site+'/mcp/next';
export const metadata=site+'/.well-known/oauth-protected-resource/mcp/next';
export const loginIssuer='https://login.tracedocs.invalid';
export const accessIssuer='https://authorization.tracedocs.invalid';
export const audience='tracedocs-fixture-web';
export const scopes=Object.freeze(['evidence:estimate','evidence:review','audit:read','audit:forget','trial:run']);
const ttl=300000;
const secret=()=>randomBytes(32).toString('base64url');
const value=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
function match(a,b){
  return value(a)&&value(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
}
const fail=()=>{throw new Error('ACCESS_DENIED');};
function checked(names){
  if(!Array.isArray(names)||!names.length||names.length>scopes.length||
    names.some(s=>!scopes.includes(s))||new Set(names).size!==names.length)fail();
  return Object.freeze([...names].sort());
}
export function cookie(name,value,seconds){
  if(!['challenge','session'].includes(name)||(!value&&seconds!==0)||(value&&!/^[\w-]{43}$/.test(value)))fail();
  return '__Host-td-'+name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+seconds;
}

export function identityBoundary({loginKey,accessKey,tenant,pepper,now=Date.now,onRevoke=()=>{}}){
  if(!loginKey||!accessKey||loginKey===accessKey||!Buffer.isBuffer(pepper)||pepper.length!==32||
    typeof tenant!=='string'||!tenant.trim())fail();
  const key=Buffer.from(pepper);
  const ref=(...parts)=>createHmac('sha256',key).update(JSON.stringify(parts)).digest('hex');
  const workspace=ref('tenant',tenant);
  const pending=new Map(),sessions=new Map(),grants=new Map(),consents=new Map();
  let closed=false;
  function removeGrant(id){
    const g=grants.get(id);
    if(!g)return;
    grants.delete(id);
    g.controller.abort();
    for(const [k,c] of consents)if(c.grant===id)consents.delete(k);
    onRevoke(g.principal);
  }
  function removeSession(id){
    sessions.delete(id);
    for(const [k,g] of grants)if(g.session===id)removeGrant(k);
  }
  function prune(){
    if(closed)fail();
    const t=now();
    for(const [id,p] of pending)if(p.exp<=t)pending.delete(id);
    for(const [id,s] of sessions)if(s.exp<=t)removeSession(id);
    for(const [id,g] of grants)if(g.exp<=t)removeGrant(id);
    for(const [id,c] of consents)if(c.exp<=t)consents.delete(id);
  }
  function challenge(origin){
    prune();
    if(origin!==site||pending.size>=64)fail();
    const id=secret(),nonce=secret(),csrf=secret();
    pending.set(id,{nonce,csrf,exp:now()+120000});
    return {cookie:cookie('challenge',id,120),csrf,nonce};
  }
  async function login({origin,challenge,csrf,idToken}){
    prune();
    const p=pending.get(challenge);
    if(!p||origin!==site||!match(csrf,p.csrf))fail();
    pending.delete(challenge);
    let claims;
    try{
      if(typeof idToken!=='string'||idToken.length>8192)fail();
      ({payload:claims}=await jwtVerify(idToken,loginKey,{algorithms:['RS256'],issuer:loginIssuer,audience,
        requiredClaims:['sub','iat','exp','nonce'],currentDate:new Date(now()),maxTokenAge:'5m'}));
    }catch{fail();}
    if(closed||!match(claims.nonce,p.nonce)||claims.aud!==audience||typeof claims.sub!=='string'||!claims.sub.trim()||claims.sub.length>255||
      (claims.azp!==undefined&&claims.azp!==audience)||p.exp<=now()||sessions.size>=64)fail();
    const owner=ref('account',loginIssuer,claims.sub);
    const id=secret(),guard=secret();
    sessions.set(id,{owner,csrf:guard,exp:now()+ttl});
    return {cookie:cookie('session',id,ttl/1000),csrf:guard};
  }
  function session(context){
    prune();
    const s=sessions.get(context.session);
    if(!s||context.origin!==site||!match(s.csrf,context.csrf))fail();
    return s;
  }
  function grant(context,client,permissions){
    const {owner}=session(context);
    if(!['fixture-agent','fixture-reviewer'].includes(client)||grants.size>=256)fail();
    const id=secret(),scope=checked(permissions);
    const actor=Object.freeze({tenant:workspace,owner,agent:ref('agent',workspace,client)});
    const g=Object.freeze({id,actor,client,scope,principal:ref('principal',workspace,owner,client,id),
      session:context.session,exp:now()+ttl,controller:new AbortController()});
    grants.set(id,g);
    // Passed only to the fixture authorization server, never to an evaluator.
    return {grant:id,client,scope,subject:owner,resource};
  }
  function approve(context,id,planId){
    const s=session(context),g=grants.get(id);
    if(!g||g.session!==context.session||g.actor.owner!==s.owner||!g.scope.includes('trial:run')||
      typeof planId!=='string'||!/^[a-f0-9]{64}$/.test(planId)||consents.size>=128)fail();
    const receipt=secret();
    consents.set(receipt,{grant:id,planId,exp:now()+60000});
    return receipt;
  }
  async function authorize(bearer){
    prune();
    let claims;
    try{
      if(typeof bearer!=='string'||bearer.length>8192)fail();
      ({payload:claims}=await jwtVerify(bearer,accessKey,{algorithms:['RS256'],issuer:accessIssuer,
        audience:resource,typ:'at+jwt',currentDate:new Date(now()),maxTokenAge:'5m',
        requiredClaims:['sub','client_id','grant_id','scope','exp','iat','jti']}));
    }catch{fail();}
    prune();
    const g=grants.get(claims.grant_id);
    if(!g||g.actor.owner!==claims.sub||claims.client_id!==g.client||claims.aud!==resource||
      typeof claims.scope!=='string'||typeof claims.jti!=='string'||!claims.jti)fail();
    const scope=checked(claims.scope.split(' '));
    if(scope.some(s=>!g.scope.includes(s)))fail();
    // Return a capability bound to this token and grant. No bearer passthrough.
    const check=op=>{
      prune();
      if(grants.get(g.id)!==g||claims.exp*1000<=now()||!scope.includes(op))fail();
    };
    return Object.freeze({principal:g.principal,scope,actor:g.actor,check,signal:g.controller.signal,
      consume(receipt,planId,requestId){
        check('trial:run');
        const c=consents.get(receipt);
        if(!c||c.grant!==g.id||c.planId!==planId||typeof requestId!=='string'||!/^[\w-]{16,96}$/.test(requestId))fail();
        consents.delete(receipt);
        return {intent:planId,consent:ref('consent',receipt),request:ref('request',g.actor.owner,requestId)};
      }});
  }
  function revoke(context,id){
    session(context);
    if(grants.get(id)?.session!==context.session)fail();
    removeGrant(id);
  }
  function logout(context){
    session(context);
    removeSession(context.session);
    return cookie('session','',0);
  }
  function close(){
    for(const k of sessions.keys())removeSession(k);
    pending.clear();
    closed=true;
    key.fill(0);
  }
  return Object.freeze({challenge,login,grant,approve,authorize,revoke,logout,close});
}
