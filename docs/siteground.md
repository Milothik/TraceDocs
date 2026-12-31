# Static SiteGround package

[Earlier industrial desk candidate and validation](releases/2026-12-30-sop.md) · [Procedure workflow](industrial-review.md)

Use this route for the TraceDocs homepage, procedure review, policy review, [dependency register](register.md) and Evidence Studio. The build at 7ad009a produced 74 files and the deployment ZIP SHA-256 `96ae4593e9c290f7d082418f6a3682b79ea2266c1021912906bb03eca9077117`. This is a local build record. Check the actual server separately. The previous installation can keep serving its PHP endpoints and Classic assets. Publishing under a new subdirectory lets an operator test the new product without changing the existing entry.

On 29 December 2026 the [public homepage](https://noirway.nite.black/TraceDocs/) was already running Olfi’s preview. Read the [reconciliation report](releases/2026-12-29-web.md) before preparing an update. Preserve Classic, both lowercase alias files, the previous preview and the existing hashed directory. The static and portable builds deliberately link to the public Classic installation. A local Node checkout links to its own sibling Classic page.

## Build from a trusted checkout

Use Node.js 24, Python 3 and the lockfile. The order matters because `npm run build` recreates `dist`. Keep API keys unset.

```sh
npm ci
npm run build
npm run validate
npm run build:site
python3 scripts/siteground.py --check
npm run test:site
```

The [packager](../scripts/siteground.py) prints the ZIP filename, asset directory, byte count and SHA-256. Use the filename from the final run. Earlier local versions may still exist in the build directory. The [browser checks](../tests/site-browser.mjs) require Playwright and a Chromium executable. They extract the archive to a fresh directory and serve it on loopback. For additional engines, install Playwright's browser binaries and run `TRACEDOCS_BROWSER=firefox npm run test:site` and `TRACEDOCS_BROWSER=webkit npm run test:site`.

| Under `dist/siteground/` | Handling |
| --- | --- |
| `TraceDocs-SiteGround-<id>.zip` | The only deployment archive. Its root contains `index.html` and one `td-<id>/` tree. No enclosing TraceDocs folder. |
| `SHA256SUMS` | Verify the ZIP and the file manifest in a private working directory. |
| `files.sha256` | Check each uncompressed file from the extracted web root. Keep the manifest outside the site. |

```sh
cd dist/siteground
sha256sum -c SHA256SUMS
```

The asset directory derives from the content. The packager permits specific files only, rejects symbolic links and sets regular-file permissions. It omits server files, Classic scripts, quota stores, repository metadata, downloaded example results, source documents and the Jev provider module. The local rule engine, PDF.js, JSZip, fonts and licenses travel with the site. The entry points set a restrictive meta policy. No runtime Node, PHP or CDN configuration is required for these new features.

## Stage before switching any entry point

1. Confirm the domain's document root and the exact casing of the intended URL in **Site Tools → Site → File Manager**. Check the real active index file and any redirects. The path `public_html/TraceDocs/` is an example, not a discovery of a specific account's configuration.
2. Keep the previous site backup and its access controls outside the public directory. Record hashes of the previous index, server rules and independently managed backend files. Never copy secrets or usage data into a web-accessible backup.
3. Create a new, empty testing directory outside the active installation. Restrict access if needed. Upload and extract **only** the deployment ZIP there. Confirm that the test directory directly contains `index.html` and `td-<id>/`. Remove the uploaded archive from the web root. Keep a verified copy locally.
4. Use HTTPS with a trailing slash. Open the directory URL, then `#sop`, `?lang=es#sop`, `?lang=es#demo`, `#register`, `?lang=es#register`, `#review` and the **Evidence Studio** link. Use a recent browser and a private window to avoid a cached entry. If access to a shell is available, run `sha256sum -c /private/path/files.sha256` from the extracted directory.
5. Serve JS modules as JavaScript, CSS as `text/css`, HTML as `text/html`. The entry should revalidate. Disable script combination, rewriting, injection or delayed loading for this path. Deny directory listings. Set `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. Apply a header such as `Content-Security-Policy: frame-ancestors 'self'` on the new static pages. Do not relax the existing site policy to fix a blocked script.
6. Confirm all checks below. Keep the isolated URL or, **only after explicit approval**, install the new versioned asset directory first and replace the active `index.html` last. Stop if the active entry uses a different filename or if the new directory exists with different contents. Never overwrite `.htaccess`, `backend.php`, secrets, counters, prior asset trees or existing API/MCP routes. Use the hosting control panel to purge the relevant dynamic and CDN caches.

## Acceptance checks

* Verify the initially displayed English page, Spanish switch, mobile navigation, visible keyboard focus and the desktop layout.
* Open `?lang=es#providers`. Confirm the local 78 evaluations and 42 reused pairs, select OpenAI and change the first slider by one step. The example total should be 63. Change language and check that the selection persists. Reload to reset the simulator. No credential fields, account creation, payment, or provider traffic should appear. Verify the two Classic links point to the existing public service without initiating inference.
* Run the fictional example. Expect six answers, five flags and 120/120 extracted pairs. Confirm the 90-to-30 conflict, annual subscription exception, and a suggested move from `policy:6` to `policy:7`. Open the incorrect citation and the actual source separately. Check the diff and audit trail.
* With synthetic data, try text files, a two-page selectable PDF and a DOCX. Open a source, record a decision and save a workspace. Reopen it and verify that modifying a saved file triggers rejection. Cancel a long review. Check an invalid file and reversed dates.
* The app must make no provider, API or MCP requests while reviewing a document. Inspect the network log for third-party injections, console errors, policy violations, stale modules and incorrect MIME types. Do not use customer data in a staging smoke test.
* Evidence Studio opens with five separate claims. It remains a browser application. If a legacy service exists, confirm its prior non-mutating health check and routing separately. Never test paid calls as part of this rollout.

## Roll back

Restore the exact previous entry from the private backup, preserving all other files and controls. Purge caches. Fetch the old URL from a fresh browser, compare its bytes or validated origin hash, and check its existing non-mutating health route. Retain the new asset directory long enough for previously cached HTML to expire. Never remove a directory whose ownership is uncertain. An isolated staging install needs no production rollback.

A loopback Apache check or a successful archive test cannot confirm live SiteGround settings. Record the actual origin, time, tested archive, browser, outcome and rollback result separately.

[SiteGround File Manager](https://www.siteground.com/kb/manage-files-file-manager/) · [Upload a website](https://www.siteground.com/kb/upload-website-files/) · [Clear site cache](https://www.siteground.com/kb/clear-site-cache/) · [Other runtimes](deployment.md) · [Code recovery](recovery.md)
