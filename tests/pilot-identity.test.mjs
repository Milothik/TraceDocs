import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFixture,cookieValue } from '../experiments/pilot/fixtures.mjs';
import { accessIssuer,audience,metadata,resource,site } from '../experiments/pilot/identity.mjs';

const fixture=async t=>{
  const harness=await makeFixture();
  t.after(()=>harness.close());
  return harness;
};
test('login checks signed issuer, nonce, audience, freshness, one-use challenge, origin and CSRF',async t=>{
  const {identity,idToken,seconds}=await fixture(t);
  const c=identity.challenge(site);
  assert.match(c.cookie,/^__Host-td-challenge=.*; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=120$/);
  const good={origin:site,challenge:cookieValue(c.cookie),csrf:c.csrf,idToken:await idToken(c.nonce)};
  await assert.rejects(identity.login({...good,origin:'https://other.invalid'}),/ACCESS_DENIED/);
  await assert.rejects(identity.login({...good,csrf:''}),/ACCESS_DENIED/);
  const result=await identity.login(good);
  assert.match(result.cookie,/^__Host-td-session=.*; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=300$/);
  await assert.rejects(identity.login(good),/ACCESS_DENIED/);
  for(const delta of [{iss:'https://other.invalid'},{aud:'wrong'},{aud:[audience,'additional']},
    {azp:'different'},{sub:''},{nonce:'wrong'},{iat:seconds()+120},{exp:seconds()-10}]){
    const challenge=identity.challenge(site);
    await assert.rejects(identity.login({origin:site,challenge:cookieValue(challenge.cookie),
      csrf:challenge.csrf,idToken:await idToken(challenge.nonce,delta)}),/ACCESS_DENIED/);
  }
  const ctx={origin:site,session:cookieValue(result.cookie),csrf:result.csrf};
  assert.throws(()=>identity.grant({...ctx,csrf:c.csrf},'fixture-agent',['audit:read']),/ACCESS_DENIED/);
  assert.throws(()=>identity.grant(ctx,'unknown',['audit:read']),/ACCESS_DENIED/);
  assert.throws(()=>identity.grant(ctx,'fixture-agent',['all']),/ACCESS_DENIED/);
  assert.match(identity.logout(ctx),/Max-Age=0$/);
  assert.throws(()=>identity.grant(ctx,'fixture-agent',['audit:read']),/ACCESS_DENIED/);
});

test('protected resource metadata, scoped grants, token separation and revocation',async t=>{
  const h=await fixture(t),{identity}=h;
  const meta=await h.fetch(metadata),info=await meta.json();
  assert.equal(info.resource,resource);
  assert.deepEqual(info.authorization_servers,[accessIssuer]);
  assert(!info.scopes_supported.includes('trial:run'));
  const missing=await h.fetch(resource);
  assert.equal(missing.status,401);
  assert(missing.headers.get('www-authenticate').includes(metadata));
  const owner=await h.login(),otherSession=await h.login('another-user');
  const g=identity.grant(owner,'fixture-agent',['evidence:estimate','audit:read']);
  const access=await h.accessToken(g);
  assert(!JSON.stringify(await identity.authorize(access)).includes(access));
  assert.throws(()=>identity.revoke(otherSession,g.grant),/ACCESS_DENIED/);
  for(const token of [await h.idToken('test'),await h.accessToken(g,{},'JWT'),
    ...await Promise.all([{iss:site},{aud:site},{aud:[resource,site]},{sub:'someone-else'},{client_id:'different'},
      {grant_id:'wrong'},{scope:'audit:forget'},{scope:'audit:read audit:read'},{scope:''},
      {iat:h.seconds()+100},{exp:h.seconds()-1}].map(m=>h.accessToken(g,m)))]){
    const result=await h.fetch(resource,{headers:{authorization:'Bearer '+token}});
    assert.equal(result.status,401);
    assert.deepEqual(await result.json(),{error:'invalid_token'});
  }
  const headers={authorization:'Bearer '+access};
  assert.equal((await h.fetch(resource,{headers:{...headers,cookie:'session=example'}})).status,403);
  const permission=await identity.authorize(access);
  permission.check('audit:read');
  assert.throws(()=>permission.check('audit:forget'));
  identity.revoke(owner,g.grant);
  assert(permission.signal.aborted);
  await assert.rejects(identity.authorize(access),/ACCESS_DENIED/);
  assert.equal((await h.fetch(resource,{headers})).status,401);
});

