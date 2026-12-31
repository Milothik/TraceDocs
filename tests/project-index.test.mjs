import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { jsonBlocks, textBlocks, projectZipBlocks } from '../public_src/project_index.mjs';

const require = createRequire(import.meta.url);
require('../public_src/vendor/jszip.min.js');
const JSZip = globalThis.JSZip;

test('JSON arrays of project records become individually addressable passages', () => {
  const blocks = jsonBlocks(JSON.stringify({
    records: [{ id: 'REC-001', title: 'Sample finding', category: 'research', keywords: ['retrieval', 'evidence'] }],
    relationships: [{ id: 'LINK-1', source: 'REC-001', predicate: 'supports', target: 'claim-1', confidence: 0.9 }],
    indices: { lookup: ['source reference'] },
  }));
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].heading, 'records / REC-001');
  assert.equal(blocks[0].location, 'JSON pointer /records/0');
  assert.match(blocks[0].text, /title: Sample finding/);
  assert.equal(blocks[1].heading, 'relationships / LINK-1');
  assert.equal(blocks[1].location, 'JSON pointer /relationships/0');
  assert.match(blocks[2].text, /source reference/);
});

test('source text is chunked with line references and code symbols as headings', () => {
  const blocks = textBlocks('class Atlas:\n    def find_path(self, source, target):\n' + '    value = "x"\n'.repeat(300), 'py');
  assert.equal(blocks[0].heading, 'class Atlas');
  assert.equal(blocks[0].location, 'line 1');
  assert.equal(blocks[1].heading, 'def find_path');
  assert.ok(blocks.every(block => block.text.length <= 2600));
});

test('ZIP indexing reads safe project files and excludes credential files', async () => {
  const zip = new JSZip();
  zip.file('README.md', '# Sample project\nThis file is indexed.');
  zip.file('src/index.js', 'export function answer() { return 42; }');
  zip.file('.env', 'PRIVATE_KEY=do-not-index');
  zip.file('credentials.txt', 'password=do-not-index');
  const archive = await zip.generateAsync({ type: 'uint8array' });
  const { blocks } = await projectZipBlocks({ arrayBuffer: async () => archive.buffer.slice(archive.byteOffset, archive.byteOffset + archive.byteLength) }, JSZip);
  assert.ok(blocks.some(block => /Sample project/.test(block.text)));
  assert.ok(blocks.some(block => /function answer/.test(block.text)));
  assert.ok(blocks.every(block => !/PRIVATE_KEY|do-not-index|password=/.test(block.text)));
});

test('JSON preserves nested arrays, escaped pointers, long records and large metadata arrays', () => {
  const data = { 'a/b~': [{ id: 0, items: [{ text: 'x'.repeat(6000) + 'END' }] }],
    values: Array.from({ length: 1001 }, (_, i) => i) };
  const blocks = jsonBlocks(JSON.stringify(data));
  assert.equal(blocks[0].location, 'JSON pointer /a~1b~0/0 · part 1');
  assert.ok(blocks.every(b => b.text.length <= 2600));
  assert.match(blocks.map(b => b.text).join(''), /END.*1000/);
  assert.equal(jsonBlocks('[{"id":42}]')[0].location, 'JSON pointer /0');
});

test('source and paragraph continuations preserve Unicode at the boundary', async () => {
  const { splitBlock } = await import('../public_src/project_index.js');
  for (const limit of [2600, 3500]) {
    const text = 'a'.repeat(limit - 1) + '🌱final';
    const blocks = limit === 2600 ? textBlocks(text, 'txt') : splitBlock({ text, location: 'paragraph 1' });
    assert.equal(blocks.length, 2);
    assert.equal(blocks[1].text, '🌱final');
    assert.equal(blocks.map(b => b.text).join(''), text);
  }
});
