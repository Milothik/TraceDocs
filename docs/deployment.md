# Installation and private deployment

This guide concerns a development branch. Use synthetic data for smoke tests. The public installation was observed to differ from both original Git heads. A local build does not establish a safe production replacement. See [recovery](recovery.md) first.

## Local installation

Install Node 24 (minimum 22.13), npm and Python 3. Use a clean directory and the committed lockfile. The build regenerates worker/index.js and **replaces dist**. Store reports and keys outside those paths.

```sh
git clone --branch codex/tracedocs-next https://github.com/Milothik/TraceDocs.git
cd TraceDocs
npm ci
npm run build
npm run validate
npm run schemas -- --check
npm test
npm start
```

Open [the new homepage](http://127.0.0.1:3000/TraceDocs/), [Studio in English](http://127.0.0.1:3000/TraceDocs/studio/) or [select Spanish](http://127.0.0.1:3000/TraceDocs/studio/?lang=es). In another terminal run `node examples/http.mjs` to check the default JSON service with synthetic data. Stop Node with Ctrl+C. For an isolated stdio process, `node examples/agent.mjs` does not require the HTTP server. The examples never need paid credentials.

## Pick the smallest runtime

| Goal | Artifact and command | Boundary |
| --- | --- | --- |
| Static SiteGround | [Build, stage and roll back](siteground.md) with `npm run build:site`. | Homepage, policy review and Studio. No server API or hosted provider. |
| Offline reader | After the final build run `npm run portable`. Copy dist/TraceDocs.html and dist/TraceDocs-Next.html together with their trusted checksums to the intended device. | Local browser, bundled readers and local rules. No provider or Node service. Allow sufficient memory. |
| Studio demo | `TRACEDOCS_STATIC_ONLY=1 npm start` | Serves the local UI and static assets. Node API and MCP paths return 404. Classic evaluation controls are unavailable. |
| Personal agent | `node server/stdio.mjs` | One child per trust boundary. See [MCP configuration](mcp.md). |
| Private service | `npm start` from the built checkout | Node with generated Worker, source modules and production dependencies. Supports HTTP and MCP Next plus classic routes. |
| Worker compatibility | dist/server/index.js is an ES module with a default fetch handler. | Homepage, policy review, Classic routes and Studio assets. Provide a quota store and external access controls before hosted inference. |
| PHP compatibility | For an isolated legacy test only, serve public_src contents under the base path with the reviewed siteground/backend.php, siteground/.htaccess and the curated case asset. | Legacy paths only. Confirm PHP version, cURL, mbstring, rewrite, MIME, headers, private quota paths and static demo files in an isolated staging copy. Rehearse recovery. See [classic notes](classic.md). |

The portable file contains code, fonts, licenses and a synthetic example. Newly selected material stays in the working instance. Distribute audited artifacts over a trusted channel. Never serve a repository root, an environment file, the private quota directory, a Git bundle or saved reports as static content.

## Node settings

| Variable | Default and use |
| --- | --- |
| PORT | 3000. Use a free port for isolated instances. |
| TRACEDOCS_HOST | 127.0.0.1. Avoid wildcard listeners. Additional network protection is needed on any shared system. |
| TRACEDOCS_BASE_PATH | TraceDocs. Leading and trailing slashes are removed. Clients and proxies must use the same path. |
| TRACEDOCS_STATIC_ONLY | 1 disables both families of data routes. |
| TRACEDOCS_TOKEN | Unset. Set a random high-entropy secret of at least 32 characters for private Next HTTP access. A loopback deployment behind a proxy must also set it. |
| TRACEDOCS_NEXT_JEV_API_KEY | Unset. Next-only inference secret. Never put it in a browser, repository, image layer or arguments. |
| TRACEDOCS_NEXT_JEV_MAX_CALLS | Unset, disabled. Integer 1–5000 per process. A separate per-request budget is required. |
| TYPESAFE_API_KEY | Unset. Enables the **classic** backend only. Its quota is independent of Next. |
| TRACEDOCS_DATA_FILE | ./data/ip-usage.json, classic Node pseudonymous quota counters. Use a private, persistent path outside the web root. |
| TRACEDOCS_PROXY_HEADER | Unset. Classic quota only. Allow cf-connecting-ip or x-forwarded-for exclusively when an authenticated trusted proxy enforces the header and the origin is inaccessible directly. |

The Next development service previously read the classic key. Migrate by clearing the classic key wherever classic inference should be unavailable. Configure a separate Next key and explicit ceiling only with spending approval. Stdio accepts the two Next Jev settings, independently of HTTP access.

## Before any shared staging environment

1. Reproduce the build and offline suite in a disposable checkout. Save the commit, lockfile, generated artifact checksums and runtime versions. See [contribution checks](../CONTRIBUTING.md).
2. Choose a single principal per instance. Use an unprivileged process, memory and CPU limits, a fixed origin, TLS termination, private network access and a secret manager. Keep debug and request-body logging off. Do not mount credentials for a static demo.
3. Allow only the necessary paths at the proxy. The Next token does not apply to classic routes. Disable proxy buffering for streaming. Limit request size and request rate, configure timeouts and test cancellation. Do not route a retained handle across replicas.
4. Verify a known contradiction, an incorrect citation, an invalid request, expired or deleted handle behavior, access denial, mobile rendering, offline use and the previous artifact from [the recovery guide](recovery.md).
5. Confirm operators understand the data leaving the device, retention, provider region, usage ceiling and rollback owner. Promotion and any production write need a separate owner decision. No environment or deployment is created by these instructions.

## Local PHP compatibility check

With PHP 8 CLI, cURL and mbstring installed, run `npm run build && npm run test:php`. Optionally set PHP_BIN to the absolute path of the CLI. The tests start a loopback PHP development server in a temporary directory, copy only the adapter and the demo, disable native cURL calls, and inject synthetic responses. They compare classic tool discovery with the Worker, distinguish empty JSON objects from arrays, reject extra arguments, check null pages and preview coverage, and verify quota release and exhaustion. Never copy the test router to a web server. The checks do not exercise Apache rewrite rules, a hosted quota directory, a live model or the deployed SiteGround installation.
