"""Audit token counts and identify all truncated pairs, without re-running inference."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess

os.environ['TOKENIZERS_PARALLELISM'] = 'false'
from tokenizers import Tokenizer
from assets import verified, ASSETS


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets', type=Path)
    parser.add_argument('predictions', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    payload = json.loads(args.predictions.read_text())
    if payload['schema'] != 'tracedocs.predictions.v1':
        raise ValueError('Unknown prediction format')
    if payload['hashes'] != {k: v[2] for k, v in ASSETS.items() if not k.endswith('.gz')}:
        raise ValueError('Model identifiers differ')
    lines = subprocess.check_output(['node', str(Path(__file__).with_name('input.mjs')),
                                     payload['split'], str(args.assets)])
    if payload['inputDigest'] != hashlib.sha256(lines).hexdigest():
        raise ValueError('Model input mismatch')
    rows = [json.loads(line) for line in lines.splitlines()]
    for arm, name in [('dense','minilm'), ('nli','nli')]:
        tokenizer = Tokenizer.from_file(str(verified(args.assets, name + '.json')))
        tokenizer.enable_truncation(max_length=256)
        tokenizer.no_padding()
        total = 0
        for row in rows:
            entry = payload['rows'][row['hash']][arm]
            inputs = [row['claim'], *row['texts']] if arm == 'dense' else [
                (text, row['claim']) for text in row['texts']]
            tokens = tokenizer.encode_batch(inputs)
            indices = [i for i,t in enumerate(tokens) if t.overflowing]
            if (len(tokens) != entry['inputs'] or sum(len(t.ids) for t in tokens) != entry['tokens']
                    or len(indices) != entry['truncations']):
                raise ValueError('Tokenization diverged from model run')
            entry['truncatedIndices'] = indices
            total += len(indices)
        print(f'{arm}: {total} truncated inputs')
    with args.output.open('x') as out:
        json.dump(payload, out, allow_nan=False)


if __name__ == '__main__':
    main()
