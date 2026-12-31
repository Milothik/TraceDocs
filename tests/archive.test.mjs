import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { archive, readEntry } from '../public_src/next/archive.js';
import { readDocument } from '../public_src/next/files.js';
import { projectZipBlocks } from '../public_src/project_index.js';
createRequire(import.meta.url)('../public_src/vendor/jszip.min.js');

async function zip(files) {
  const z = new JSZip();
  for (const [path, data] of Object.entries(files)) z.file(path, data);
  return z.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
}

test('rejects unsafe paths, excessive expansion, entry and archive size limits', async () => {
  await assert.rejects(archive(await zip({ '../demo.txt': 'abc' }), JSZip));
  await assert.rejects(archive(await zip({ 'data.txt': '0'.repeat(100000) }), JSZip), /expansion/);
  const z = await archive(await zip({ 'demo.txt': 'sample' }), JSZip);
  assert.throws(() => readEntry(z.file('demo.txt'), 5), /limit/);
  await assert.rejects(archive(new ArrayBuffer(8), JSZip));
  await assert.rejects(readDocument({ name: 'large.docx', size: 26 * 1024 ** 2 }));
});

test('excludes common secret paths, returns UTF-8 bytes and normalizes no source characters', async () => {
  const data = await zip({ 'docs/about.md': '🌱', 'token.txt': 'private', 'private-key.js': 'private' });
  const out = await projectZipBlocks({ size: data.byteLength, arrayBuffer: async () => data }, JSZip);
  assert.equal(out.files, 1);
  assert.equal(out.bytes, 4);
  assert.equal(out.blocks[0].text, '🌱');
});
