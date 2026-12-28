"""Private stdin/stdout process. Never log inputs. No network or remote code."""
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'benchmark'))
from predict import model


def emit(data):
    print(json.dumps(data, allow_nan=False, separators=(',', ':')), flush=True)


def main():
    evaluate = model(Path(sys.argv[1]), 'nli')
    emit({'ready': True})
    while True:
        line = sys.stdin.buffer.readline(65537)
        if not line:
            return
        if not line.endswith(b'\n') or len(line) > 65536:
            return
        req = json.loads(line)
        number = req['id']
        try:
            a, b = req['passage'], req['claim']
            if not isinstance(a, str) or not isinstance(b, str) or len(a) > 4000 or len(b) > 2000:
                raise ValueError()
            result = evaluate([(a, b)])
            # A truncated premise is not a full-fragment observation.
            if result['truncations']:
                emit({'id': number, 'error': 'TRUNCATED'})
            else:
                emit({'id': number, 'values': result['values'][0], 'tokens': result['tokens']})
        except Exception:
            emit({'id': number, 'error': 'LOCAL_MODEL_FAILED'})


if __name__ == '__main__':
    try:
        main()
    except Exception:
        sys.exit(1)
