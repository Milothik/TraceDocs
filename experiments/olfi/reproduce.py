"""Reproduce the second Olfi handoff against the same verified SciFact archive."""
from pathlib import Path
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import tarfile
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / 'benchmark'))
from assets import verified

def manifest_check(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != manifest[path.name]:
        raise ValueError(f'Unexpected file digest: {path.name}')


def run(assets):
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        for f in [*(HERE / 'reference').iterdir(), ROOT / 'acceptance/olfi/acceptance_cases.jsonl']:
            if f.suffix not in ('.mjs', '.py', '.jsonl'):
                continue
            manifest_check(f)
            shutil.copyfile(f, base / f.name)
        args = {'cwd': base, 'check': True}
        subprocess.run(['node', '--test', 'retriever.test.mjs'], **args)
        subprocess.run(['node', 'bench-acceptance.mjs'], **args)
        expected = ['results-acceptance.json', 'case-results-acceptance.jsonl']
        if assets:
            data = base / 'data/data'
            data.mkdir(parents=True)
            with tarfile.open(verified(assets, 'scifact.tar.gz'), 'r:gz') as archive:
                for name in ('claims_dev.jsonl', 'claims_train.jsonl', 'corpus.jsonl'):
                    m = archive.getmember('data/' + name)
                    if not m.isfile() or not (0 < m.size <= 15000000):
                        raise ValueError('Unsafe dataset entry')
                    (data / name).write_bytes(archive.extractfile(m).read())
            for split in ('train', 'dev'):
                subprocess.run(['node', 'bench-scifact.mjs', split], **args)
                expected += ['results-' + split + '.json', 'matched-budget-' + split + '.json']
            subprocess.run([sys.executable, 'matched-budget.py'], **args)
        for name in expected:
            if name.endswith('.jsonl'):
                manifest_check(base / name)
            else:
                stored = HERE / 'results' / name
                manifest_check(stored)
                if json.loads((base / name).read_bytes()) != json.loads(stored.read_bytes()):
                    raise ValueError(f'Results differ: {name}')
            print('MATCH', name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets', nargs='?', type=Path)
    manifest = {n: h for h, n in (line.split() for line in (HERE/'manifest.sha256').read_text().splitlines())}
    run(parser.parse_args().assets)
