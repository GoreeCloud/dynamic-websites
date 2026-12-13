// SPDX-License-Identifier: Apache-2.0
// Server-side OIDC adapter. No listener, cookies, domain authorization or token storage.
import * as oidc from 'openid-client';

const opaque = /^[A-Za-z0-9_-]{32,128}$/;
function endpoint(value) {
  if (typeof value !== 'string') throw new TypeError('Invalid configured HTTPS URL');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
      url.href !== value || !/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(url.pathname))
    throw new TypeError('Invalid configured HTTPS URL');
  return url;
}
function denied() { throw new Error('Identity sign-in did not complete'); }

// Configuration and the store must come from trusted server composition, never HTTP input.
// Store contract: put(binding, transaction) atomically replaces existing pending state;
// take(binding, state) atomically returns/deletes only a matching, unexpired transaction.
// Store must isolate browser sessions, protect secrets at rest, bound capacity and expire records.
export async function createIdentityClient({issuer, redirectUri, clientId, clientSecret, transactions}) {
  const trusted = endpoint(issuer), callback = endpoint(redirectUri);
  if (!/^\/realms\/[A-Za-z0-9_-]+$/.test(trusted.pathname) ||
      typeof clientId !== 'string' || !/^[a-z][a-z0-9-]{2,63}$/.test(clientId) ||
      typeof clientSecret !== 'string' || !clientSecret || clientSecret.length > 1024 ||
      typeof transactions?.put !== 'function' || typeof transactions?.take !== 'function')
    throw new TypeError('Invalid trusted Identity client configuration');
  const allowed = {
    authorization_endpoint: issuer + '/protocol/openid-connect/auth',
    token_endpoint: issuer + '/protocol/openid-connect/token',
    jwks_uri: issuer + '/protocol/openid-connect/certs',
    userinfo_endpoint: issuer + '/protocol/openid-connect/userinfo',
  };
  const network = new Set([issuer + '/.well-known/openid-configuration',
    allowed.token_endpoint, allowed.jwks_uri, allowed.userinfo_endpoint]);
  const guardedFetch = (url, options) => {
    if (!network.has(String(url))) denied();
    return fetch(url, {...options, redirect:'error'});
  };
  let config;
  try {
    config = await oidc.discovery(trusted, clientId, {id_token_signed_response_alg:'RS256'},
      oidc.ClientSecretBasic(clientSecret),
      {[oidc.customFetch]:guardedFetch, execute:[oidc.enableNonRepudiationChecks], timeout:10});
    const metadata = config.serverMetadata();
    if (metadata.issuer !== issuer || Object.entries(allowed).some(([k,v])=>metadata[k]!==v)) denied();
  } catch { denied(); }

  return Object.freeze({
    async begin(binding, {fresh=false}={}) {
      if (typeof binding !== 'string' || !opaque.test(binding) || typeof fresh !== 'boolean') denied();
      try {
        const tx = {state:oidc.randomState(), nonce:oidc.randomNonce(), verifier:oidc.randomPKCECodeVerifier(),
          fresh, expiresAt:Date.now()+120000};
        const url = oidc.buildAuthorizationUrl(config, {redirect_uri:callback.href, scope:'openid',
          state:tx.state, nonce:tx.nonce, code_challenge:await oidc.calculatePKCECodeChallenge(tx.verifier),
          code_challenge_method:'S256', ...(fresh?{prompt:'login',max_age:'0'}:{})});
        if (await transactions.put(binding,Object.freeze(tx)) !== true) denied();
        return url.href;
      } catch { denied(); }
    },
    async finish(binding, responseUrl) {
      try {
        if (typeof binding !== 'string' || !opaque.test(binding) ||
            typeof responseUrl !== 'string' || responseUrl.length > 8192) denied();
        const url = new URL(responseUrl);
        if (url.origin !== callback.origin || url.pathname !== callback.pathname || url.username ||
            url.password || url.hash || url.href !== responseUrl ||
            url.searchParams.getAll('state').length !== 1) denied();
        const state = url.searchParams.get('state');
        if (!opaque.test(state)) denied();
        const tx = await transactions.take(binding,state);
        if (!tx || tx.state !== state || !Number.isSafeInteger(tx.expiresAt) || tx.expiresAt <= Date.now() ||
            !opaque.test(tx.nonce) || !opaque.test(tx.verifier) || typeof tx.fresh !== 'boolean') denied();
        const tokens = await oidc.authorizationCodeGrant(config,url,{expectedState:tx.state,
          expectedNonce:tx.nonce,pkceCodeVerifier:tx.verifier,...(tx.fresh?{maxAge:0}:{})});
        const claims = tokens.claims();
        if (!claims || typeof claims.sub !== 'string' || !claims.sub ||
            !Number.isSafeInteger(claims.auth_time) || claims.auth_time <= 0) denied();
        const info = await oidc.fetchUserInfo(config,tokens.access_token,claims.sub);
        if (Object.keys(info).length !== 1 || info.sub !== claims.sub) denied();
        // A verified subject is not an authorization grant. App roles and session creation are separate.
        return Object.freeze({issuer,subject:claims.sub,authenticatedAt:claims.auth_time});
      } catch { denied(); }
    },
  });
}
