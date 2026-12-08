// SPDX-License-Identifier: Apache-2.0
import {mkdir, mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {renderPreview} from '../src/preview.ts';

export async function buildPreview() {
  const dir = await mkdtemp(join(tmpdir(), 'gc-dynamic-preview-'));
  try {
    await mkdir(join(dir,'assets'), {mode:0o700});
    const files = [
      ['tokens.css', import.meta.resolve('@goreecloud/ui/tokens.css')],
      ['components.css', import.meta.resolve('@goreecloud/ui/components.css')],
      ['preview.css', new URL('../src/preview.css',import.meta.url).href],
      ['GC-UI-LICENSE.txt', new URL('../LICENSE',import.meta.resolve('@goreecloud/ui/tokens.css')).href],
    ];
    for (const [name, url] of files) {
      await writeFile(join(dir,'assets',name),await readFile(new URL(url)),{flag:'wx',mode:0o600});
    }
    await writeFile(join(dir,'LICENSE.txt'),await readFile(new URL('../LICENSE',import.meta.url)),{flag:'wx',mode:0o600});
    await writeFile(join(dir,'index.html'),renderPreview(),{flag:'wx',mode:0o600});
    return dir;
  } catch (error) {
    await rm(dir,{recursive:true,force:true});
    throw error;
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.length!==2) {
    console.error('No arguments supported.');
    process.exitCode=2;
  } else {
    console.log(join(await buildPreview(),'index.html'));
  }
}
