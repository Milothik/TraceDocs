import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

test('vendored browser assets match reviewed npm tarballs across both legacy URL suffixes', async () => {
  for (const [module, digest] of Object.entries({
    jszip: '7f839b2d4688b845c105ebf5d2f9803075f91ea0fe72bdaac176c3a04dd3d2c1',
    pdf: '3a88402882cfa3e7e72c2c9b5149f52f0f88baf1c5b62aa11a41abdbc2072440',
    'pdf.worker': '1e64c8240e54735ec5913b37acd5134747799cb8c6bb3777c70adbc01232d2aa'
  })) {
    for (const ext of module === 'jszip' ? ['js'] : ['js','mjs']) {
      const buf = await readFile(new URL('../public_src/vendor/' + module + '.min.' + ext, import.meta.url));
      assert.equal(createHash('sha256').update(buf).digest('hex'), digest);
    }
  }
});
