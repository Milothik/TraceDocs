"""Run the optional local model controls. No remote services or labels."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import time

os.environ['TOKENIZERS_PARALLELISM'] = 'false'
import numpy as np
import onnxruntime as rt
import psutil
from tokenizers import Tokenizer

from assets import verified, ASSETS


def model(root, name):
    tok = Tokenizer.from_file(str(verified(root, name + '.json')))
    tok.enable_truncation(max_length=256)
    tok.enable_padding(pad_id=0 if name == 'minilm' else 1,
                       pad_token='[PAD]' if name == 'minilm' else '<pad>')
    options = rt.SessionOptions()
    options.intra_op_num_threads = 1
    options.inter_op_num_threads = 1
    session = rt.InferenceSession(str(verified(root, name + '.onnx')),
                                  providers=['CPUExecutionProvider'], sess_options=options)

    def evaluate(inputs):
        start = time.perf_counter()
        values, count, truncations = [], 0, 0
        for offset in range(0, len(inputs), 16):
            tokens = tok.encode_batch(inputs[offset:offset + 16])
            batch = {key: np.array([getattr(t, source) for t in tokens], dtype=np.int64)
                     for key, source in [('input_ids', 'ids'), ('attention_mask', 'attention_mask')]}
            count += int(batch['attention_mask'].sum())
            truncations += sum(bool(t.overflowing) for t in tokens)
            if name == 'minilm':
                batch['token_type_ids'] = np.array([t.type_ids for t in tokens], dtype=np.int64)
            logits = session.run(None, batch)[0]
            if name == 'minilm':
                mask = batch['attention_mask'][:, :, None].astype(np.float32)
                pooled = (logits * mask).sum(axis=1) / mask.sum(axis=1)
                result = pooled / np.linalg.norm(pooled, axis=1, keepdims=True)
            else:
                exps = np.exp(logits - logits.max(axis=1, keepdims=True))
                result = exps / exps.sum(axis=1, keepdims=True)
            values.extend(result)
        array = np.stack(values)
        if name == 'minilm':
            array = array[1:] @ array[0]
        if not np.all(np.isfinite(array)):
            raise ValueError('Non-finite predictions')
        return dict(values=array.tolist(), ms=(time.perf_counter() - start) * 1000, tokens=count,
                    inputs=len(inputs), truncations=truncations)
    return evaluate


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets', type=Path)
    parser.add_argument('split', choices=['development', 'calibration', 'test', 'external'])
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.output.exists():
        raise FileExistsError('Refusing to overwrite an existing prediction file')
    cmd = ['node', str(Path(__file__).with_name('input.mjs')), args.split, str(args.assets)]
    lines = subprocess.check_output(cmd, env={**os.environ, 'TRACEDOCS_PYTHON': sys.executable})
    rows = [json.loads(line) for line in lines.splitlines()]
    rt.disable_telemetry_events()
    start = time.perf_counter()
    dense = model(args.assets, 'minilm')
    nli = model(args.assets, 'nli')
    setup = time.perf_counter() - start
    process = psutil.Process()
    rss = process.memory_info().rss
    # Persist non-text scores and timing incrementally, keyed by all inputs,
    # weights and the scoring program. A new run can recover interrupted work.
    args.output.parent.mkdir(exist_ok=True, parents=True)
    identity = hashlib.sha256(lines + Path(__file__).read_bytes() +
                              json.dumps(ASSETS, sort_keys=True).encode()).hexdigest()
    checkpoint = args.output.with_suffix('.' + identity + '.partial')
    output = json.loads(checkpoint.read_text()) if checkpoint.exists() else {}
    for i, row in enumerate(rows):
        if i % 20 == 0:
            print(f"{i}/{len(rows)} · {time.perf_counter() - start:.1f}s", flush=True)
        if row['hash'] in output:
            continue
        claim = row['claim']
        texts = row['texts']
        output[row['hash']] = {
            'dense': dense([claim, *texts]),
            'nli': nli([(text, claim) for text in texts]),
        }
        rss = max(rss, process.memory_info().rss)
        if (i + 1) % 10 == 0:
            tmp = checkpoint.with_suffix('.tmp')
            tmp.write_text(json.dumps(output, allow_nan=False))
            tmp.replace(checkpoint)
    payload = dict(schema='tracedocs.predictions.v1', split=args.split, setupSeconds=setup,
                   hashes={k: v[2] for k, v in ASSETS.items() if not k.endswith('.gz')},
                   inputDigest=hashlib.sha256(lines).hexdigest(),
                   sampledRssBytes=rss, rows=output)
    args.output.parent.mkdir(exist_ok=True, parents=True)
    with args.output.open('x') as out:
        json.dump(payload, out, allow_nan=False)
    checkpoint.unlink(missing_ok=True)
    print(f"Completed {len(rows)} examples in {time.perf_counter() - start:.2f} seconds.")


if __name__ == '__main__':
    main()
