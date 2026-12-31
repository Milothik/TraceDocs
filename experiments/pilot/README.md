# One bounded trial, without a hosted account

This is an isolated contract experiment for a sponsored evaluation. The public website, Classic and the private Node server cannot route requests to this code. No identity service, payment system, hosted API, customer key or paid model participates. The fixture uses reserved `.invalid` origins, locally generated test keys and a fixed fictional document.

## Reproduce

Use Node 24, including its built-in SQLite module. The experiment uses the existing locked JOSE package as a development dependency. No configuration files are needed.

```sh
npm ci
npm run pilot:demo
npm run test:pilot
```

The demonstration disables ordinary fetch, gives the official MCP SDK an in-process fetch implementation and prints a small synthetic result. The sample agent can discover only `estimate_evaluation_cost` and `inspect_collection`. A separate one-use grant permits a scripted trial. A fixed response goes through the Jev parser, citation engine and offline replay. Inspect `simulated: true`, `networkAttempts: 0`, `money: null`, two evaluated pairs, the quoted 30-day text, a matching replay, a denied second trial and a denied grant after logout. Neither the verdict nor the reported fixture tokens measure model quality.

| Step | Component | Invariant |
| --- | --- | --- |
| Sign in | [Identity](identity.mjs) | Single-use origin-bound challenge, CSRF check, nonce, issuer, audience, freshness, expiry and signature. Use a scoped opaque session with a separate guard. |
| Delegate | [Identity](identity.mjs) | Different signing keys, resource, token type, client and scope. No login token becomes an agent token. Revocation aborts the grant and clears retained handles. |
| Inspect | [Resource](resource.mjs) | Protected resource metadata, bearer challenge and scoped discovery. The SDK sees a pseudonymous principal and scopes. Credentials are removed before dispatch. |
| Agree | [Trial](trial.mjs) | Consent belongs to one session, one grant, an exact plan and a 60-second window. The fixture offers one predefined case. |
| Reserve | [Ledger](ledger.mjs) | Disabled by default. A single write transaction checks account eligibility and campaign, provider, identity, agent and request ceilings before a simulated dispatch. |
| Settle | [Ledger](ledger.mjs) | Record one attempt before each dispatch. A distinct event acknowledges measured fixture usage. Settle just once, release the remainder and retain uncertain holds for operator review. |

## How to read the units

The test tariff charges one synthetic unit plus one for each started hundred synthetic input tokens per attempt. It uses integer arithmetic. The fixture limits a call to six units, with at most two attempts in this sample. Its scripted inputs report 120 and 80 tokens. They produce three and two units respectively. Out of twelve units reserved, five are settled and seven released. This tariff has no monetary interpretation or relation to the public website’s example sliders.

### Verified failure paths

Thirteen checks cover the identity, ledger and integrated trial. Six simultaneous SQLite connections were allowed one trial for a shared identity. With six distinct identities and space for two trials, two succeeded in reserving. A separate process exiting immediately after recording dispatch left an unresolved hold. Unknown consumption remains reserved. A confirmed failure can be retried only once after an explicit local operator action. The stop switch blocks reserve and dispatch while preserving reconciliation. Repeated provider events cannot double-settle an attempt. Provider refunds and monetary chargebacks are outside the experiment.

The official JavaScript SDK exercised the protected fixture with both `2026-07-28` and `2025-11-25` over its injected transport. The ordinary Next server has separate tests over real loopback HTTP and stdio. The identity harness tests signatures with independent local issuers, incorrect audiences, expired credentials, login state, grant scope, revocation and isolation across two agents. These are local contract tests.

## Promotion requirements

* The temporary issuer in [fixtures.mjs](fixtures.mjs) only emulates the two token types. Use an actual authorization service and Google’s supported flow, verify provider metadata and key rotation, test redirect registration, PKCE, resource indicators, incremental grants, browser cookie behavior and real host compatibility. [Research notes](../../RESEARCH_LOG.md) link the official references.
* There is no browser login page, hosted MCP service, production authorization server or public trial endpoint. The in-memory identity boundary drops sessions and grants on exit. Its temporary pepper is deliberately regenerated. A real service needs stable protected account references, key lifecycle controls, deletion and revocation across instances. Do not copy fixture credentials into an application.
* The SQLite test uses a shared local file with WAL and full synchronization. Use private storage. The CLI uses an in-memory database. Tests create isolated private temporary directories. Do not assume safe multi-host operation, database row-level policies, backup recovery, invoice matching or distributed accounting. An operator must reconcile an unresolved dispatch, including after a crash. A new pepper or lost database must not reset real entitlements.
* The ledger stores pseudonymous identifiers, plan and request commitments, event times, counts and units. Pseudonyms can still link activity. It stores no passages, tokens or user names. SQLite triggers prevent ordinary history edits, but an administrator controlling the file could change it. Define retention, privacy review and an independently protected reconciliation trail before any real trial.
* A real campaign requires owner-approved amounts, usage limits, a verified kill switch, actual provider terms, a separate secrets system, a measured evaluation corpus and an independent application security review. No billing or standalone resale is authorized by this example.
