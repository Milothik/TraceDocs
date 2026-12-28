"""Explicit, optional downloads for SciFact and ONNX controls. Standard library only."""
import argparse
import hashlib
import json
from pathlib import Path
import tarfile
import tempfile
from urllib.request import urlopen


DENSE = 'https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/1110a243fdf4706b3f48f1d95db1a4f5529b4d41/'
NLI = 'https://huggingface.co/MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli/resolve/0a71e92a985b6e1ad1828cf67ce9c459639c1dca/onnx/'
ASSETS = {
    'scifact.tar.gz': ('https://scifact.s3-us-west-2.amazonaws.com/release/latest/data.tar.gz',
                       3115079, '11c621288d41ac144d29b13b0f8503b3820b7d6e8b1f6ff24dff335c196d76be'),
    'minilm.json': (DENSE + 'tokenizer.json', 466247,
                    'be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037'),
    'minilm.onnx': (DENSE + 'onnx/model.onnx', 90405214,
                    '6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452'),
    'nli.json': (NLI + 'tokenizer.json', 17082854,
                 'b2116c05e7305eea30394284760789681c5b3440dd4cd9a8c77539da68f9e8a6'),
    'nli.onnx': (NLI + 'model.onnx', 428127016,
                 '79f8cda2b1230585a95ea0514a6f1bd21c5c986ba0529bb3261213a3e195fa6e'),
}


def verified(root, name):
    _, size, sha = ASSETS[name]
    path = root / name
    if not path.is_file() or path.stat().st_size != size:
        raise ValueError(f'Missing or wrong size for {name}. Run assets.py fetch first.')
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    if h.hexdigest() != sha:
        raise ValueError(f'Unexpected SHA-256 for {name}')
    return path


def fetch(root, name):
    url, size, _ = ASSETS[name]
    target = root / name
    if not target.exists():
        root.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=root) as tmp:
            total = 0
            with urlopen(url, timeout=120) as src, (Path(tmp) / name).open('xb') as out:
                while chunk := src.read(1024 * 1024):
                    total += len(chunk)
                    if total > size:
                        raise ValueError('Download larger than expected')
                    out.write(chunk)
            verified(Path(tmp), name).rename(target)
    print(f'Verified {verified(root, name)}')


def rows(root):
    # Verify the full compressed archive before parsing it. Never extract paths.
    with tarfile.open(verified(root, 'scifact.tar.gz'), 'r:gz') as archive:
        def read(name):
            item = archive.getmember('data/' + name)
            if not item.isreg() or item.size > 24_000_000:
                raise ValueError('Invalid SciFact member')
            return map(json.loads, archive.extractfile(item))
        docs = {r['doc_id']: r for r in read('corpus.jsonl')}
        claims = list(read('claims_dev.jsonl'))
    if len(docs) != 5183 or len(claims) != 300:
        raise ValueError('Unexpected dataset shape')

    # Group any claims sharing a cited abstract, including transitively.
    components = {k: k for k in docs}

    def find(doc):
        while components[doc] != doc:
            doc = components[doc]
        return doc

    for r in claims:
        for d in dict.fromkeys(r['cited_doc_ids']):
            a, b = find(d), find(r['cited_doc_ids'][0])
            components[max(a, b)] = min(a, b)
    for r in claims:
        submitted, evidence, rationales, labels = [], {}, [], set()
        for d in dict.fromkeys(r['cited_doc_ids']):
            doc = docs[d]
            # One line per annotated sentence. Preserve original zero-based
            # sentence identity by a documented +1 index in the new text.
            text = '\n'.join(' '.join(t.split()) for t in doc['abstract'])
            submitted.append({'id': f'S{d}', 'name': doc['title'], 'text': text})
            for rationale in r['evidence'].get(str(d), []):
                labels.add(rationale['label'])
                ids = [f'S{d}:{i + 1}' for i in rationale['sentences']]
                rationales.append(ids)
                for key in ids:
                    evidence[key] = {'SUPPORT': 'SUPPORTS', 'CONTRADICT': 'CONTRADICTS'}[rationale['label']]
        if len(labels) > 1 or not set(map(int, r['evidence'])).issubset(r['cited_doc_ids']):
            raise ValueError('Mixed labels or missing reference')
        status = {'SUPPORT': 'SUPPORTED', 'CONTRADICT': 'CONTRADICTED', None: 'INSUFFICIENT_EVIDENCE'}[next(iter(labels), None)]
        yield {'id': f"scifact-{r['id']}", 'group': f"paper-{find(r['cited_doc_ids'][0])}",
               'split': 'external', 'origin': 'SciFact-dev', 'domain': 'science', 'lang': 'en',
               'kind': 'cited-abstract', 'input': {'claim': r['claim'], 'documents': submitted},
               'gold': {'status': status, 'evidence': evidence, 'rationales': rationales}}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['fetch', 'rows'])
    parser.add_argument('root', type=Path)
    parser.add_argument('--models', action='store_true', help='also fetch 536 MB of local ONNX controls')
    args = parser.parse_args()
    if args.action == 'fetch':
        for name in (ASSETS if args.models else ['scifact.tar.gz']):
            fetch(args.root, name)
    else:
        for row in rows(args.root):
            print(json.dumps(row, ensure_ascii=True))
