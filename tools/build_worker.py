"""Build the TraceDocs Worker and its curated, cited demonstration case."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
assets={}
for file in (root/'public_src').rglob('*'):
    if not file.is_file():continue
    if file.is_symlink(): raise ValueError('Public assets cannot be symlinks')
    if file.name in ('pdf.min.mjs', 'pdf.worker.min.mjs'):continue
    route='/'+file.relative_to(root/'public_src').as_posix()
    mime='text/plain; charset=utf-8'
    if file.suffix=='.html':mime='text/html; charset=utf-8'
    elif file.suffix=='.css':mime='text/css; charset=utf-8'
    elif file.suffix in ('.js','.mjs'):mime='text/javascript; charset=utf-8'
    elif file.suffix=='.md':mime='text/markdown; charset=utf-8'
    elif file.suffix=='.json':mime='application/json; charset=utf-8'
    assets[route]={'type':mime,'body':file.read_text(encoding='utf-8')}
# Aliases reuse a single embedded copy of each large library.
aliases = {'/':'/index.html','/studio/':'/studio/index.html',
    '/vendor/pdf.min.mjs':'/vendor/pdf.min.js',
    '/vendor/pdf.worker.min.mjs':'/vendor/pdf.worker.min.js'}
code='// Generated from public_src; see tools/build_worker.py.\nconst assets='+json.dumps(assets,ensure_ascii=False)+';\n'
for path, original in aliases.items():
    code += f'assets[{json.dumps(path)}]=assets[{json.dumps(original)}];\n'
code+='const demo='+json.dumps(json.loads((root/'public_src/demo.json').read_text()),ensure_ascii=False)+';\n'
code+=(root/'worker/runtime.js').read_text(encoding='utf-8')
(root/'worker/index.js').write_text(code,encoding='utf-8')
print('Built Worker with',len(assets),'assets')
