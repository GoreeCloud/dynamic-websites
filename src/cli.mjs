// SPDX-License-Identifier: Apache-2.0
import {capabilities} from './core.mjs';
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === 'capabilities') {
  console.log(JSON.stringify(capabilities(), null, 2));
} else if (args.length === 1 && args[0] === '--help') {
  console.log('Usage: node src/cli.mjs capabilities');
} else {
  console.error('Unsupported invocation. Use --help.');
  process.exitCode = 2;
}
