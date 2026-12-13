// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createIdentityClient} from './client.mjs';
import {createSessionBoundary,createPrivateStatusDispatcher} from './session-boundary.mjs';
import {createIdentityRequestBoundary} from './request-boundary.mjs';

const issuer='https://identity.example.invalid/realms/synthetic', redirectUri='https://website.example.invalid/auth/callback';
const clientId='website-fixture', clientSecret='synthetic-fixture-only';
const binding='a'.repeat(40), second='b'.repeat(40);
const auth=issuer+'/protocol/openid-connect/';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'synthetic',alg:'RS256',use:'sig'};
const metadata={issuer,authorization_endpoint:auth+'auth',token_endpoint:auth+'token',jwks_uri:auth+'certs',
  userinfo_endpoint:auth+'userinfo',response_types_supported:['code'],subject_types_supported:['public'],
  id_token_signing_alg_values_supported:['RS256'],token_endpoint_auth_methods_supported:['client_secret_basic'],
  code_challenge_methods_supported:['S256'],authorization_response_iss_parameter_supported:true};
const json=v=>Response.json(v);
function store() {
  const pending=new Map();
  return {pending,transactions:{async put(id,tx){pending.set(id,tx);return true;},
    async take(id,state){const tx=pending.get(id);if(tx?.state!==state)return null;pending.delete(id);return tx;}}};
}
function jwt(nonce,overrides={}) {
  const now=Math.floor(Date.now()/1000);
  const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
  const input=encode({alg:'RS256',kid:'synthetic'})+'.'+encode({iss:issuer,aud:clientId,sub:'synthetic-user',
    nonce,iat:now,exp:now+60,auth_time:now,...overrides});
  return input+'.'+sign('RSA-SHA256',Buffer.from(input),privateKey).toString('base64url');
}
test('actual library exchange validates signed identity, isolates state and consumes once',async t=>{
  const {pending,transactions}=store();
  let tokenCalls=0,claimsOverride={},tamper=false,userinfo={sub:"synthetic-user"};
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    assert.equal(opts.redirect,'error');
    switch(String(url)){
      case issuer+'/.well-known/openid-configuration':return json(metadata);
      case auth+'token':{
        tokenCalls++;
        const body=new URLSearchParams(opts.body);
        assert.equal(body.get('redirect_uri'),redirectUri);
        assert(body.get('code_verifier'));
        const signed=jwt(nonce,claimsOverride);
        return json({access_token:'synthetic-access',token_type:'Bearer',id_token:tamper?signed.slice(0,signed.lastIndexOf('.')+1)+'AAAA':signed});
      }
      case auth+'certs':return json({keys:[jwk]});
      case auth+'userinfo':return json(userinfo);
      default:assert.fail('Unexpected destination');
    }
  });
  let nonce;
  const client=await createIdentityClient({issuer,redirectUri,clientId,clientSecret,transactions});
  const url=new URL(await client.begin(binding));
  assert.equal(url.origin,new URL(issuer).origin);
  assert.equal(url.searchParams.get('scope'),'openid');
  assert.equal(url.searchParams.get('code_challenge_method'),'S256');
  assert(!url.href.includes(clientSecret));
  nonce=pending.get(binding).nonce;
  assert.equal(url.searchParams.get('nonce'),nonce);
  const response=redirectUri+'?'+new URLSearchParams({code:'synthetic-code',state:pending.get(binding).state,iss:issuer});
  await assert.rejects(client.finish(second,response),/did not complete/);
  await assert.rejects(client.finish(binding,response.replace('website.example.invalid','other.example.invalid')),/did not complete/);
  assert.equal(tokenCalls,0);
  const principal=await client.finish(binding,response);
  assert.deepEqual(Object.keys(principal),['issuer','subject','authenticatedAt']);
  assert.equal(principal.subject,'synthetic-user');
  assert.equal(principal.issuer,issuer);
  await assert.rejects(client.finish(binding,response),/did not complete/);
  assert.equal(tokenCalls,1);
  const fresh=new URL(await client.begin(binding,{fresh:true}));
  assert.equal(fresh.searchParams.get('prompt'),'login');
  assert.equal(fresh.searchParams.get('max_age'),'0');
  nonce=pending.get(binding).nonce;
  claimsOverride={auth_time:Math.floor(Date.now()/1000)-3600};
  const stale=redirectUri+'?'+new URLSearchParams({code:'synthetic-code',state:pending.get(binding).state,iss:issuer});
  await assert.rejects(client.finish(binding,stale),/did not complete/);
  assert(!pending.has(binding));
  for (const overrides of [{iss:'https://other.example.invalid'},{aud:'another-app'},
      {nonce:'wrong'},{exp:1},{auth_time:undefined}]) {
    await client.begin(binding);
    nonce=pending.get(binding).nonce;
    claimsOverride=overrides;
    const bad=redirectUri+'?'+new URLSearchParams({code:'synthetic-code',state:pending.get(binding).state,iss:issuer});
    await assert.rejects(client.finish(binding,bad),/did not complete/);
    assert(!pending.has(binding));
  }
  claimsOverride={};tamper=true;
  await client.begin(binding);nonce=pending.get(binding).nonce;
  await assert.rejects(client.finish(binding,redirectUri+'?'+new URLSearchParams({code:'synthetic-code',state:pending.get(binding).state,iss:issuer})),/did not complete/);
  tamper=false;userinfo={sub:'other-user'};
  await client.begin(binding);nonce=pending.get(binding).nonce;
  await assert.rejects(client.finish(binding,redirectUri+'?'+new URLSearchParams({code:'synthetic-code',state:pending.get(binding).state,iss:issuer})),/did not complete/);
});
test('configuration rejects insecure URLs and off-origin discovery endpoints',async t=>{
  const {transactions}=store();
  const base={issuer,redirectUri,clientId,clientSecret,transactions};
  await assert.rejects(createIdentityClient({...base,issuer:issuer.replace('https:','http:')}),/HTTPS/);
  await assert.rejects(createIdentityClient({...base,redirectUri:redirectUri+'?next=x'}),/HTTPS/);
  t.mock.method(globalThis,'fetch',async()=>json({...metadata,token_endpoint:'https://other.example.invalid/token'}));
  await assert.rejects(createIdentityClient(base),/did not complete/);
});

