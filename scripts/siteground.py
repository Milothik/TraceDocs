"""Build the additive, static SiteGround handoff. No server files or credentials."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import stat
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public_src'
OUT = ROOT / 'dist' / 'siteground'
# Opt in individual files. A stray file in an allowed directory is still private.
FILES = {
    'web': """app.js common.js example.js export.js handoff.js sop.js home.js impact-worker.js providers.js results.js
              session.js site.css workspace.css workspace.js register.js register-copy.js register-forms.js register-worker.js register-view.js register.css""",
    'studio': """OFL-dm-sans.txt OFL-source-serif-4.txt agent.js audit-worker.js
                 editor.js example.js fonts.css index.html locale.js model.js privacy.js
                 reader.js report.js runner.js status.js studio.css studio.js ui.js views.js""",
    'next': """annotations.js archive.js citations.js claims.js compare.js decision.js
               execution.js files.js graph.js impact.js index.js local.js olfi.js plan.js
               queue.js receipt.js replay.js review.js scope.js source.js registry.js registry-read.js registry-model.js registry-state.js registry-graph.js registry-demo.js registry-fixture.js""",
    'vendor': """LICENSE-JSZIP.txt LICENSE-PDFJS.txt jszip.min.js pdf.min.js pdf.worker.min.js"""
}
PROVIDER = b"export { createJevProvider } from './jev.js';\n"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(path):
    if not path.is_file() or path.is_symlink() or path.resolve() != path:
        raise ValueError(f'Unsafe asset {path.name}')
    return path.read_bytes().replace(b'\r\n', b'\n')


def manifest(payload):
    return ''.join(f'{digest(data)}  {name}\n' for name, data in sorted(payload.items())).encode()


def package():
    raw = {'LICENSE.txt': read(ROOT / 'LICENSE'),
           'THIRD_PARTY_NOTICES.txt': read(ROOT / 'THIRD_PARTY_NOTICES.md').replace(b'public_src/', b'')}
    for folder, names in FILES.items():
        for name in names.split():
            path = folder + '/' + name
            data = read(PUBLIC / path)
            # The static app never evaluates via a remote provider.
            if path == 'next/index.js':
                if data.count(PROVIDER) != 1:
                    raise ValueError('Review the static export surface')
                data = data.replace(PROVIDER, b'')
            if path == 'studio/index.html':
                security = b'<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\'; font-src \'self\' data:; img-src \'self\' data: blob:; worker-src \'self\'; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'">'
                data = data.replace(b'<head>', b'<head>\n  ' + security)
            raw[path] = data
    entry = read(PUBLIC / 'index.html')
    if entry.count(b'<html lang="en">') != 1:
        raise ValueError('Check Classic link handling for the standalone site')
    entry = entry.replace(b'<html lang="en">', b'<html lang="en" data-static>')
    prefix = 'td-' + digest(manifest(raw) + entry)[:16]
    for folder in (b'web', b'studio'):
        entry = entry.replace(b'"./'+folder+b'/', b'"./'+prefix.encode()+b'/'+folder+b'/')
    payload = {prefix + '/' + key: value for key, value in raw.items()}
    payload['index.html'] = entry
    stream = io.BytesIO()
    with ZipFile(stream, mode='w') as archive:
        for name, value in sorted(payload.items()):
            info = ZipInfo(name, date_time=(2026, 12, 28, 0, 0, 0))
            info.create_system = 3
            info.external_attr = (stat.S_IFREG | 0o644) << 16
            archive.writestr(info, value, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(io.BytesIO(stream.getvalue())) as archive:
        if archive.testzip() is not None or any(archive.read(k) != v for k,v in payload.items()):
            raise ValueError('Archive verification failed')
    name = 'TraceDocs-SiteGround-' + prefix[3:] + '.zip'
    files = {name: stream.getvalue(), 'files.sha256': manifest(payload)}
    files['SHA256SUMS'] = manifest(files)
    return files, {'file': name, 'directory': prefix, 'members': len(payload),
                   'sha256': digest(files[name]), 'bytes': len(files[name])}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Compare an existing build byte for byte')
    parser.add_argument('--extract', type=Path, help='Also extract to a new, empty testing directory')
    args = parser.parse_args()
    files, meta = package()
    if OUT.resolve() != OUT:
        raise ValueError('Unsafe output directory')
    for name, content in files.items():
        path = OUT / name
        if path.is_symlink():
            raise ValueError('Unsafe output file')
        if args.check:
            if path.read_bytes() != content:
                raise ValueError('Rebuild required for ' + name)
        else:
            OUT.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
    if args.extract:
        args.extract.mkdir(parents=True, exist_ok=False)
        with ZipFile(OUT / meta['file']) as archive:
            archive.extractall(args.extract)
    print(json.dumps(meta, indent=2))


if __name__ == '__main__':
    main()
