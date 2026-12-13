// SPDX-License-Identifier: Apache-2.0
// Single-process development reference. Not persistent or a production session service.
import {randomBytes} from 'node:crypto';

const opaque = /^[A-Za-z0-9_-]{32,128}$/;
const validId = value => typeof value === 'string' && opaque.test(value);
const identifier = () => randomBytes(32).toString('base64url');

export function createSessionBoundary({issuer, capacity=128, now=Date.now}={}) {
  const url = new URL(issuer);
  if (url.protocol !== 'https:' || url.href !== issuer || url.username || url.password ||
      url.search || url.hash || !/^\/realms\/[A-Za-z0-9_-]+$/.test(url.pathname) ||
      !Number.isSafeInteger(capacity) || capacity<1 || capacity>4096 || typeof now!=='function')
    throw new TypeError('Invalid trusted session configuration');
  const pending=new Map(), sessions=new Map();
  const prune = () => {
    const time=now();
    for(const map of [pending,sessions])
      for(const [id,value] of map) if(value.expiresAt<=time)map.delete(id);
    return time;
  };
  const full=()=>pending.size+sessions.size>=capacity;
  const transactions=Object.freeze({
    async put(binding,tx) {
      const time=prune();
      if(!validId(binding) || !tx || !validId(tx.state) || !validId(tx.nonce) ||
          !validId(tx.verifier) || typeof tx.fresh!=='boolean' ||
          !Number.isSafeInteger(tx.expiresAt) || tx.expiresAt<=time ||
          tx.expiresAt>time+120000 || sessions.has(binding))return false;
      if(!pending.has(binding)&&full())return false;
      pending.set(binding,Object.freeze({state:tx.state,nonce:tx.nonce,verifier:tx.verifier,
        fresh:tx.fresh,expiresAt:tx.expiresAt}));
      return true;
    },
    async take(binding,state) {
      prune();
      if(!validId(binding)||!validId(state))return null;
      const tx=pending.get(binding);
      if(!tx||tx.state!==state)return null;
      pending.delete(binding);
      return tx;
    },
    cancel(binding) {
      prune();
      return validId(binding)&&pending.delete(binding);
    }
  });
  return Object.freeze({
    transactions,
    // Call only with the verified server-side adapter result; never a request body.
    establish(principal) {
      const time=prune();
      if(!principal || principal.issuer!==issuer || typeof principal.subject!=='string' ||
          !principal.subject || principal.subject.length>256 ||
          !Number.isSafeInteger(principal.authenticatedAt) || principal.authenticatedAt<=0 ||
          principal.authenticatedAt>Math.floor(time/1000)+30 || full())return null;
      const id=identifier();
      sessions.set(id,Object.freeze({principal:Object.freeze({issuer,
        subject:principal.subject,authenticatedAt:principal.authenticatedAt}),expiresAt:time+300000}));
      return id;
    },
    lookup(id) {
      prune();
      return validId(id)?sessions.get(id)?.principal??null:null;
    },
    terminate(id) {
      prune();
      return validId(id)&&sessions.delete(id);
    }
  });
}

// Deliberately separate from the existing public dispatcher. A verified subject
// alone confers no access. The host must supply its current trusted policy.
export function createPrivateStatusDispatcher({sessions,authorize}) {
  if(typeof sessions?.lookup!=='function'||typeof authorize!=='function')
    throw new TypeError('Explicit server-side authorization required');
  const headers=Object.freeze({
    'content-type':'application/json; charset=utf-8','cache-control':'no-store',
    'x-content-type-options':'nosniff','referrer-policy':'no-referrer',
    'content-security-policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  });
  return async function dispatch(method,path,sessionId) {
    const reply=(status,payload,extra={})=>Object.freeze({status,
      headers:Object.freeze({...headers,...extra}),body:method==='HEAD'?'':JSON.stringify(payload)});
    if(path!=='/api/v1/private/status')return reply(404,{error:'not_found'});
    if(method!=='GET'&&method!=='HEAD')return reply(405,{error:'method_not_allowed'},{allow:'GET, HEAD'});
    try {
      const principal=sessions.lookup(sessionId);
      if(!principal)return reply(401,{error:'authentication_required'});
      if(await authorize(principal,'private:status:read')!==true)return reply(403,{error:'access_denied'});
      // Recheck after any asynchronous policy evaluation: logout/expiry may intervene.
      if(sessions.lookup(sessionId)!==principal)return reply(401,{error:'authentication_required'});
      return reply(200,{status:'authorized'});
    } catch {return reply(503,{error:'unavailable'});}
  };
}
