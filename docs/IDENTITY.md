# Server-side Sign In with Identity

| Document control | Value |
| --- | --- |
| Internal document revision | rev.3 |
| External document version | 0.1 (development draft) |
| Last edited | 2026-12-13T14:33:46+00:00 |
| Status | Development candidate; not release-qualified |

The server-only adapter in `server/identity/client.mjs` uses openid-client 6.9.1 (MIT), with exact locked jose 6.3.1 and oauth4webapi 3.8.9 (MIT). The versions match the previously qualified Identity consumer fixture. See [Identity contract and qualification](https://github.com/GoreeCloud/identity/blob/68c21bf3377ef38e525267563b591bafee3f5fdb/docs/SIGN-IN-WITH-IDENTITY.md).

The host application supplies trusted deployment configuration, a registered exact HTTPS callback, a confidential client credential from protected configuration, and a transaction store bound to an opaque server-generated browser session identifier. Never derive these values from untrusted HTTP input. The store must atomically replace pending transactions and atomically consume matching, unexpired state once, isolate sessions, protect verifiers, bound capacity and expire records. A single-process development reference store is now provided; no production or persistent store is qualified.

The adapter discovers only the configured Keycloak realm, denies redirects and unexpected endpoint destinations, uses standard S256 PKCE, nonce, state, confidential client authentication and explicit library signature verification. It checks subject-bound minimal UserInfo, requires authentication time and returns only issuer, subject and authentication time. Fresh authentication uses prompt=login/max_age=0 and library auth_time checks. Errors are generic; no provider error, token or client secret is returned. The caller must implement same-origin CSRF-protected initiation, canonical callback request validation, session rotation, secure cookie handling, authorization, expiry/revocation, request limits and safe failure recovery. A verified principal is not a grant of application permissions.

Local tests exercise the actual library with mocked HTTPS discovery/token/JWKS/UserInfo responses and ephemeral RSA signatures: successful exchange, wrong browser binding, callback mismatch, replay, expired auth_time, wrong issuer/audience/nonce, expired ID token, missing auth_time, invalid signature, mismatched UserInfo, insecure configuration and off-origin endpoint denial. This is not actual provider/network or website runtime qualification. The public in-process dispatcher remains unchanged and private routes remain denied. No listener, issuer registration, frontend login button, production sessions or account changes are implemented by this candidate.

## Application session and authorization boundary

`server/identity/session-boundary.mjs` implements the transaction-store contract with bounded, process-local memory, 120-second maximum pending lifetime, matching single-use state consumption and cancellation. Verified adapter principals can establish separate opaque 256-bit application session identifiers, with five-minute absolute lifetime, server-side termination, capacity checks and issuer matching. Only issuer, subject and authentication time are retained. A host must supply server-generated browser bindings and call establish only with verified adapter output; the store cannot establish the provenance of a caller-supplied object.

The isolated private-status dispatcher is separate from the public dispatcher. It requires a current session and an explicit trusted authorization callback returning exactly true for the requested permission, rechecks session validity after asynchronous authorization, returns only a generic status and denies access on policy failure. The public dispatcher continues to return 404 for private routes. No listener, route activation, cookie transport, CSRF initiation/logout mechanism, multi-process transaction coordination, durable store, central revocation propagation or production authorization policy is introduced. The host still owns these controls; this reference must not be deployed as a production session service.

Four additional local tests cover transaction replacement, capacity, expiry, simultaneous single-use consumption, minimal isolated sessions, termination, explicit authorization, policy failure, revocation during an asynchronous policy decision, and composition with the maintained OIDC adapter using signed synthetic provider responses. All 20 local tests and TypeScript checks passed, with no reported server dependency vulnerabilities. Hosted CI adds the new tests. Exact cross-repository adapter revision 68eaa8c34af4b330d20f32c0bc60ed2068f83b44 passed the Identity embedded runtime in run 49120849363; remaining exact-revision qualification is separate. These results are not website runtime or release approval.

## Isolated website request boundary

`server/identity/request-boundary.mjs` composes the actual OIDC adapter, bounded transaction/session store and explicit private-status policy as a Fetch Request/Response handler. The configured HTTPS origin is trusted server configuration, never an inferred forwarded header. The separate handler recognizes fixed sign-in, callback, local sign-out and protected status paths. It has no listener, no public dispatcher changes and no production configuration. It issues host-only Secure, HttpOnly, SameSite=Lax cookies with distinct pre-login and authenticated identifiers, bounded lifetime and server-side termination; initiation and sign-out require exact same-origin POST plus a server-generated synchronizer token. Duplicate or malformed relevant cookies and oversized or ambiguous forms are denied. A callback is processed once per pre-login record, including overlapping attempts; a failed callback clears the pre-login record and returns generic guidance. The permission callback remains mandatory and independent from authentication.

A new composed test uses the maintained library with signed synthetic provider responses, actual Request/Response objects and explicit cookie propagation. It verifies missing/mismatched cookies, foreign origin, cross-session token rejection, oversized forms, simultaneous callback denial, session identifier rotation, callback replay, active-session guard, permission withdrawal, CSRF-protected sign-out, stale-cookie denial, abandoned transaction replacement, cancellation cleanup, generic errors and wrong-origin denial. All 21 local regressions, TypeScript and server dependency audit (zero reported findings) passed. Existing consumer CI already executes the expanded test file.

This is a single-process development reference, not a production website listener or browser integration. The trusted host still must verify raw HTTP request-target canonicalization, TLS, proxy handling, header/body/time limits, cookie transport, logging redaction, GC UI and accessibility, persistent atomic storage, multi-process and multi-tab coordination, centralized revocation and authorization policy. The tests manually propagate cookies, not actual browser cookie semantics, and mock provider HTTPS responses. Fresh authentication is available through the adapter but not exposed by this request handler. Actual Identity server and real browser composition of this new handler remain pending. No production routes, accounts, credentials or deployments are enabled.

Run from the repository root:

```sh
cd server/identity
npm ci --ignore-scripts --no-audit --no-fund
npm audit --omit=dev --audit-level=high
node --test client.test.mjs session-boundary.test.mjs
```

The exact dependency lock and audit gate are separate from the existing frontend. All six MIPS remain operationally unqualified. Roll back via a reviewed revert of this isolated development candidate. No deployment, release or Anchor designation.
