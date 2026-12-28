import { verifyAnswer } from '../next/index.js';

// One dedicated worker per audit. Termination cancels CPU-bound local scans
// without interrupting the reader, or giving a late result another UI session.
self.onmessage = async ({ data }) => {
  let last = -Infinity;
  try {
    const report = await verifyAnswer({
      documents: data.documents, answer: data.answer, mode: 'audit',
      onProgress({ completed, total }) {
        const now = performance.now();
        if (completed === total || now - last > 80) {
          self.postMessage({ completed, total });
          last = now;
        }
      },
    });
    self.postMessage({ report });
  } catch {
    // Don't echo the user's source text through thrown exceptions.
    self.postMessage({ failed: true });
  }
};
