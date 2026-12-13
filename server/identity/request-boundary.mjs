// SPDX-License-Identifier: Apache-2.0
// Isolated Fetch Request/Response reference. No listener or production routes.
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {createIdentityClient} from './client.mjs';
import {createSessionBoundary,createPrivateStatusDispatcher} from './session-boundary.mjs';

const PRE='__Host-gc-dw-pre', SESSION='__Host-gc-dw-session';
const opaque=/^[A-Za-z0-9_-]{43}$/;
const random=()=>randomBytes(32).toString('base64url');
const cookie=(name,value,age)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&opaque.test(a)&&opaque.test(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const headers={'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff',
  'content-security-policy':"default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};

function cookies(request) {
  const raw=request.headers.get('cookie')||'';
  if(raw.length>4096)throw Error('Invalid cookie header');
  const result=new Map();
  for(const item of raw.split(';')){
    const [name,...parts]=item.trim().split('=');
    if(name!==PRE&&name!==SESSION)continue;
    const value=parts.join('=');
    if(result.has(name)||!opaque.test(value))throw Error('Invalid session cookie');
    result.set(name,value);
  }
  return result;
}
async function formToken(request) {
  if(request.headers.get('content-type')!=='application/x-www-form-urlencoded'||!request.body)throw Error('Invalid form');
  const reader=request.body.getReader();
  const chunks=[];let size=0;
  try {
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>1024){await reader.cancel();throw Error('Invalid form');}
      chunks.push(Buffer.from(value));
    }
  } finally {reader.releaseLock();}
  const params=new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
  if([...params.keys()].length!==1||!params.has('csrf_token'))throw Error('Invalid form');
  return params.get('csrf_token');
}
function response(status,body='',extra={},setCookies=[]){
  const h=new Headers({...headers,'content-type':'text/plain; charset=utf-8',...extra});
  for(const value of setCookies)h.append('set-cookie',value);
  return new Response(status===204?null:body,{status,headers:h});
}
function form(path,token,label){
  return response(200,'<form method="post" action="'+path+'"><input type="hidden" name="csrf_token" value="'+token+'"><button type="submit" class="gc-button gc-button--lg">'+label+'</button></form>',
    {'content-type':'text/html; charset=utf-8'});
}

// Trusted host composition only. The caller must supply canonical HTTPS request URLs
// from a verified transport; do not derive the origin from untrusted forwarded headers.
export async function createIdentityRequestBoundary({origin,issuer,clientId,clientSecret,authorize}){
  const base=new URL(origin);
  if(base.protocol!=='https:'||base.origin!==origin||typeof authorize!=='function')throw Error('Invalid trusted request configuration');
  const callback=origin+'/auth/identity/callback';
  const sessions=createSessionBoundary({issuer,capacity:128});
  const client=await createIdentityClient({issuer,redirectUri:callback,clientId,clientSecret,transactions:sessions.transactions});
  const privateStatus=createPrivateStatusDispatcher({sessions,authorize});
  const pending=new Map(),logoutTokens=new Map();
  const prune=()=>{
    for(const [id,record] of pending)if(record.expires<=Date.now()&&!record.busy){
      pending.delete(id);sessions.transactions.cancel(id);
    }
    for(const id of logoutTokens.keys())if(!sessions.lookup(id))logoutTokens.delete(id);
  };
  const clearPre=()=>cookie(PRE,'',0);
  const retry=()=>response(400,'Sign-in did not complete. Start again.',{},[clearPre()]);
  const abandon=id=>{pending.delete(id);sessions.transactions.cancel(id);};

  return async function handle(request){
    try {
      const url=new URL(request.url);
      if(url.origin!==origin||url.username||url.password||url.hash)return response(400);
      const method=request.method,path=url.pathname;
      if(path!=='/auth/identity/callback'&&url.search)return response(404);
      prune();
      const jar=cookies(request),binding=jar.get(PRE),session=jar.get(SESSION);
      const record=pending.get(binding);
      if(path==='/api/v1/private/status'){
        const r=await privateStatus(method,path,session);
        return response(r.status,method==='HEAD'?null:r.body,r.headers);
      }
      if(path==='/auth/identity/start'&&method==='GET'){
        if(sessions.lookup(session)||record?.busy)return response(409);
        if(record)abandon(binding);
        if(pending.size>=128)return response(503);
        const id=random(),csrf=random();
        pending.set(id,{csrf,expires:Date.now()+120000,phase:'form',busy:false});
        const r=form(path,csrf,'Sign In with Identity');
        r.headers.append('set-cookie',cookie(PRE,id,120));
        return r;
      }
      if(path==='/auth/identity/start'&&method==='POST'){
        if(request.headers.get('origin')!==origin||!record||record.busy||record.phase!=='form'||sessions.lookup(session))return response(403);
        const token=await formToken(request);
        if(pending.get(binding)!==record||record.busy||record.phase!=='form'||record.expires<=Date.now()||!equal(token,record.csrf))return response(403);
        record.busy=true;
        try{
          const target=await client.begin(binding);
          if(record.expires<=Date.now()){abandon(binding);return retry();}
          record.phase='callback';record.busy=false;
          return response(303,'',{location:target});
        }catch{abandon(binding);return retry();}
      }
      if(path==='/auth/identity/callback'&&method==='GET'){
        if(!record||record.busy||record.phase!=='callback'||record.expires<=Date.now()||sessions.lookup(session))return response(403);
        record.busy=true;
        try{
          const principal=await client.finish(binding,request.url);
          if(record.expires<=Date.now())return retry();
          const id=sessions.establish(principal);
          if(!id)return response(503,'',{},[clearPre()]);
          return response(303,'',{location:'/api/v1/private/status'},[clearPre(),cookie(SESSION,id,300)]);
        }catch{return retry();}
        finally{abandon(binding);}
      }
      if(path==='/auth/identity/sign-out'&&method==='GET'){
        if(!sessions.lookup(session))return response(401);
        if(!logoutTokens.has(session))logoutTokens.set(session,random());
        return form(path,logoutTokens.get(session),'Sign out of this application');
      }
      if(path==='/auth/identity/sign-out'&&method==='POST'){
        if(request.headers.get('origin')!==origin||!sessions.lookup(session))return response(403);
        const token=await formToken(request);
        if(!equal(token,logoutTokens.get(session))||!sessions.terminate(session))return response(403);
        logoutTokens.delete(session);
        return response(204,'',{},[cookie(SESSION,'',0)]);
      }
      if(['/auth/identity/start','/auth/identity/callback','/auth/identity/sign-out'].includes(path))return response(405);
      return response(404);
    }catch{return response(400);}
  };
}
