import { randomBytes,randomUUID } from 'node:crypto';
import { generateKeyPair,SignJWT } from 'jose';
import { Client,StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { accessIssuer,audience,loginIssuer,resource,site } from './identity.mjs';
import { protectedFixture } from './resource.mjs';

export const cookieValue=header=>header.split(';',1)[0].split('=')[1];
// A test issuer, not an OAuth server or a real Google endpoint. Keys are
// generated for a single fixture instance and are never exported.
export async function makeFixture(tenant='sample-team'){
  let time=Date.now();
  const [web,agent]=await Promise.all([generateKeyPair('RS256'),generateKeyPair('RS256')]);
  const instance=protectedFixture({tenant,loginKey:web.publicKey,accessKey:agent.publicKey,
    pepper:randomBytes(32),now:()=>time});
  const identity=instance.identity;
  const seconds=()=>Math.floor(time/1000);
  const issue=(claims,pair,typ)=>new SignJWT({iat:seconds(),exp:seconds()+240,...claims})
    .setProtectedHeader({alg:'RS256',typ}).sign(pair.privateKey);
  function idToken(nonce,changes={}){
    return issue({iss:loginIssuer,aud:audience,sub:'synthetic-verifier',nonce,...changes},web,'JWT');
  }
  async function login(sub='synthetic-verifier'){
    const c=identity.challenge(site);
    const result=await identity.login({origin:site,challenge:cookieValue(c.cookie),csrf:c.csrf,
      idToken:await idToken(c.nonce,{sub})});
    return {origin:site,session:cookieValue(result.cookie),csrf:result.csrf};
  }
  function accessToken(grant,changes={},typ='at+jwt'){
    return issue({iss:accessIssuer,aud:resource,sub:grant.subject,client_id:grant.client,
      grant_id:grant.grant,jti:randomUUID(),scope:grant.scope.join(' '),...changes},agent,typ);
  }
  async function connect(token,mode='auto'){
    const client=new Client({name:'fixture-agent',version:'1.0'},{versionNegotiation:{mode}});
    const transport=new StreamableHTTPClientTransport(new URL(resource),{
      fetch:instance.fetch,requestInit:{headers:{authorization:'Bearer '+token}}
    });
    try{await client.connect(transport);return client;}
    catch(error){await client.close();throw error;}
  }
  return {...instance,idToken,login,accessToken,connect,seconds,advance:ms=>{time+=ms;}};
}
