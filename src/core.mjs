// SPDX-License-Identifier: Apache-2.0
// Pure reference policy; not an HTTP server or authorization provider.
const headers = Object.freeze({
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
});
export function capabilities() {
  return {
    schemaVersion: 1,
    component: 'dynamic-websites',
    stage: 'development',
    transport: 'in-process',
    listener: false,
    authenticatedRoutes: false,
    analytics: false,
    platforms: [
      'GoreeCloud UI', 'GoreeCloud Mesh', 'GoreeCloud Identity',
      'Open Sync', 'Wardveil', 'GoreeShield',
    ].map(name => ({name, status: 'unqualified'})),
  };
}
function reply(status, payload, head = false, extra = {}) {
  return Object.freeze({
    status,
    headers: Object.freeze({...headers, ...extra}),
    body: head ? '' : JSON.stringify(payload),
  });
}
export function dispatch(method, path) {
  const head = method === 'HEAD';
  if (typeof method !== 'string' || typeof path !== 'string'
      || path.length > 128 || !/^\/[a-z0-9/-]*$/.test(path)
      || path.includes('//') || /[\r\n]/.test(path)) {
    return reply(400, {error: 'invalid_request'}, head);
  }
  if (path !== '/healthz' && path !== '/api/v1/capabilities') {
    return reply(404, {error: 'not_found'}, head);
  }
  if (method !== 'GET' && !head) {
    return reply(405, {error: 'method_not_allowed'}, false, {allow: 'GET, HEAD'});
  }
  const payload = path === '/healthz'
    ? {status: 'reference-only', transport: 'in-process'}
    : capabilities();
  return reply(200, payload, head);
}
