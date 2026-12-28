# TraceDocs Next · 2026-12-28

Development branch codex/tracedocs-next based on RC1 32f5837. Independent recovery refs recovery/0.6.9 and recovery/0.7.0-rc1 plus a verified Git bundle. No release or production change.

Initial audit complete. See [measurements](docs/baseline.md). Public deployment reports a revision absent from the GitHub heads. Two synthetic connected-MCP calls consumed the entire chosen validation budget. Continue offline.

## 20:57 UTC recovery and Olfi handoff

The Spanish and English Studio is live only on the private Cloud preview at /TraceDocs/studio/?lang=es. The portable single-file build also passed headless Chromium directly from disk, including real TXT, PDF and DOCX uploads in offline mode. Test with npm run portable and node tests/portable-browser.mjs --file after installing Playwright's browser.

The pre-handoff snapshot is 58800c9 (recovery/next-before-olfi). Olfi's separately verified Drive archive was reproduced against RC1 in a detached worktree. Chromium and all 28 baseline tests passed there. The matching legacy PDF.js tarball assets, first-line safeguards, CSP and acceptance suite were integrated selectively in 6819f6d and d6f1ac0. See acceptance/README.md. No live Jev calls were added. Local 1.1 correctly classified only 10 of 24 acceptance cases. Development is ongoing and the connected public service remains unchanged.
