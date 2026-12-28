# Decision record

## 001 · Base and boundaries · 2026-12-28

Build from 32f5837. Preserve the classic question flow. Add claim auditing as a separate versioned contract and share portable JavaScript modules across browser and Node. Keep the existing PHP and Worker question surfaces compatible. Do not replicate the new decision policy in PHP. A graph is a projection of source and evaluation records, so a separate graph database is unnecessary until traversal or persistence measurements justify it.

## 002 · PDF build and portability

The 6.5.438 modern PDF.js build worked in Chromium but failed two independent text fixtures on Node 24.22.3 because Uint8Array.toHex is absent. Adopt the legacy distribution from the same verified release in both interfaces. Use the loading task for cleanup. Never evaluate document actions. Clip observed rectangles to the visible page. Withhold untrusted geometry and keep exact text references.

An offline file URL can yield a worker with an opaque origin unable to run SubtleCrypto. In that case run the same engine cooperatively in the secure page. The hosted Studio keeps a disposable dedicated worker.
