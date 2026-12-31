# Browser libraries

Reproduce the reviewed browser assets with npm pack --ignore-scripts for pdfjs-dist@6.5.438 and jszip@3.10.2. Extract PDF.js legacy/build/pdf.min.mjs and legacy/build/pdf.worker.min.mjs into this folder. Copy them byte-for-byte to the .js suffix for compatibility with hosts that lack the .mjs MIME mapping. Extract JSZip dist/jszip.min.js. Copy the license files as well. See THIRD_PARTY_NOTICES.md.

The expected hashes in tests/vendor.test.mjs cover files outside package-lock.json. Review advisories separately from npm audit for these vendored modules. On 2026-12-28 the npm advisory service listed the previous PDF.js 5.6.205 in GHSA-hq66-cqwq-w95j. Do not mix old and new browser assets.
