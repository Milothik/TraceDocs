# Run TraceDocs Next offline

**[Download the desktop ZIP](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portable.zip)** · [SHA-256 checksums](SHA256SUMS) · [One-minute tour](../README.md#try-it-in-one-minute)

**New in the download** · Choose **Trace dependencies** in TraceDocs.html. Select **BOT-02** and trace its stale review back to **SPEC-17**. [Walk through the register](../docs/register.md). To transfer your own comparison, supply both dates and choose **Track these statements**. Save any existing register before replacing it. The full history contains private source text.

1. Extract the ZIP. If GitHub opens a file preview, choose **Download raw file** first.
2. Open **TraceDocs.html** in a recent desktop version of Chrome or Chromium. Choose **Review a procedure** for the [industrial walkthrough](../docs/industrial-review.md) or **Try a policy example** for the steps below. Select **ES** to switch to Spanish.
3. Choose answer **01** to see a changed duration, **02** to inspect a separate exception and **03** for a moved citation. Select **Use my documents** for a private review.
4. For a single answer across several documents, open **TraceDocs-Next.html** or select **Evidence Studio**. Its original five-claim demonstration is unchanged.

Keep the two HTML files beside each other. Each contains the code, fonts, libraries and licenses needed to run it. [README.txt](README.txt) includes both tours. Local reviews run without an account, server or API key. The GitHub documentation links require a network connection. The downloadable ZIP is for desktop use. Build the [static website](../docs/siteground.md) separately for hosting.

The **Models & plans** section separates measured local work from hypothetical usage. The optional **Classic Jev online** link opens a separate website with its own data flow and quota.

Treat all source text as untrusted. Keep the downloads private, particularly saved workspaces and replay inputs. A saved workspace includes both extracted texts and reviewer notes. It omits original binary files. See [policy review](../docs/policy-review.md), [known misses](../BENCHMARK_RESULTS.md) and [data flows](../SECURITY.md).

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

The check compares each archived file with the local build and all four hashes with the manifest. To publish an intentional Studio change, first install the pinned Playwright browser with `npx playwright install chromium` if needed. Then test both ways of opening the HTML and rebuild the two-file archive.

```sh
npm run test:portable
node tests/portable-browser.mjs --file
python3 scripts/package-demo.py
python3 scripts/package-demo.py --check
```

[Project overview](../README.md) · [Developer quickstart](../docs/quickstart.md) · [Language support](../docs/localization.md)
