import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

test('vendored browser assets match reviewed npm tarballs across both legacy URL suffixes', async () => {
  for (const [module, digest] of Object.entries({
    jszip: '7f839b2d4688b845c105ebf5d2f9803075f91ea0fe72bdaac176c3a04dd3d2c1',
    pdf: '522ad2c83bc8a0010e7f0cc60d0892b77c8d2bf2c9702dc12288311d94270f42',
    'pdf.worker': 'b4c8353ded0d88d2e2009574a29eb4e0c3ff7e942ecdf51ef5f71566a9667f31'
  })) {
    for (const ext of module === 'jszip' ? ['js'] : ['js','mjs']) {
      const buf = await readFile(new URL('../public_src/vendor/' + module + '.min.' + ext, import.meta.url));
      assert.equal(createHash('sha256').update(buf).digest('hex'), digest);
    }
  }
});
