import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { syntheticCases, validateCases, digest, blocksFor } from './cases.mjs';

export const splits = ['development', 'calibration', 'test', 'external'];

export function loadCases(split, assets) {
  assert.ok(splits.includes(split), 'Choose one of ' + splits.join(', '));
  if (split !== 'external') return syntheticCases().filter(c => c.split === split);
  assert.ok(assets, 'Pass an assets folder with verified SciFact data');
  const output = execFileSync(process.env.TRACEDOCS_PYTHON || 'python3',
    [fileURLToPath(new URL('assets.py', import.meta.url)), 'rows', resolve(assets)],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  return validateCases(output.trim().split('\n').map(line => JSON.parse(line)));
}

export const caseHash = c => digest(JSON.stringify(c.input));

// Only inputs for the model. Never include a label, rationale or aggregate.
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const cases = loadCases(process.argv[2], process.argv[3]);
  for (const c of cases) console.log(JSON.stringify({
    hash: caseHash(c), claim: c.input.claim, texts: blocksFor(c.input).map(b => b.text)
  }));
}
