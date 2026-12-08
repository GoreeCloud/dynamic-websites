import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,rm,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {renderPreview} from '../src/preview.ts';
import {buildPreview} from '../scripts/render-preview.mjs';
import {capabilities} from '../src/core.mjs';

test('React server rendering is deterministic and declares preview limits',()=>{
  const a=renderPreview();
  assert.equal(a,renderPreview());
  assert.ok(a.startsWith('<!doctype html>'));
  assert.match(a,/<html lang="en"/);
  assert.match(a,/No live service, authentication, telemetry or account data is connected/);
  assert.equal((a.match(/<h1\b/g)||[]).length,1);
  assert.match(a,/href="#main"/);
  assert.match(a,/<main id="main"/);
});
test('six platform names and unqualified states come from the reference core',()=>{
  const a=renderPreview();
  for(const p of capabilities().platforms) assert.ok(a.includes(p.name));
  assert.equal((a.match(/Not qualified/g)||[]).length,6);
});
test('only local stylesheets and approved official navigation links',()=>{
  const a=renderPreview();
  assert.ok(!/<script\b|<iframe\b|\bon\w+=|\bstyle=/i.test(a));
  assert.deepEqual([...a.matchAll(/<link[^>]+href="([^"]+)"/g)].map(x=>x[1]),['./assets/tokens.css','./assets/components.css','./assets/preview.css']);
  assert.deepEqual([...new Set([...a.matchAll(/href="(https:[^"]+)"/g)].map(x=>x[1]))],['https://www.goreecloud.com/','https://github.com/GoreeCloud','https://github.com/GoreeCloud/dynamic-websites']);
});
test('preview bundle retains exact released UI CSS and private local output',async()=>{
  const dir=await buildPreview();
  try {
    assert.equal((await stat(dir)).mode&0o777,0o700);
    assert.deepEqual((await readdir(dir)).sort(),['LICENSE.txt','assets','index.html']);
    assert.equal(await readFile(join(dir,'index.html'),'utf8'),renderPreview());
    for(const name of ['tokens.css','components.css']) {
      const bytes=await readFile(new URL(import.meta.resolve('@goreecloud/ui/'+name)));
      assert.deepEqual(await readFile(join(dir,'assets',name)),bytes);
    }
    assert.deepEqual(await readFile(join(dir,'assets','preview.css')),await readFile(new URL('../src/preview.css',import.meta.url)));
    assert.deepEqual(await readFile(join(dir,'LICENSE.txt')),await readFile(new URL('../LICENSE',import.meta.url)));
    assert.deepEqual(await readFile(join(dir,'assets','GC-UI-LICENSE.txt')),await readFile(new URL('../LICENSE',import.meta.resolve('@goreecloud/ui/tokens.css'))));
    assert.equal((await stat(join(dir,'index.html'))).mode&0o777,0o600);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