test('verified adapter principal composes with bounded sessions and explicit authorization',async t=>{
  let nonce;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(opts.redirect,'error');
    switch(String(url)){
      case issuer+'/.well-known/openid-configuration':return json(metadata);
      case auth+'token':return json({access_token:'synthetic-access',token_type:'Bearer',id_token:jwt(nonce)});
      case auth+'certs':return json({keys:[jwk]});
      case auth+'userinfo':return json({sub:'synthetic-user'});
      default:assert.fail('Unexpected destination');
    }
  });
  const sessions=createSessionBoundary({issuer});
  const client=await createIdentityClient({issuer,redirectUri,clientId,clientSecret,transactions:sessions.transactions});
  const target=new URL(await client.begin(binding));
  nonce=target.searchParams.get('nonce');
  const response=redirectUri+'?'+new URLSearchParams({code:'synthetic-code',state:target.searchParams.get('state'),iss:issuer});
  const verified=await client.finish(binding,response);
  const session=sessions.establish(verified);
  assert(session);
  const path='/api/v1/private/status';
  const denied=createPrivateStatusDispatcher({sessions,authorize:()=>false});
  assert.equal((await denied('GET',path,session)).status,403);
  const permitted=createPrivateStatusDispatcher({sessions,authorize:(p,action)=>p.issuer===issuer&&p.subject==='synthetic-user'&&action==='private:status:read'});
  const result=await permitted('GET',path,session);
  assert.equal(result.status,200);
  assert.deepEqual(JSON.parse(result.body),{status:'authorized'});
  assert(sessions.terminate(session));
  assert.equal((await permitted('GET',path,session)).status,401);
  await assert.rejects(client.finish(binding,response),/did not complete/);
});

