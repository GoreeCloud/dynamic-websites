import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {capabilities, dispatch} from '../src/core.mjs';
const body = r => JSON.parse(r.body);
test('health is explicitly a reference, not live status', () => {
  const r = dispatch('GET','/healthz');
  assert.equal(r.status,200);
  assert.deepEqual(body(r), {status:'reference-only', transport:'in-process'});
});
test('capabilities enumerate exactly six unqualified authorities', () => {
  const r = dispatch('GET','/api/v1/capabilities');
  assert.equal(r.status,200);
  assert.deepEqual(body(r).platforms.map(x=>x.name), [
    'GoreeCloud UI','GoreeCloud Mesh','GoreeCloud Identity','Open Sync','Wardveil','GoreeShield']);
  assert.ok(body(r).platforms.every(x=>x.status==='unqualified'));
  assert.equal(body(r).analytics,false);
  assert.equal(body(r).listener,false);
  assert.equal(body(r).authenticatedRoutes,false);
});
test('HEAD is empty across success and errors', () => {
  for (const path of ['/healthz','/api/v1/capabilities','/private','/%2e']) {
    const r=dispatch('HEAD',path);
    assert.equal(r.body,'');
    assert.ok([200,400,404].includes(r.status));
  }
});
test('write and unexpected methods fail closed', () => {
  for(const method of ['POST','PUT','PATCH','DELETE','OPTIONS','TRACE','get','CONNECT','']) {
    const r=dispatch(method,'/healthz');
    assert.equal(r.status,405);
    assert.equal(r.headers.allow,'GET, HEAD');
  }
});
test('unknown or private paths never expose data', () => {
  for(const path of ['/','/private','/admin','/api/v1/accounts','/healthz/']) {
    assert.equal(dispatch('GET',path).status,404);
    assert.equal(dispatch('POST',path).status,404);
  }
});
test('ambiguous, malformed, oversized and noncanonical targets are rejected', () => {
  for(const path of ['//healthz','/healthz?x=1','/%68ealthz','/../healthz','/a/./b',
    '/healthz\\x','https://x/healthz','/healthz\n','/healthz\r','/healthz\u0000','/é','/'+ 'a'.repeat(128),null,7]) {
    assert.equal(dispatch('GET',path).status,400);
  }
  assert.equal(dispatch(null,'/healthz').status,400);
});
test('headers are restrictive on all response classes', () => {
  for(const r of [dispatch('GET','/healthz'),dispatch('GET','/unknown'),
    dispatch('POST','/healthz'),dispatch('GET','/%00')]) {
    assert.equal(r.headers['cache-control'],'no-store');
    assert.equal(r.headers['x-content-type-options'],'nosniff');
    assert.equal(r.headers['x-frame-options'],'DENY');
    assert.equal(r.headers['referrer-policy'],'no-referrer');
    assert.ok(r.headers['content-security-policy'].includes("frame-ancestors 'none'"));
    assert.equal(Object.isFrozen(r),true);
    assert.equal(Object.isFrozen(r.headers),true);
    assert.equal(r.headers['set-cookie'],undefined);
  }
});
test('untrusted input is not reflected', () => {
  for(const r of [dispatch('GET','/secret-fixture'),dispatch('secret-fixture','/healthz'),
    dispatch('GET','/secret-fixture?')]) assert.ok(!r.body.includes('secret-fixture'));
});
test('capability projections cannot poison later requests', () => {
  const c=capabilities(); c.platforms[0].status='fake'; c.analytics=true;
  assert.equal(capabilities().platforms[0].status,'unqualified');
  assert.equal(capabilities().analytics,false);
});
test('CLI inspection and invalid arguments', () => {
  const cli=fileURLToPath(new URL('../src/cli.mjs',import.meta.url));
  const good=spawnSync(process.execPath,[cli,'capabilities'],{encoding:'utf8'});
  assert.equal(good.status,0); assert.deepEqual(JSON.parse(good.stdout),capabilities());
  const help=spawnSync(process.execPath,[cli,'--help'],{encoding:'utf8'});
  assert.equal(help.status,0); assert.match(help.stdout,/Usage:/);
  const bad=spawnSync(process.execPath,[cli,'secret-fixture'],{encoding:'utf8'});
  assert.equal(bad.status,2); assert.equal(bad.stdout,'');
  assert.ok(!bad.stderr.includes('secret-fixture'));
});
