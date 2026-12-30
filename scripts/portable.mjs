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
      builder.onLoad({filter: /(?:runner|privacy|files)\.js$/}, async ({path}) => {
        let contents = await readFile(path, 'utf8');
        contents = contents.replace("new URL('./audit-worker.js', import.meta.url)", () => workerBlob(audit))
          .replace("new URL('../vendor/pdf.worker.min.js', import.meta.url).href", () => workerBlob(pdf))
          .replace(/    el\('h3', \{\}, 'Jev'\)[\s\S]*?(?=    block\('modal-actions')/, '');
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
let html = (await read('studio/index.html'))
  .replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' + policy + '">')
  .replace(/  <link rel="stylesheet"[\s\S]*?<\/script>/, () => '<style>' + css + '</style><script type="module">' + js + '</script>');
const licenses = await Promise.all(['studio/OFL-dm-sans.txt', 'studio/OFL-source-serif-4.txt', 'vendor/LICENSE-PDFJS.txt', 'vendor/LICENSE-JSZIP.txt'].map(read));
licenses.push(await readFile('LICENSE','utf8'));
html = html.replace('</body>', () => '<template id="licenses">' + licenses.join('\n').replaceAll('&', '&amp;').replaceAll('<','&lt;') + '</template></body>');
await mkdir('dist', { recursive: true });
await writeFile('dist/TraceDocs-Next.html', html);
console.log('Portable Studio built in dist/TraceDocs-Next.html');

// Keep the workspace as a second standalone entry. Only the optional Studio
// link needs a sibling file. A file URL cannot start a module worker by path.
const reviewWorker=await packageJS('../web/impact-worker.js');
const registerWorker=await packageJS('../web/register-worker.js');
const webSource=await packageJS('../web/app.js',{
  plugins:[{
    name:'portable-review',
    setup(builder){
      builder.onLoad({filter:/(?:workspace|register|common|files)\.js$/},async({path})=>{
        let contents=await readFile(path,'utf8');
        if(path.endsWith('/register.js')||path.endsWith('\\register.js')){
          contents='const registerURL='+workerBlob(registerWorker)+';\n'+
            contents.replace("new Worker(new URL('./register-worker.js',import.meta.url),{type:'module'})",'new Worker(registerURL)');
        }
        if(path.endsWith('workspace.js')){
          contents='const inlineWorker='+workerBlob(reviewWorker)+';\n'+
            contents.replace("new Worker(new URL('./impact-worker.js',import.meta.url),{type:'module'})",'new Worker(inlineWorker)');
        }
        if(path.endsWith('common.js')){
          contents=contents.replace("new URL('../studio/index.html?lang='+lang(),import.meta.url)",
            "new URL('./TraceDocs-Next.html?lang='+lang(),location.href)");
        }
        if(path.endsWith('files.js')){
          contents='const inlinePdf='+workerBlob(pdf)+';\n'+
            contents.replace("new URL('../vendor/pdf.worker.min.js', import.meta.url).href",'inlinePdf');
        }
        return {contents,loader:'js'};
      });
    }
  }]
});
const bundled=webSource.replace(/<\/script/gi,'<\\/script');
const styles=await read('studio/fonts.css')+'\n'+await read('web/site.css')+'\n'+await read('web/workspace.css')+'\n'+await read('web/register.css');
const localPolicy=policy.replace(digest(js),digest(bundled)).replace(digest(css),digest(styles));
const reviewHTML=(await read('index.html'))
  .replace('<html lang="en">','<html lang="en" data-static>')
  .replace(/<meta http-equiv="Content-Security-Policy"[^>]+>/,()=>'<meta http-equiv="Content-Security-Policy" content="'+localPolicy+'">')
  .replace(/  <link rel="stylesheet"[\s\S]*?<\/script>/,()=>'<style>'+styles+'</style><script type="module">'+bundled+'</script>')
  .replace('</body>',()=>'<template id="licenses">'+licenses.join('\n').replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template></body>');
if(!reviewHTML.includes('sha256-'+digest(bundled))||reviewHTML.includes('src="./web/'))
  throw new Error('Review portable entry points');
await writeFile('dist/TraceDocs.html',reviewHTML);
console.log('Portable policy review built in dist/TraceDocs.html');