test('isolated request composition enforces cookie, CSRF, callback and permission boundaries',async t=>{
  const origin='https://website.example.invalid';
  const callback=origin+'/auth/identity/callback';
  const start='/auth/identity/start',logout='/auth/identity/sign-out',path='/api/v1/private/status';
  let nonce,exchanges=0,permit=true;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(opts.redirect,'error');
    switch(String(url)){
      case issuer+'/.well-known/openid-configuration':return json(metadata);
      case auth+'token':
        exchanges++;
        assert.equal(new URLSearchParams(opts.body).get('redirect_uri'),callback);
        return json({access_token:'synthetic-access',token_type:'Bearer',id_token:jwt(nonce)});
      case auth+'certs':return json({keys:[jwk]});
      case auth+'userinfo':return json({sub:'synthetic-user'});
      default:assert.fail('Unexpected destination');
    }
  });
  const handle=await createIdentityRequestBoundary({origin,issuer,clientId,clientSecret,
    authorize:(p,a)=>permit&&p.subject==='synthetic-user'&&p.issuer===issuer&&a==='private:status:read'});
  const get=(path,cookie)=>handle(new Request(origin+path,{headers:cookie?{cookie}:{}}));
  const post=(path,cookie,token,from=origin)=>handle(new Request(origin+path,{method:'POST',headers:{
    cookie,origin:from,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrf_token:token})}));
  const readForm=async r=>{
    assert.equal(r.status,200);
    assert.equal(r.headers.get('cache-control'),'no-store');
    const text=await r.text();
    const token=text.match(/name="csrf_token" value="([A-Za-z0-9_-]+)"/)?.[1];
    assert(token);return token;
  };
  const readCookie=(r,name)=>{
    const c=r.headers.getSetCookie().find(v=>v.startsWith(name+'='));
    assert(c&&c.includes('; Secure; HttpOnly; SameSite=Lax;')&&c.includes('; Path=/;'));
    assert(!c.includes('Domain='));
    return c.split(';')[0];
  };
  assert.equal((await get(path)).status,401);
  const page=await get(start),pre=readCookie(page,'__Host-gc-dw-pre'),csrf=await readForm(page);
  const other=await get(start),otherPre=readCookie(other,'__Host-gc-dw-pre'),otherCsrf=await readForm(other);
  assert.notEqual(pre,otherPre);
  assert.equal((await post(start,pre,otherCsrf)).status,403);
  assert.equal((await post(start,pre,csrf,'https://foreign.example.invalid')).status,403);
  assert.equal((await post(start,'',csrf)).status,403);
  assert.equal((await get(start,pre+'; '+pre)).status,400);
  const oversized=await handle(new Request(origin+start,{method:'POST',headers:{cookie:pre,origin,'content-type':'application/x-www-form-urlencoded'},body:'csrf_token='+'x'.repeat(1025)}));
  assert.equal(oversized.status,400);
  const initiated=await post(start,pre,csrf);
  assert.equal(initiated.status,303);
  const target=new URL(initiated.headers.get('location'));
  nonce=target.searchParams.get('nonce');
  const cb='/auth/identity/callback?'+new URLSearchParams({code:'synthetic-code',state:target.searchParams.get('state'),iss:issuer});
  assert.equal((await get(cb)).status,403);
  assert.equal((await get(cb,otherPre)).status,403);
  assert.equal(exchanges,0);
  const results=await Promise.all([get(cb,pre),get(cb,pre)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[303,403]);
  const success=results.find(r=>r.status===303),session=readCookie(success,'__Host-gc-dw-session');
  assert.notEqual(session.split('=')[1],pre.split('=')[1]);
  assert(success.headers.getSetCookie().some(v=>v.startsWith('__Host-gc-dw-pre=;')&&v.includes('Max-Age=0')));
  assert.equal(exchanges,1);
  assert.equal((await get(cb,pre)).status,403);
  assert.equal((await get(start,session)).status,409);
  assert.equal((await get(path,session)).status,200);
  permit=false;assert.equal((await get(path,session)).status,403);permit=true;
  const token=await readForm(await get(logout,session));
  assert.equal((await post(logout,session,csrf)).status,403);
  assert.equal((await post(logout,session,token,'https://foreign.example.invalid')).status,403);
  const ended=await post(logout,session,token);
  assert.equal(ended.status,204);
  assert(ended.headers.getSetCookie()[0].includes('Max-Age=0'));
  assert.equal((await get(path,session)).status,401);
  assert.equal((await post(logout,session,token)).status,403);
  const newPage=await get(start,otherPre);
  const replacement=readCookie(newPage,'__Host-gc-dw-pre'),replacementCsrf=await readForm(newPage);
  assert.equal((await post(start,otherPre,otherCsrf)).status,403);
  const restarted=await post(start,replacement,replacementCsrf);
  assert.equal(restarted.status,303);
  const state=new URL(restarted.headers.get('location')).searchParams.get('state');
  const cancelled='/auth/identity/callback?'+new URLSearchParams({state,iss:issuer,error:'access_denied',error_description:'untrusted-fixture-detail'});
  const failed=await get(cancelled,replacement);
  assert.equal(failed.status,400);
  assert.equal(await failed.text(),'Sign-in did not complete. Start again.');
  assert(failed.headers.getSetCookie().some(v=>v.startsWith('__Host-gc-dw-pre=;')&&v.includes('Max-Age=0')));
  assert.equal((await get(cancelled,replacement)).status,403);
  assert.equal((await get(path)).status,401);
  assert.equal((await handle(new Request('https://foreign.example.invalid'+start))).status,400);
  assert.equal(exchanges,1);
});
