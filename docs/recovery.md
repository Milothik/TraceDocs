# Recovery without overwriting a branch

The default recovery method builds a **new directory** at a known commit. Keep the active tree, uncommitted changes, current instance and private files intact until verification succeeds. This guide performs no merge, force push, release, deletion or production change.

For the website, start from the pre-change topic head `eeddc5c8c9edd20d40095bb6ce5acc00bef0a261` in a clean worktree for comparison. [The SiteGround procedure](siteground.md#roll-back) restores the actual previous entry file. Git history alone cannot reconstruct a live host with different bytes, settings or private state.


## Recovery points

| State | Commit |
| --- | --- |
| Reconciled website, offline update and simulator fixes | `f7236990b3164eed75b649741e507b287010ac13` |
| Original SiteGround handoff before Olfi's derived build | `a20ae6cf1fa59d63c6727201ecb822e8bce751fe` |
| Original main 0.6.9 | `ca600a5dd4a0dbb961def9960a15fc5a24ad5636` |
| Original 0.7.0 RC1 | `32f5837b4464cfc49443e3c5d14f82db1de09387` |
| Next before first Olfi integration | `58800c9e4eceb443fcdaba3aea71d370bf754e83` |
| Verified private operation and typed exports | `6ff62ffe03e48ef944ef9b7456002b8244fefae7` |
| [Last handoff before the English default](https://github.com/Milothik/TraceDocs/tree/2c2ec2583ace438c13ddef51ce8a6f81e812ac5e) | `2c2ec2583ace438c13ddef51ce8a6f81e812ac5e` · [Archived demo and checksums](https://github.com/Milothik/TraceDocs/tree/2c2ec2583ace438c13ddef51ce8a6f81e812ac5e/demo) |
| Current work | Latest verified commit on codex/tracedocs-next. Consult [the state log](../PROJECT_STATE.md) and current remote refs. |

The recovery refs in the accompanying bundle are local. They need no extra remote branches. The main and RC1 objects are also ancestors of the topic branch. Fetch full history for historical benchmark controls.

## Read-only checks

```sh
git status --short --branch
git log -5 --oneline
git ls-remote --heads origin main codex/tracedocs-0.7.0-rc1 codex/tracedocs-next
git cat-file -t 32f5837b4464cfc49443e3c5d14f82db1de09387
```

If the clone came from a bundle, origin points to that file. Check its location before any network action. Verify source archives against checksums obtained through a trusted channel.

## Restore independently

With an available full checkout, use an unused target directory.

```sh
git worktree add --detach ../TraceDocs-recovered 6ff62ffe03e48ef944ef9b7456002b8244fefae7
cd ../TraceDocs-recovered
git status --short --branch
```

For RC1 use its commit and a separate directory, then run its own historical tests. Do not expect Next commands or modern parser fixes there. Avoid untrusted files on old versions.

With the offline bundle, run the following from the directory containing the file. A bundle carries Git objects, not dependencies, private data, secrets, model files or server state.

```sh
git bundle list-heads TraceDocs-Next.bundle
git clone --branch codex/tracedocs-next ./TraceDocs-Next.bundle TraceDocs-restored
cd TraceDocs-restored
git bundle verify ../TraceDocs-Next.bundle
git fsck --full
git rev-parse HEAD
git branch --all
```

With only the source ZIP, verify its digest and extract into a new directory. It supports the current build and local tests. Historical comparisons require Git objects. Keep a separate copy of the bundle.

## Rehearse the restored Next checkout

```sh
npm ci
npm run build
npm run validate
npm run schemas -- --check
npm test
mkdir -p data
node scripts/tracedocs.mjs audit < examples/audit-en.json > data/check.json
node scripts/tracedocs.mjs replay < data/check.json
node scripts/tracedocs.mjs receipt c1 < data/check.json | node scripts/tracedocs.mjs check --sources examples/audit-en.json
node examples/agent.mjs
```

Expect replay MATCH with zero network calls and an unsigned receipt with two text streams and one evidence range checked. With Git history, run `TRACEDOCS_LEGACY_BENCH=1 node --test --test-concurrency=2 tests/*.test.mjs`. For visual review use `PORT=3101 TRACEDOCS_STATIC_ONLY=1 npm start` and open [Studio](http://127.0.0.1:3101/TraceDocs/studio/) and check the language selector in both directions. Shut it down after the check.

A new backup from another full checkout needs no special recovery refs.

```sh
git bundle create ../TraceDocs-next-backup.bundle refs/heads/codex/tracedocs-next
git bundle verify ../TraceDocs-next-backup.bundle
git archive --prefix=TraceDocs-Next/ --format=zip -o ../TraceDocs-next-backup.zip HEAD
```

Keep these files private and verify a fresh clone. Never put source documents in a Git commit to back them up.

## Production dependency

The original public Classic server reported 0.6.10. See the [subsequent homepage change](releases/2026-12-29-web.md). Neither the bundle nor a checkout establishes equivalence with that deployment. Before any authorized change, obtain the exact previous deployed application through the owner, its independent configuration, secret references, asset digests, web server rules and private usage-store backup. Rehearse the previous build in isolated staging and confirm provider behavior with synthetic data and explicit approval. Roll back by routing to the previously verified instance and restoring compatible configuration, retaining usage counters. Report handles are in memory and will need a fresh run. The historic public PDF reader requires separate remediation. If the deployed revision cannot be recovered, stop the promotion.
