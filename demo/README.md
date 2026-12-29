# Run TraceDocs Next offline

**[Download the desktop ZIP](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portable.zip)** · [SHA-256 checksums](SHA256SUMS) · [One-minute tour](../README.md#try-it-in-one-minute)

1. Extract the ZIP. If GitHub opens a file preview, choose **Download raw file** first.
2. Open **TraceDocs-Next.html** in a recent desktop version of Chrome or Chromium. Studio opens in English. Use **EN** in the toolbar to select Spanish.
3. Select claim **01** and compare the highlighted sentence with the answer. Select **05** to see a supported statement with a bad citation.

The download contains the HTML with its licenses and [README.txt](README.txt). The browser computes the synthetic example with local rules, without a server or API key. Full reports include the submitted texts. Keep those downloads private. See the [walkthrough](../docs/presentation.md), [measured limits](../BENCHMARK_RESULTS.md) and [data flows](../SECURITY.md).

## Verify a download

On a system with `sha256sum` and `unzip`, place the ZIP and a trusted copy of [SHA256SUMS](SHA256SUMS) in an empty directory. Run these commands there.

```sh
unzip TraceDocs-Next-portable.zip
sha256sum -c SHA256SUMS
```

All three entries should match. A matching digest confirms byte equality with the reference. It cannot authenticate the reference itself.

## Reproduce the package

From the repository root with Node 24, Python 3 and the locked dependencies installed through `npm ci`, run the following after your last build.

```sh
npm run portable
python3 scripts/package-demo.py --check
```

The check compares each archived file with the local build and all three hashes with the manifest. To publish an intentional Studio change, first install the pinned Playwright browser with `npx playwright install chromium` if needed. Then test both ways of opening the HTML and rebuild the two-file archive.

```sh
npm run test:portable
node tests/portable-browser.mjs --file
python3 scripts/package-demo.py
python3 scripts/package-demo.py --check
```

[Project overview](../README.md) · [Developer quickstart](../docs/quickstart.md) · [Language support](../docs/localization.md)