test('official SDK discovers only granted operations and cannot follow a handle across grants', {timeout:30000},async t=>{
  const h=await fixture(t),ctx=await h.login();
  const grants=['evidence:estimate','evidence:review','audit:read','audit:forget'];
  const g=h.identity.grant(ctx,'fixture-agent',grants);
  const connect=async token=>{const c=await h.connect(token);t.after(()=>c.close());return c;};
  const limited=await connect(await h.accessToken(g,{scope:'evidence:estimate'}));
  const all=await connect(await h.accessToken(g));
  const legacy=await h.connect(await h.accessToken(g,{scope:'evidence:estimate'}),'legacy');
  t.after(()=>legacy.close());
  assert.equal(legacy.getNegotiatedProtocolVersion(),'2025-11-25');
  assert.equal(all.getNegotiatedProtocolVersion(),'2026-07-28');
  const smaller=await limited.listTools();
  assert.deepEqual(smaller.tools.map(t=>t.name).sort(),['estimate_evaluation_cost','inspect_collection']);
  assert.deepEqual((await legacy.listTools()).tools.map(t=>t.name).sort(),['estimate_evaluation_cost','inspect_collection']);
  assert.equal((await all.listTools()).tools.length,8);
  const input={documents:[{id:'p',name:'Test',text:'Orders ship on Monday.'}],answer:'Orders ship on Monday.',retain:true};
  const forbidden=await limited.callTool({name:'verify_answer',arguments:input}).catch(()=>({isError:true}));
  assert(forbidden.isError);
  const result=await all.callTool({name:'verify_answer',arguments:input});
  assert.equal(result.structuredContent.claims[0].status,'SUPPORTED');
  const handle=result.structuredContent.handle;
  assert(handle);
  const another=h.identity.grant(ctx,'fixture-reviewer',['audit:read','audit:forget']);
  const reader=await connect(await h.accessToken(another));
  for(const [name,args] of [['read_audit',{handle,section:'claims'}],['forget_audit',{handle}]]){
    const error=await reader.callTool({name,arguments:args});
    assert.equal(error.isError,true);
    assert.equal(error.content[0].text,'AUDIT_UNAVAILABLE');
  }
  const read=await all.callTool({name:'read_audit',arguments:{handle,section:'claims'}});
  assert.equal(read.structuredContent.items.length,1);
  const remote=await all.callTool({name:'verify_answer',arguments:{...input,provider:'jev',maxCalls:1}});
  assert.equal(remote.content[0].text,'NO_HOSTED_INFERENCE');
  const revoke=await all.callTool({name:'forget_audit',arguments:{handle}});
  assert.equal(revoke.structuredContent.deleted,true);
  h.identity.logout(ctx);
  await assert.rejects(all.listTools());
});

test('a session expires and an access token cannot move between separately configured resources',async t=>{
  const h=await fixture(t),other=await fixture(t);
  const ctx=await h.login();
  const g=h.identity.grant(ctx,'fixture-agent',['evidence:estimate']);
  const token=await h.accessToken(g);
  await assert.rejects(other.identity.authorize(token),/ACCESS_DENIED/);
  const a=await h.identity.authorize(token);
  h.advance(245000);
  await assert.rejects(h.identity.authorize(token),/ACCESS_DENIED/);
  assert.throws(()=>a.check('evidence:estimate'),/ACCESS_DENIED/);
  h.advance(60000);
  assert.throws(()=>h.identity.grant(ctx,'fixture-agent',['evidence:estimate']),/ACCESS_DENIED/);
});
