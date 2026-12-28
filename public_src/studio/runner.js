export function evaluate(input, signal, progress) {
  // A file: page is a secure context in Chromium, its blob: worker can
  // have an opaque origin without SubtleCrypto. Use cooperative scheduling.
  if (location.protocol === 'file:') {
    return import('../next/index.js').then(({verifyAnswer}) =>
      verifyAnswer({ ...input, signal, onProgress: progress, mode: 'audit' }));
  }
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('./audit-worker.js', import.meta.url), { type: 'module' });
    const abort = () => finish(null, signal.reason);
    function finish(report, error) {
      signal.removeEventListener('abort', abort);
      worker.terminate();
      if (error) reject(error);
      else resolve(report);
    }
    const fail = () => finish(null, Error('audit_failed'));
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = fail;
    worker.onmessageerror = fail;
    worker.onmessage = ({ data }) => {
      if (data.failed) fail();
      else if (data.report) finish(data.report);
      else progress?.(data);
    };
    try { worker.postMessage(input); }
    catch { fail(); }
  });
}
