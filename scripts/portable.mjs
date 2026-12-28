import { build } from 'esbuild';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const read = p => readFile(resolve('public_src', p), 'utf8');
const packageJS = async (entry, extra = {}) => (await build({
  entryPoints: ['public_src/studio/' + entry], bundle: true, format: 'esm', target: 'es2022',
  write: false, minify: true, legalComments: 'inline', ...extra
})).outputFiles[0].text;
const audit = await packageJS('audit-worker.js');
const pdf = await read('vendor/pdf.worker.min.js');
const workerBlob = source => 'URL.createObjectURL(new Blob([' + JSON.stringify(source) + '],{type:"text/javascript"}))';
const source = await packageJS('studio.js', {
  plugins: [{
    name: 'local-assets',
    setup(builder) {
      builder.onLoad({filter: /(?:runner|privacy|files|studio)\.js$/}, async ({path}) => {
        let contents = await readFile(path, 'utf8');
        contents = contents.replace("new URL('./audit-worker.js', import.meta.url)", () => workerBlob(audit))
          .replace("new URL('../vendor/pdf.worker.min.js', import.meta.url).href", () => workerBlob(pdf))
          .replace(/    el\('h3', \{\}, 'Jev'\)[\s\S]*?(?=    block\('modal-actions')/, '')
          .replace("(navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en')", "'es'");
        return {contents, loader:'js'};
      });
    }
  }]
});
const js = source.replace(/<\/script/gi, '<\\/script');
const css = await read('studio/fonts.css') + '\n' + await read('studio/studio.css');
const digest = value => createHash('sha256').update(value.replace(/\r\n?/g, '\n')).digest('base64');
const policy = [
  "default-src 'none'", "script-src 'sha256-" + digest(js) + "' blob:", "style-src 'sha256-" + digest(css) + "'",
  "img-src data: blob:", "font-src data: blob:", "worker-src blob:", "connect-src 'none'",
  "object-src 'none'", "base-uri 'none'", "form-action 'none'"
].join('; ');
let html = (await read('studio/index.html')).replace('lang="en"', 'lang="es"')
  .replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' + policy + '">')
  .replace(/  <link rel="stylesheet"[\s\S]*?<\/script>/, () => '<style>' + css + '</style><script type="module">' + js + '</script>');
const licenses = await Promise.all(['studio/OFL-dm-sans.txt', 'studio/OFL-source-serif-4.txt', 'vendor/LICENSE-PDFJS.txt', 'vendor/LICENSE-JSZIP.txt'].map(read));
licenses.push(await readFile('LICENSE','utf8'));
html = html.replace('</body>', () => '<template id="licenses">' + licenses.join('\n').replaceAll('&', '&amp;').replaceAll('<','&lt;') + '</template></body>');
await mkdir('dist', { recursive: true });
await writeFile('dist/TraceDocs-Next.html', html);
console.log('Portable Studio built in dist/TraceDocs-Next.html');
